"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ScanLine, Cpu, Zap } from "lucide-react";
import WebcamCapture from "@/components/WebcamCapture";
import CaptureGallery from "@/components/CaptureGallery";
import WeightForm from "@/components/WeightForm";
import ServoTimer from "@/components/ServoTimer";
import TokenDisplay from "@/components/TokenDisplay";
import RewardModal from "@/components/RewardModal";
import {
  Capture,
  SubmitResponse,
  getTokens,
  startSession,
  submitCapture,
  submitWeight,
} from "@/lib/api";

const ANGLES = ["front", "side", "top"];

export default function HomePage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [busy, setBusy] = useState(false);
  const [tokens, setTokens] = useState(0);
  const [recentAward, setRecentAward] = useState<number | undefined>();
  const [servoState, setServoState] = useState<{ angle: number; seconds: number } | null>(
    null,
  );
  const [reward, setReward] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ---- bootstrap ---------------------------------------------------------
  useEffect(() => {
    (async () => {
      try {
        const s = await startSession();
        setSessionId(s.session_id);
      } catch (e: any) {
        setError(e?.message ?? "Could not start session");
      }
      setTokens(await getTokens());
    })();
  }, []);

  const angleIndex = captures.length;
  const currentAngle = ANGLES[angleIndex] ?? null;
  const allCaptured = captures.length >= ANGLES.length;
  const detectedLabel = (() => {
    let best: { label: string; conf: number } | null = null;
    for (const c of captures) {
      const d = c.detection;
      if (d && (!best || d.confidence > best.conf)) {
        best = { label: d.label, conf: d.confidence };
      }
    }
    return best?.label ?? null;
  })();

  // ---- handlers ----------------------------------------------------------
  async function handleCapture(blob: Blob) {
    if (!sessionId || !currentAngle) return;
    setBusy(true);
    setError(null);
    try {
      const cap = await submitCapture(sessionId, currentAngle, blob);
      setCaptures((cs) => [...cs, cap]);
    } catch (e: any) {
      setError(e?.message ?? "Capture failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleWeight(weight: number) {
    if (!sessionId) return;
    setBusy(true);
    setError(null);
    try {
      const r = await submitWeight(sessionId, weight);
      setServoState({ angle: r.servo_angle, seconds: r.hold_seconds });
      // when timer finishes, show reward + reset for next scan
      const finish = () => {
        setServoState(null);
        setReward(r);
        setRecentAward(r.tokens_awarded);
        setTokens(r.total_tokens);
      };
      // ServoTimer calls onDone after countdown; stash callback via window for simplicity
      (window as any).__servoOnDone = finish;
    } catch (e: any) {
      setError(e?.message ?? "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  async function resetForNextScan() {
    setReward(null);
    setCaptures([]);
    try {
      const s = await startSession();
      setSessionId(s.session_id);
    } catch {}
  }

  return (
    <main className="min-h-screen px-4 sm:px-8 py-8 max-w-6xl mx-auto">
      {/* ---- header -------------------------------------------------- */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-10">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-white/50 mb-2">
            <ScanLine className="w-4 h-4" />
            <span>Object Scanner</span>
            <span className="text-white/20">·</span>
            <Cpu className="w-4 h-4" />
            <span>YOLOv8n</span>
            <span className="text-white/20">·</span>
            <Zap className="w-4 h-4" />
            <span>Servo</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold gradient-text">
            Scan. Weigh. Earn.
          </h1>
          <p className="text-white/60 mt-2 max-w-xl">
            Capture an object from three angles, the AI detects what it is, the
            servo verifies the weight, and you collect tokens for every scan.
          </p>
        </div>
        <TokenDisplay total={tokens} recentlyAwarded={recentAward} />
      </header>

      {/* ---- progress steps ------------------------------------------ */}
      <ol className="grid grid-cols-3 gap-3 mb-8">
        {ANGLES.map((a, i) => {
          const done = i < captures.length;
          const active = i === angleIndex && !allCaptured;
          return (
            <motion.li
              key={a}
              animate={{ opacity: done || active ? 1 : 0.5 }}
              className={`glass rounded-2xl px-4 py-3 border ${
                active
                  ? "border-accent shadow-lg shadow-accent/20"
                  : done
                  ? "border-emerald-400/40"
                  : "border-white/10"
              }`}
            >
              <div className="text-xs uppercase tracking-widest text-white/50">
                Angle {i + 1}
              </div>
              <div className="font-semibold capitalize">
                {a} {done ? "✓" : active ? "← now" : ""}
              </div>
            </motion.li>
          );
        })}
      </ol>

      {/* ---- main content -------------------------------------------- */}
      {!allCaptured && currentAngle && (
        <WebcamCapture
          angle={currentAngle}
          angleIndex={angleIndex}
          totalAngles={ANGLES.length}
          onCapture={handleCapture}
          busy={busy}
        />
      )}

      {allCaptured && !servoState && !reward && (
        <WeightForm
          detectedLabel={detectedLabel}
          onSubmit={handleWeight}
          busy={busy}
        />
      )}

      {error && (
        <div className="mt-4 bg-red-500/15 border border-red-500/30 text-red-200 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* ---- floating gallery ---------------------------------------- */}
      <CaptureGallery captures={captures} />

      {/* ---- servo timer overlay ------------------------------------- */}
      {servoState && (
        <ServoTimer
          seconds={servoState.seconds}
          angle={servoState.angle}
          onDone={() => (window as any).__servoOnDone?.()}
        />
      )}

      {/* ---- reward modal -------------------------------------------- */}
      <RewardModal result={reward} onClose={resetForNextScan} />

      <footer className="text-center text-white/30 text-xs mt-16">
        FastAPI · Next.js · Ultralytics YOLOv8n · Arduino · openpyxl
      </footer>
    </main>
  );
}
