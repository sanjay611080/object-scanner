"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Scale, Send } from "lucide-react";

type Props = {
  detectedLabel: string | null;
  onSubmit: (weight: number) => Promise<void>;
  busy: boolean;
};

export default function WeightForm({ detectedLabel, onSubmit, busy }: Props) {
  const [weight, setWeight] = useState<string>("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weight);
    if (!Number.isFinite(w) || w <= 0) return;
    await onSubmit(w);
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={submit}
      className="glass rounded-3xl p-6 mt-8 border border-white/10"
    >
      <div className="flex items-center gap-2 text-sm text-white/60 mb-4 font-mono uppercase tracking-widest">
        <Scale className="w-4 h-4" />
        Step 2 · Enter weight
      </div>
      {detectedLabel && (
        <p className="text-white/80 mb-4">
          Detected object: <span className="font-semibold capitalize text-accent">{detectedLabel}</span>
        </p>
      )}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="number"
          step="0.01"
          min="0"
          required
          placeholder="Weight in kilograms"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          className="flex-1 bg-black/30 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-accent text-lg"
        />
        <button type="submit" disabled={busy} className="btn-primary flex items-center justify-center gap-2">
          <Send className="w-4 h-4" />
          {busy ? "Sending…" : "Send to Servo"}
        </button>
      </div>
      <p className="text-xs text-white/40 mt-3">
        Servo angle is computed as <span className="text-accent">weight ÷ 10kg × 180°</span> (clamped 0–180).
        It holds for 5s and returns to 0°.
      </p>
    </motion.form>
  );
}
