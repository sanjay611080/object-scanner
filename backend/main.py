"""
FastAPI backend for the Object Scanner.

Endpoints:
  POST /api/detect            -> run YOLOv8n on an uploaded frame, return label+box
  POST /api/session/start     -> create a new capture session id
  POST /api/session/capture   -> save one of the 3 angle captures
  POST /api/session/submit    -> finalize session: spin servo, log to Excel, award tokens
  GET  /api/tokens            -> total tokens earned so far
  GET  /api/history           -> recent submissions
  GET  /captures/{file}       -> serve stored images
"""

from __future__ import annotations

import io
import os
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from pydantic import BaseModel

from arduino_controller import ServoController
from excel_logger import ExcelLogger

BASE_DIR = Path(__file__).resolve().parent
CAPTURES_DIR = BASE_DIR / "captures"
CAPTURES_DIR.mkdir(exist_ok=True)
EXCEL_PATH = BASE_DIR / "scan_log.xlsx"

# ---------------------------------------------------------------------------
# Lazy YOLO loader — keeps startup fast and avoids crashing if weights missing.
# ---------------------------------------------------------------------------
_yolo_model = None


def get_yolo():
    global _yolo_model
    if _yolo_model is None:
        from ultralytics import YOLO

        _yolo_model = YOLO("yolov8n.pt")
    return _yolo_model


# ---------------------------------------------------------------------------
# In-memory session store. Each session holds its 3 captures + detected label.
# ---------------------------------------------------------------------------
SESSIONS: Dict[str, Dict] = {}

ANGLES = ["front", "side", "top"]
TOKENS_PER_SCAN = 10
WEIGHT_BONUS_PER_KG = 2  # extra tokens per kg (rounded)

logger = ExcelLogger(EXCEL_PATH)
servo = ServoController(
    port=os.environ.get("ARDUINO_PORT", "/dev/cu.usbmodem1101"),
    baud=int(os.environ.get("ARDUINO_BAUD", "9600")),
)

app = FastAPI(title="Object Scanner API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/captures", StaticFiles(directory=str(CAPTURES_DIR)), name="captures")


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------
class StartSessionResponse(BaseModel):
    session_id: str
    angles: List[str]


class DetectionBox(BaseModel):
    label: str
    confidence: float
    x: float
    y: float
    w: float
    h: float


class CaptureResponse(BaseModel):
    session_id: str
    angle: str
    image_url: str
    detection: Optional[DetectionBox]
    progress: int  # 1..3


class SubmitRequest(BaseModel):
    session_id: str
    weight_kg: float


class SubmitResponse(BaseModel):
    session_id: str
    label: str
    weight_kg: float
    tokens_awarded: int
    total_tokens: int
    servo_angle: int
    hold_seconds: int
    timestamp: str
    image_urls: List[str]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _run_detection(image: Image.Image) -> Optional[DetectionBox]:
    """Run YOLOv8n on a PIL image and return the most confident box."""
    try:
        model = get_yolo()
    except Exception:
        return None

    arr = np.array(image.convert("RGB"))
    results = model.predict(arr, verbose=False, conf=0.25)
    if not results:
        return None
    r = results[0]
    if r.boxes is None or len(r.boxes) == 0:
        return None

    confs = r.boxes.conf.cpu().numpy()
    best = int(np.argmax(confs))
    cls = int(r.boxes.cls[best].item())
    label = r.names.get(cls, str(cls))
    x1, y1, x2, y2 = r.boxes.xyxy[best].cpu().numpy().tolist()
    return DetectionBox(
        label=label,
        confidence=float(confs[best]),
        x=float(x1),
        y=float(y1),
        w=float(x2 - x1),
        h=float(y2 - y1),
    )


def _weight_to_angle(weight_kg: float) -> int:
    """Map weight to a servo angle in [0, 180]. 0kg -> 0deg, 10kg+ -> 180deg."""
    weight_kg = max(0.0, min(weight_kg, 10.0))
    return int(round(weight_kg / 10.0 * 180.0))


def _calc_tokens(weight_kg: float) -> int:
    return TOKENS_PER_SCAN + int(round(weight_kg * WEIGHT_BONUS_PER_KG))


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/")
def root():
    return {"status": "ok", "service": "Object Scanner API"}


@app.post("/api/detect")
async def detect(file: UploadFile = File(...)):
    """Run a single live-detection pass — used by the webcam preview overlay."""
    raw = await file.read()
    try:
        image = Image.open(io.BytesIO(raw))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image: {e}")
    box = _run_detection(image)
    return JSONResponse(content={"detection": box.model_dump() if box else None})


@app.post("/api/session/start", response_model=StartSessionResponse)
def start_session():
    sid = uuid.uuid4().hex[:12]
    SESSIONS[sid] = {
        "id": sid,
        "captures": [],  # list of {angle, path, url, detection}
        "created_at": datetime.utcnow().isoformat(),
    }
    return StartSessionResponse(session_id=sid, angles=ANGLES)


@app.post("/api/session/capture", response_model=CaptureResponse)
async def session_capture(
    session_id: str = Form(...),
    angle: str = Form(...),
    file: UploadFile = File(...),
):
    if session_id not in SESSIONS:
        raise HTTPException(status_code=404, detail="Unknown session")
    if angle not in ANGLES:
        raise HTTPException(status_code=400, detail=f"angle must be one of {ANGLES}")

    session = SESSIONS[session_id]
    if any(c["angle"] == angle for c in session["captures"]):
        raise HTTPException(status_code=400, detail=f"Angle {angle} already captured")

    raw = await file.read()
    try:
        image = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image: {e}")

    detection = _run_detection(image)

    fname = f"{session_id}_{angle}.jpg"
    fpath = CAPTURES_DIR / fname
    image.save(fpath, "JPEG", quality=88)

    record = {
        "angle": angle,
        "path": str(fpath),
        "url": f"/captures/{fname}",
        "detection": detection.model_dump() if detection else None,
    }
    session["captures"].append(record)

    return CaptureResponse(
        session_id=session_id,
        angle=angle,
        image_url=record["url"],
        detection=detection,
        progress=len(session["captures"]),
    )


@app.post("/api/session/submit", response_model=SubmitResponse)
def session_submit(req: SubmitRequest):
    if req.session_id not in SESSIONS:
        raise HTTPException(status_code=404, detail="Unknown session")
    session = SESSIONS[req.session_id]
    if len(session["captures"]) < 3:
        raise HTTPException(
            status_code=400,
            detail=f"Need 3 captures, have {len(session['captures'])}",
        )
    if req.weight_kg <= 0:
        raise HTTPException(status_code=400, detail="weight_kg must be > 0")

    # Pick the most confident detection across the 3 captures.
    best_label = "unknown"
    best_conf = 0.0
    for cap in session["captures"]:
        det = cap.get("detection")
        if det and det["confidence"] > best_conf:
            best_conf = det["confidence"]
            best_label = det["label"]

    angle = _weight_to_angle(req.weight_kg)
    hold_seconds = 5

    # Drive the servo (non-blocking; the front-end shows the countdown).
    servo.rotate_then_reset(angle=angle, hold_seconds=hold_seconds)

    tokens = _calc_tokens(req.weight_kg)
    timestamp = datetime.now().isoformat(timespec="seconds")
    image_urls = [c["url"] for c in session["captures"]]

    logger.append(
        {
            "timestamp": timestamp,
            "session_id": req.session_id,
            "label": best_label,
            "confidence": round(best_conf, 3),
            "weight_kg": req.weight_kg,
            "servo_angle": angle,
            "tokens_awarded": tokens,
            "front_image": image_urls[0] if len(image_urls) > 0 else "",
            "side_image": image_urls[1] if len(image_urls) > 1 else "",
            "top_image": image_urls[2] if len(image_urls) > 2 else "",
        }
    )

    total = logger.total_tokens()

    return SubmitResponse(
        session_id=req.session_id,
        label=best_label,
        weight_kg=req.weight_kg,
        tokens_awarded=tokens,
        total_tokens=total,
        servo_angle=angle,
        hold_seconds=hold_seconds,
        timestamp=timestamp,
        image_urls=image_urls,
    )


@app.get("/api/tokens")
def get_tokens():
    return {"total_tokens": logger.total_tokens()}


@app.get("/api/history")
def get_history(limit: int = 20):
    return {"items": logger.recent(limit)}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
