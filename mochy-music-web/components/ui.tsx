"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, X } from "lucide-react";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";

export function IconButton({ label, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button type="button" className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

export function SectionHeader({ title, href, eyebrow }: { title: string; href?: string; eyebrow?: string }) {
  return <div className="section-header">
    <div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2></div>
    {href && <Link href={href} className="section-link" aria-label={`See all ${title}`}>See all <ChevronRight size={17} /></Link>}
  </div>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`toggle ${checked ? "is-on" : ""}`} onClick={() => onChange(!checked)}><span /></button>;
}

export function Sheet({ open, onClose, title, children, className = "" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; className?: string }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => dialogRef.current?.querySelector<HTMLElement>("button, input, select, textarea, a[href], [tabindex='0']")?.focus(), 80);
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
      if (event.key !== "Tab" || !dialogRef.current) return;
      const controls = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex='0']")].filter((element) => element.getBoundingClientRect().width > 0);
      if (!controls.length) return;
      const first = controls[0]; const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", listener);
    return () => { window.clearTimeout(focusTimer); window.removeEventListener("keydown", listener); previous?.focus(); };
  }, [open]);

  return <AnimatePresence>
    {open && <motion.div className="sheet-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.button className="sheet-scrim" aria-label={`Close ${title}`} onClick={onClose} />
      <motion.section
        ref={dialogRef}
        className={`sheet ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ y: "100%", opacity: 0.7 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        transition={{ type: "spring", damping: 30, stiffness: 320 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, info) => { if (info.offset.y > 130 || info.velocity.y > 900) onClose(); }}
      >
        <div className="sheet-handle" />
        <header className="sheet-header"><h2 id={titleId}>{title}</h2><IconButton label={`Close ${title}`} onClick={onClose}><X size={20} /></IconButton></header>
        <div className="sheet-content">{children}</div>
      </motion.section>
    </motion.div>}
  </AnimatePresence>;
}

export function PlayingBars({ active = true }: { active?: boolean }) {
  return <span className={`playing-bars ${active ? "is-active" : ""}`} aria-hidden="true"><i /><i /><i /></span>;
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-state-icon">{icon}</div><h3>{title}</h3><p>{body}</p>{action}</div>;
}
