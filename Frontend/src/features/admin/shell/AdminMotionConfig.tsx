"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Admin animations follow the operating system's reduced-motion preference. */
export function AdminMotionConfig({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
