"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Capture } from "@/lib/api";
import { CheckCircle2 } from "lucide-react";

type Props = {
  captures: Capture[];
};

export default function CaptureGallery({ captures }: Props) {
  if (captures.length === 0) return null;
  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col gap-3 items-end">
      <div className="text-xs text-white/60 font-mono uppercase tracking-widest pr-1">
        Captured · {captures.length}/3
      </div>
      <div className="flex flex-col gap-3">
        <AnimatePresence>
          {captures.map((c, i) => (
            <motion.div
              key={c.angle}
              layout
              initial={{ opacity: 0, x: 80, scale: 0.6 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 80 }}
              transition={{ type: "spring", stiffness: 200, damping: 18 }}
              className="glass rounded-2xl p-2 pr-3 flex items-center gap-3 shadow-xl border border-white/10"
            >
              <div className="relative">
                <img
                  src={c.image_url}
                  alt={c.angle}
                  className="w-20 h-20 object-cover rounded-xl"
                />
                <div className="absolute -top-1 -right-1 bg-emerald-400 text-black rounded-full p-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="flex flex-col min-w-[110px]">
                <span className="text-xs uppercase tracking-widest text-white/60">
                  Angle {i + 1}
                </span>
                <span className="font-semibold capitalize">{c.angle}</span>
                {c.detection ? (
                  <span className="text-xs text-accent">
                    {c.detection.label} · {(c.detection.confidence * 100).toFixed(0)}%
                  </span>
                ) : (
                  <span className="text-xs text-white/40">no detection</span>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
