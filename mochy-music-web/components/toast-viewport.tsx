"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { usePlayer } from "./player-provider";

export function ToastViewport() {
  const { toasts } = usePlayer();
  return <div className="toast-viewport" aria-live="polite" aria-atomic="true">
    <AnimatePresence initial={false}>{toasts.map((toast) => <motion.div className="toast" key={toast.id} initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}><Check size={16} />{toast.message}</motion.div>)}</AnimatePresence>
  </div>;
}
