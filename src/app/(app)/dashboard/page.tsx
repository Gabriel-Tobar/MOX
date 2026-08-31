"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutDashboard, PlusCircle, TrendingUp } from "lucide-react";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { SystemOverview } from "@/components/dashboard/system-overview";
import { PageHeader } from "@/components/common";
import { buttonCls } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Mark } from "@/components/brand";
import { cn } from "@/lib/utils";

/**
 * Dashboard — página exclusiva do ADM. Usuário comum não tem painel de números em canto
 * nenhum do sistema (o mundo dele é catálogo: Mercado, melhores ativos, novidades), então
 * quem não é ADM que chegar aqui por link antigo é mandado de volta pro Início.
 *
 * São duas leituras diferentes da operação, e misturar as duas numa rolagem só afogava
 * ambas: "Sistema" é o estado da plataforma (contas, catálogo, moderação, reputação,
 * conversas) e "Comercial" é o funil de negócios que já existia.
 */
export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const isAdmin = user?.role === "admin";
  const [tab, setTab] = useState<"sistema" | "comercial">("sistema");

  useEffect(() => {
    if (!loading && user && !isAdmin) router.replace("/inicio");
  }, [loading, user, isAdmin, router]);

  if (!isAdmin) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Mark className="h-8 w-8 animate-pulse" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("nav.dashboard")}
        subtitle="O sistema inteiro em números: contas, catálogo, moderação, reputação e conversas."
        actions={
          <Link href="/oportunidade" className={buttonCls("lime", "md")}>
            <PlusCircle className="h-4 w-4" /> {t("nav.opportunity")}
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {([
          { key: "sistema", label: "Visão do sistema", icon: LayoutDashboard },
          { key: "comercial", label: "Funil comercial", icon: TrendingUp },
        ] as const).map((tb) => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-pill px-3.5 py-2 text-[0.82rem] transition-colors",
              tab === tb.key
                ? "bg-text font-medium text-bg"
                : "border border-line-2 bg-surface-2 text-muted hover:text-text",
            )}
          >
            <tb.icon className="h-3.5 w-3.5" />
            {tb.label}
          </button>
        ))}
      </div>

      {tab === "sistema" ? <SystemOverview /> : <AdminDashboard embedded />}
    </div>
  );
}
