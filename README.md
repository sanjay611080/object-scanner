# Object Scanner — YOLOv8n + Servo + Tokens

Capture an object from **3 angles** with your webcam, detect what it is using
**YOLOv8n**, enter its weight, and the **Arduino-controlled servo** rotates to a
proportional angle, holds for **5 seconds** (live countdown on the UI), and
returns to 0°. Each scan is logged to **Excel** and you earn **tokens** as a
reward — all from a single attractive web app.

```
object-scanner/
├── backend/         FastAPI + Ultralytics + pyserial + openpyxl
├── frontend/        Next.js 14 (App Router) + Tailwind + framer-motion
└── arduino/         Servo sketch (Serial @ 9600 baud)
```

---

## 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Optional: point to your Arduino. If absent, the servo runs in simulation mode.
export ARDUINO_PORT=/dev/cu.usbmodem1101
export ARDUINO_BAUD=9600

python main.py        # serves on http://localhost:8000
```

The first request triggers `ultralytics` to download `yolov8n.pt` (~6 MB).

**Endpoints**

| Method | Path                  | Purpose                                    |
| ------ | --------------------- | ------------------------------------------ |
| POST   | `/api/detect`         | One-shot YOLO inference (used live)        |
| POST   | `/api/session/start`  | Begin a 3-angle capture session            |
| POST   | `/api/session/capture`| Save one angle + run YOLO                  |
| POST   | `/api/session/submit` | Send weight → spin servo → log → reward    |
| GET    | `/api/tokens`         | Total tokens earned                        |
| GET    | `/api/history`        | Recent submissions                         |
| GET    | `/captures/<file>`    | Static image serving                       |

Excel log lives at `backend/scan_log.xlsx`.

---

## 2. Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

`next.config.js` proxies `/api/*` and `/captures/*` to the FastAPI backend, so
no CORS plumbing is needed during development. To point at a different host:

```bash
NEXT_PUBLIC_API_BASE=http://192.168.1.42:8000 npm run dev
```

The browser will request **camera permission** — this only works on
`localhost` or HTTPS.

---

## 3. Arduino

Open `arduino/servo_control.ino` in the Arduino IDE, select your board + port,
and upload. Serial protocol:

```
A90\n   -> rotate to 90 degrees
A180\n  -> rotate to 180 degrees
R\n     -> reset to 0 degrees
```

**Wiring (typical SG90):**

| Servo wire | Goes to                                  |
| ---------- | ---------------------------------------- |
| Signal     | Arduino **D9**                           |
| VCC        | External 5V (recommended) or Arduino 5V  |
| GND        | Common ground with Arduino               |

> If the servo and Arduino use different supplies, **tie their grounds together**.

---

## 4. End-to-end flow

1. Open `http://localhost:3000`. The page asks for the webcam.
2. Capture **front → side → top** angles. Each thumbnail animates into the
   bottom-right gallery with the YOLO label.
3. Enter the weight in kg and submit.
4. The 5-second countdown shows the servo rotating to
   `weight ÷ 10kg × 180°`, then auto-resets to 0°.
5. A reward modal pops up with **tokens earned** (10 base + 2/kg) and the row
   is appended to `scan_log.xlsx`.
6. The next session starts automatically.

---

## 5. Customising

- **Token formula** — edit `TOKENS_PER_SCAN` and `WEIGHT_BONUS_PER_KG` in
  [`backend/main.py`](backend/main.py).
- **Servo angle mapping** — edit `_weight_to_angle()` in the same file.
- **Hold duration** — change `hold_seconds = 5` in `session_submit`. The UI
  reads it from the response, so the countdown stays in sync automatically.
- **Angles** — the `ANGLES` constant in both `backend/main.py` and
  `frontend/app/page.tsx` (keep them in sync).

---

## Troubleshooting

| Symptom                                  | Likely cause                                           |
| ---------------------------------------- | ------------------------------------------------------ |
| `[servo] could not open ... — simulating`| No Arduino plugged in. Demo still works end-to-end.    |
| Webcam never appears                     | Serve over `localhost` or HTTPS; allow permission.     |
| `yolov8n.pt` download fails              | First-run only — needs internet.                       |
| Excel file locked                        | Close `scan_log.xlsx` in Excel before submitting.      |
