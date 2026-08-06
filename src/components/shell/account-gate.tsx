"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Ban, Clock, Lock, LifeBuoy, PauseCircle, Receipt, Tag } from "lucide-react";
import { buttonCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

const reasonMeta = {
  pending: { icon: Clock, titleKey: "gate.pending.title", descKey: "gate.pending.desc" },
  blocked: { icon: Ban, titleKey: "gate.blocked.title", descKey: "gate.blocked.desc" },
  suspended: { icon: PauseCircle, titleKey: "gate.suspended.title", descKey: "gate.suspended.desc" },
} satisfies Record<string, { icon: React.ElementType; titleKey: DictKey; descKey: DictKey }>;

export type GateReason = keyof typeof reasonMeta;

export function AccountGateScreen({ reason }: { reason: GateReason }) {
  const { t } = useI18n();
  const meta = reasonMeta[reason];
  const Icon = meta.icon;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-amber-500/10 text-amber-300">
        <Icon className="h-7 w-7" />
      </span>
      <h2 className="display mt-5 text-2xl text-text">{t(meta.titleKey)}</h2>
      <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">{t(meta.descKey)}</p>
    </div>
  );
}

export function PlanLockedScreen() {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-violet-500/10 text-violet-300">
        <Lock className="h-7 w-7" />
      </span>
      <h2 className="display mt-5 text-2xl text-text">{t("gate.planLocked.title")}</h2>
      <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">{t("gate.planLocked.desc")}</p>
      <a href="mailto:suporte@mox.com" className={cn(buttonCls("lime", "md"), "mt-5")}>
        {t("gate.planLocked.cta")}
      </a>
    </div>
  );
}

/**
 * Página de vendedor vista por um comprador — mostrada "de longe" (embaçada, com um
 * cadeado animado por cima), para deixar claro que a área existe e o que ela oferece,
 * sem dar acesso. CTA abre o Suporte MOX (evento global, o widget flutuante escuta)
 * e outro leva ao fluxo já existente de virar vendedor verificado.
 */
export function SellerLockedScreen() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line-2">
      <div aria-hidden className="pointer-events-none select-none p-5 opacity-70 blur-[6px] sm:p-6">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-line-2 bg-surface-2" />
          ))}
        </div>
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-bg/55 px-6 py-16 text-center backdrop-blur-sm">
        <motion.span
          initial={{ rotate: -6 }}
          animate={{ rotate: [-6, 6, -6] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          className="grid h-14 w-14 place-items-center rounded-2xl border border-line-2 bg-surface text-lime-soft shadow-card"
        >
          <Lock className="h-6 w-6" />
        </motion.span>
        <div>
          <h3 className="display text-xl text-text">{t("sellerLock.title")}</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-[0.86rem] leading-relaxed text-muted">{t("sellerLock.desc")}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button onClick={() => router.push("/perfil?verify=seller")} className={cn(buttonCls("lime", "md"))}>
            <Tag className="h-4 w-4" /> {t("sellerLock.unlock")}
          </button>
          <button
            onClick={() => window.dispatchEvent(new Event("mox:open-support"))}
            className={cn(buttonCls("ghost", "md"))}
          >
            <LifeBuoy className="h-4 w-4" /> {t("sellerLock.support")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function InactiveAccountBanner() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-[0.82rem] text-amber-200 sm:px-6">
      <Receipt className="h-4 w-4 shrink-0" />
      <p className="flex-1">{t("gate.inactive.desc")}</p>
      <a href="mailto:suporte@mox.com" className="shrink-0 font-medium underline underline-offset-2">
        {t("gate.inactive.cta")}
      </a>
    </div>
  );
}
