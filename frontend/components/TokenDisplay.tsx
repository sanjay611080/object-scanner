"use client";

import { motion } from "framer-motion";
import { Coins } from "lucide-react";

type Props = {
  total: number;
  recentlyAwarded?: number;
};

export default function TokenDisplay({ total, recentlyAwarded }: Props) {
  return (
    <div className="glass rounded-2xl px-5 py-3 flex items-center gap-3 border border-white/10">
      <motion.div
        animate={{ rotate: [0, 360] }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
      >
        <Coins className="w-6 h-6 text-gold" />
      </motion.div>
      <div className="flex flex-col">
        <span className="text-xs uppercase tracking-widest text-white/60">
          Tokens
        </span>
        <span className="text-2xl font-bold gradient-text leading-none">
          {total.toLocaleString()}
        </span>
      </div>
      {recentlyAwarded ? (
        <motion.span
          key={total}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="ml-2 text-emerald-400 text-sm font-bold"
        >
          +{recentlyAwarded}
        </motion.span>
      ) : null}
    </div>
  );
}
