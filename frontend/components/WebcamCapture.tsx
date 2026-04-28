"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, RotateCcw, Sparkles } from "lucide-react";
import { Detection, detectFrame } from "@/lib/api";

type Props = {
  angle: string;
  angleIndex: number; // 0..2
  totalAngles: number;
  onCapture: (blob: Blob) => Promise<void>;
  busy: boolean;
};

export default function WebcamCapture({
  angle,
  angleIndex,
  totalAngles,
  onCapture,
  busy,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveDetection, setLiveDetection] = useState<Detection | null>(null);

  // ---- start camera ------------------------------------------------------
  useEffect(() => {
    let stream: MediaStream | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720, facingMode: "environment" },
          audio: false,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch (e: any) {
        setError(e?.message ?? "Could not access webcam");
      }
    })();
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // ---- live YOLO preview (every ~1.5s) -----------------------------------
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      try {
        const blob = await snapshotBlob(videoRef.current!, 0.6, 480);
        if (blob) {
          const det = await detectFrame(blob);
          if (!cancelled) setLiveDetection(det);
        }
      } catch {}
      if (!cancelled) setTimeout(tick, 1500);
    };
    const t = setTimeout(tick, 800);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [ready]);

  // ---- draw overlay box --------------------------------------------------
  useEffect(() => {
    const v = videoRef.current;
    const c = overlayRef.current;
    if (!v || !c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    c.width = v.videoWidth || 1280;
    c.height = v.videoHeight || 720;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!liveDetection) return;
    // box was computed on a 480-wide image; scale up to native video size
    const sx = c.width / 480;
    const sy = sx;
    const x = liveDetection.x * sx;
    const y = liveDetection.y * sy;
    const w = liveDetection.w * sx;
    const h = liveDetection.h * sy;
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 12;
    ctx.strokeRect(x, y, w, h);
    ctx.shadowBlur = 0;
    ctx.font = "bold 22px Inter, sans-serif";
    const label = `${liveDetection.label}  ${(liveDetection.confidence * 100).toFixed(0)}%`;
    const pad = 6;
    const tw = ctx.measureText(label).width + pad * 2;
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(x, y - 30, tw, 28);
    ctx.fillStyle = "#0b0f1a";
    ctx.fillText(label, x + pad, y - 10);
  }, [liveDetection]);

  // ---- capture ----------------------------------------------------------
  const handleCapture = async () => {
    if (!videoRef.current || busy) return;
    const blob = await snapshotBlob(videoRef.current, 0.92, 1280);
    if (blob) await onCapture(blob);
  };

  return (
    <div className="relative w-full">
      <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-2xl scanline">
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full h-[60vh] object-cover bg-black"
        />
        <canvas ref={overlayRef} className="absolute inset-0 w-full h-full pointer-events-none" />
        <canvas ref={canvasRef} className="hidden" />

        {/* angle progress badge */}
        <div className="absolute top-4 left-4 glass rounded-full px-4 py-2 flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-pulseRing absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent" />
          </span>
          <span className="text-sm font-mono uppercase tracking-widest">
            {angleIndex + 1} / {totalAngles} · {angle}
          </span>
        </div>

        {/* live label badge */}
        {liveDetection && (
          <motion.div
            key={liveDetection.label}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-4 right-4 glass rounded-full px-4 py-2 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-gold" />
            <span className="text-sm font-semibold capitalize">
              {liveDetection.label}
            </span>
            <span className="text-xs text-white/60">
              {(liveDetection.confidence * 100).toFixed(0)}%
            </span>
          </motion.div>
        )}

        {/* error / loading */}
        {!ready && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-white/60">
            <div className="animate-pulse">Starting camera…</div>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-red-300 p-6 text-center">
            <RotateCcw className="w-10 h-10" />
            <p className="font-semibold">{error}</p>
            <p className="text-sm text-white/60">Allow camera access and reload.</p>
          </div>
        )}
      </div>

      {/* capture button */}
      <div className="mt-6 flex items-center justify-center">
        <motion.button
          whileTap={{ scale: 0.95 }}
          disabled={!ready || busy}
          onClick={handleCapture}
          className="btn-primary flex items-center gap-2 text-lg"
        >
          <Camera className="w-5 h-5" />
          {busy ? "Saving…" : `Capture ${angle.toUpperCase()} angle`}
        </motion.button>
      </div>
    </div>
  );
}

// helper -----------------------------------------------------------------
async function snapshotBlob(
  video: HTMLVideoElement,
  quality: number,
  maxWidth: number,
): Promise<Blob | null> {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return null;
  const scale = Math.min(1, maxWidth / w);
  const cw = Math.round(w * scale);
  const ch = Math.round(h * scale);
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(video, 0, 0, cw, ch);
  return new Promise((res) => canvas.toBlob((b) => res(b), "image/jpeg", quality));
}
