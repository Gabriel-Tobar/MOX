"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * O "!" que aparece do lado de qualquer dado/estatística do sistema.
 * Hover no desktop, toque para alternar no mobile. Sempre acessível via teclado.
 */
export function InfoTip({
  text,
  side = "top",
  className,
}: {
  text: string;
  side?: "top" | "bottom";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={ref} className={cn("relative inline-flex", className)}>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label="Mais informações"
        className="grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border border-line-2 bg-surface-3 text-[0.58rem] font-bold leading-none text-dim transition-colors hover:border-lime/50 hover:text-lime-soft focus-visible:border-lime/50 focus-visible:text-lime-soft"
      >
        !
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            initial={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            role="tooltip"
            className={cn(
              "pointer-events-none absolute left-1/2 z-50 w-[200px] -translate-x-1/2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 text-left text-[0.72rem] leading-snug text-muted shadow-card",
              side === "top" ? "bottom-full mb-2" : "top-full mt-2",
            )}
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
