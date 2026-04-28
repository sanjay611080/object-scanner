// All requests are routed through Next.js rewrites to the FastAPI backend.

export type Detection = {
  label: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Capture = {
  angle: string;
  image_url: string;
  detection: Detection | null;
  progress: number;
};

export type SubmitResponse = {
  session_id: string;
  label: string;
  weight_kg: number;
  tokens_awarded: number;
  total_tokens: number;
  servo_angle: number;
  hold_seconds: number;
  timestamp: string;
  image_urls: string[];
};

export async function startSession(): Promise<{ session_id: string; angles: string[] }> {
  const r = await fetch("/api/session/start", { method: "POST" });
  if (!r.ok) throw new Error("Failed to start session");
  return r.json();
}

export async function submitCapture(
  sessionId: string,
  angle: string,
  blob: Blob,
): Promise<Capture> {
  const fd = new FormData();
  fd.append("session_id", sessionId);
  fd.append("angle", angle);
  fd.append("file", blob, `${angle}.jpg`);
  const r = await fetch("/api/session/capture", { method: "POST", body: fd });
  if (!r.ok) throw new Error(await r.text());
  const j = await r.json();
  return {
    angle: j.angle,
    image_url: j.image_url,
    detection: j.detection,
    progress: j.progress,
  };
}

export async function submitWeight(
  sessionId: string,
  weightKg: number,
): Promise<SubmitResponse> {
  const r = await fetch("/api/session/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, weight_kg: weightKg }),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function getTokens(): Promise<number> {
  const r = await fetch("/api/tokens");
  if (!r.ok) return 0;
  const j = await r.json();
  return j.total_tokens ?? 0;
}

export async function detectFrame(blob: Blob): Promise<Detection | null> {
  const fd = new FormData();
  fd.append("file", blob, "frame.jpg");
  const r = await fetch("/api/detect", { method: "POST", body: fd });
  if (!r.ok) return null;
  const j = await r.json();
  return j.detection ?? null;
}
