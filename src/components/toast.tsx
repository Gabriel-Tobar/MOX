"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Info, X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "info" | "error";
interface ToastAction {
  label: string;
  onClick: () => void;
}
interface Toast {
  id: number;
  kind: ToastKind;
  msg: string;
  action?: ToastAction;
}

const Ctx = createContext<{
  toast: (msg: string, kind?: ToastKind, action?: ToastAction) => void;
} | null>(null);

let counter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((msg: string, kind: ToastKind = "success", action?: ToastAction) => {
    const id = ++counter;
    setToasts((t) => [...t, { id, kind, msg, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 6500 : 3800);
  }, []);

  const remove = (id: number) =>
    setToasts((t) => t.filter((x) => x.id !== id));

  const icon = {
    success: <Check className="h-4 w-4 text-lime-soft" />,
    info: <Info className="h-4 w-4 text-sky-300" />,
    error: <AlertTriangle className="h-4 w-4 text-rose-400" />,
  };

  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      {/* topo (não bottom-right) pra não colidir com o botão flutuante de Suporte MOX */}
      <div className="pointer-events-none fixed right-5 top-5 z-[200] flex flex-col gap-2.5">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line-2 bg-surface-2/95 px-4 py-3 shadow-card backdrop-blur"
            >
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-lg",
                  t.kind === "success" && "bg-lime/15",
                  t.kind === "info" && "bg-sky-500/15",
                  t.kind === "error" && "bg-rose-500/15",
                )}
              >
                {icon[t.kind]}
              </span>
              <p className="max-w-[220px] text-[0.85rem] text-text">{t.msg}</p>
              {t.action && (
                <button
                  onClick={() => { t.action?.onClick(); remove(t.id); }}
                  className="shrink-0 rounded-lg border border-line-2 bg-surface px-2.5 py-1 text-[0.76rem] font-medium text-lime-soft transition-colors hover:bg-lime/10"
                >
                  {t.action.label}
                </button>
              )}
              <button
                onClick={() => remove(t.id)}
                className="ml-1 shrink-0 text-dim transition-colors hover:text-text"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useToast precisa estar dentro de <ToastProvider>");
  return c.toast;
}
