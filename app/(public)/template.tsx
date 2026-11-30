"use client";
import { motion } from "motion/react";

/** Soft fade between public screens. Opacity only: a transform here would break the sticky/fixed elements inside pages. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>{children}</motion.div>;
}
