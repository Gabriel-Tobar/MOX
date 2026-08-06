"use client";

import { motion, AnimatePresence } from "framer-motion";
import { ShieldAlert, X } from "lucide-react";
import { useData } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import type { UserAlert } from "@/lib/types";

/** Alertas que o ADM enviou diretamente para o e-mail do usuário logado. */
export function UserAlertBanner({ email }: { email: string }) {
  const { alerts, markAlertRead } = useData();
  const { t } = useI18n();
  const mine = alerts.filter((a) => a.targetEmail === email && !a.read);

  return (
    <AnimatePresence>
      {mine.map((a) => (
        <AlertRow key={a.id} alert={a} onDismiss={() => markAlertRead(a.id)} t={t} />
      ))}
    </AnimatePresence>
  );
}

function AlertRow({ alert: a, onDismiss, t }: { alert: UserAlert; onDismiss: () => void; t: (k: any) => string }) {
  const blocking = a.kind === "bloqueio";
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className={
        blocking
          ? "mx-auto mt-4 max-w-[1240px] px-4 sm:px-6"
          : "mx-auto mt-4 max-w-[1240px] px-4 sm:px-6"
      }
    >
      <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/[0.08] px-3.5 py-3 text-[0.84rem] text-rose-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{blocking ? t("alert.kind.bloqueio") : t("alert.kind.personalizado")}</p>
          <p className="mt-0.5 text-rose-200/90">{a.message}</p>
        </div>
        <button onClick={onDismiss} className="shrink-0 text-rose-300/70 hover:text-rose-200" title={t("common.close")}>
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
}
