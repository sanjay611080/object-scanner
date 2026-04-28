"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Coins, Gift, X } from "lucide-react";
import { SubmitResponse } from "@/lib/api";

type Props = {
  result: SubmitResponse | null;
  onClose: () => void;
};

export default function RewardModal({ result, onClose }: Props) {
  return (
    <AnimatePresence>
      {result && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ scale: 0.85, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.85, y: 20 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
            className="glass relative rounded-3xl p-8 max-w-md w-full border border-white/10"
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-white/50 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex justify-center mb-4">
              <motion.div
                animate={{ rotate: [0, 12, -12, 0] }}
                transition={{ repeat: Infinity, duration: 2.5 }}
                className="w-20 h-20 rounded-full bg-gradient-to-br from-gold to-orange-400 flex items-center justify-center shadow-2xl"
              >
                <Gift className="w-10 h-10 text-black" />
              </motion.div>
            </div>

            <h2 className="text-3xl text-center font-bold gradient-text mb-1">
              Reward Unlocked!
            </h2>
            <p className="text-center text-white/60 mb-6">
              Saved to Excel & ready to spend
            </p>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <Stat label="Detected" value={result.label} />
              <Stat label="Weight" value={`${result.weight_kg} kg`} />
              <Stat label="Servo angle" value={`${result.servo_angle}°`} />
              <Stat label="Held for" value={`${result.hold_seconds}s`} />
            </div>

            <div className="mt-6 flex items-center justify-center gap-3 bg-black/30 rounded-2xl py-4 border border-gold/30">
              <Coins className="w-7 h-7 text-gold" />
              <span className="text-3xl font-bold text-gold">
                +{result.tokens_awarded}
              </span>
              <span className="text-white/50 ml-2">
                Total: {result.total_tokens}
              </span>
            </div>

            <button
              onClick={onClose}
              className="btn-primary w-full mt-6 justify-center flex"
            >
              Scan another item
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-black/30 rounded-xl p-3 border border-white/5">
      <div className="text-xs uppercase tracking-widest text-white/50">{label}</div>
      <div className="font-semibold capitalize">{value}</div>
    </div>
  );
}
