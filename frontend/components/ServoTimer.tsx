"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Cog } from "lucide-react";

type Props = {
  seconds: number;
  angle: number;
  onDone: () => void;
};

export default function ServoTimer({ seconds, angle, onDone }: Props) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    if (remaining <= 0) {
      const t = setTimeout(onDone, 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, onDone]);

  const pct = (remaining / seconds) * 100;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
    >
      <div className="glass rounded-3xl p-10 max-w-md w-[90%] text-center border border-white/10">
        <motion.div
          animate={{ rotate: [0, angle, angle, 0] }}
          transition={{ duration: seconds, times: [0, 0.1, 0.9, 1], ease: "easeInOut" }}
          className="mx-auto mb-6 w-28 h-28 rounded-full bg-gradient-to-br from-accent to-accent2 flex items-center justify-center shadow-2xl"
        >
          <Cog className="w-14 h-14 text-black" />
        </motion.div>
        <div className="text-sm uppercase tracking-widest text-white/60 mb-2">
          Servo rotating to
        </div>
        <div className="text-4xl font-bold gradient-text mb-6">{angle}°</div>

        <div className="relative w-full h-3 rounded-full bg-white/10 overflow-hidden mb-3">
          <motion.div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-accent to-accent2"
            initial={{ width: "100%" }}
            animate={{ width: `${pct}%` }}
            transition={{ ease: "linear", duration: 1 }}
          />
        </div>
        <div className="text-6xl font-mono font-bold gradient-text">
          {remaining > 0 ? `${remaining}s` : "Done!"}
        </div>
        <p className="text-xs text-white/50 mt-3">
          Servo will return to 0° automatically.
        </p>
      </div>
    </motion.div>
  );
}
