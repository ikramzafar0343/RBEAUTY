"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Subtle staggered entrance for dashboard cards; disabled automatically under reduced motion. */
export function Reveal({ children, index = 0, className }: { children: ReactNode; index?: number | undefined; className?: string | undefined }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: index * 0.045, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
