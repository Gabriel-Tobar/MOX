"use client";

import Link from "next/link";
import { ArrowRight, Sparkle, Handshake, Building2, FolderKanban } from "lucide-react";
import { PageHeader, StageBadge } from "@/components/common";
import { Card, SectionTitle, buttonCls } from "@/components/ui";
import { Donut, Bars } from "@/components/charts";
import { MiniKpi, MetricsLocked } from "@/components/dashboard/shared";
import { FamilyIcon } from "@/components/family-icon";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { toolsForCompany } from "@/lib/nav";
import { familyMeta } from "@/lib/meta";
import { compact, money, timeAgo } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

export function BuyerDashboard() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { opportunities, companies, deals, projects } = useData();
  const account = companies.find((c) => c.id === user?.companyId);
  const hasMetrics = toolsForCompany(account).includes("metrics");

  const available = opportunities.filter((o) => ["qualificado", "conectado", "negociacao"].includes(o.stage));
  const partners = companies.filter((c) => c.accessGranted && ["vendedor", "ambos"].includes(c.type));
  const negotiating = deals.filter((d) => ["interessada", "solicitou", "proposta", "negociacao"].includes(d.stage));
  const activeProjects = projects.filter((p) => p.status === "ativo").length;
  const volNegotiating = negotiating.reduce((a, d) => a + d.value, 0);

  const teaser = [...available].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 4);

  const byFamily = Object.entries(
    available.reduce<Record<string, number>>((acc, o) => {
      acc[o.family] = (acc[o.family] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([label, value]) => ({ value, color: familyMeta[label as keyof typeof familyMeta]?.accent }));

  const valueByFamily = Object.entries(
    available.reduce<Record<string, number>>((acc, o) => {
      acc[o.family] = (acc[o.family] ?? 0) + o.estValue;
      return acc;
    }, {}),
  )
    .map(([label, value]) => ({ label: t(`fam.${label}` as DictKey).split(" ")[0], value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  return (
    <div>
      <PageHeader
        title={t("nav.dashboard")}
        subtitle={t("dash.subtitle")}
        actions={
          <Link href="/mercado" className={buttonCls("lime", "md")}>
            {t("nav.marketplace")} <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      {hasMetrics ? (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <MiniKpi icon={<Sparkle className="h-[18px] w-[18px]" />} label="Oportunidades disponíveis" value={String(available.length)} accent="sky" />
            <MiniKpi icon={<Building2 className="h-[18px] w-[18px]" />} label="Empresas parceiras" value={String(partners.length)} accent="lime" />
            <MiniKpi icon={<Handshake className="h-[18px] w-[18px]" />} label="Em negociação" value={money(volNegotiating, lang)} accent="violet" />
            <MiniKpi icon={<FolderKanban className="h-[18px] w-[18px]" />} label="Projetos ativos" value={String(activeProjects)} accent="amber" />
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
            <Card>
              <SectionTitle title="Oportunidades por família" />
              {byFamily.length > 0 ? (
                <div className="flex items-center justify-center py-2">
                  <Donut segments={byFamily} />
                </div>
              ) : (
                <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>
              )}
            </Card>
            <Card className="lg:col-span-2">
              <SectionTitle title="Valor por família de material" />
              {valueByFamily.length > 0 ? <Bars data={valueByFamily} /> : <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>}
            </Card>
          </div>
        </>
      ) : (
        <MetricsLocked />
      )}

      <Card className="mt-3.5">
        <SectionTitle
          title="Oportunidades em destaque"
          hint="Ativos qualificados prontos para negociação — veja tudo no Mercado."
          right={
            <Link href="/mercado" className="inline-flex items-center gap-1 text-[0.8rem] text-lime-soft hover:underline">
              {t("common.all")} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        {teaser.length === 0 ? (
          <p className="text-[0.8rem] text-dim">Nenhuma oportunidade disponível no momento.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {teaser.map((o) => {
              const meta = familyMeta[o.family];
              return (
                <Link
                  key={o.id}
                  href="/mercado"
                  className="flex flex-col rounded-xl border border-line-2 bg-surface-2 p-3.5 transition-colors hover:border-lime/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
                      <FamilyIcon family={o.family} className="h-4 w-4" />
                    </span>
                    <StageBadge stage={o.stage} />
                  </div>
                  <p className="mt-2.5 line-clamp-2 text-[0.86rem] font-medium leading-snug text-text">{o.title}</p>
                  <p className="mt-1 truncate text-[0.72rem] text-dim">{o.location} · {o.country}</p>
                  <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[0.72rem]">
                    <span className="text-muted">{compact(o.volumeTon, lang)} t</span>
                    <span className="font-medium text-lime-soft">{money(o.estValue, lang)}</span>
                  </div>
                  <span className="mt-1.5 text-[0.68rem] text-dim">{timeAgo(o.updatedAt, lang)}</span>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex justify-center">
          <Link href="/mercado" className={buttonCls("dark", "sm")}>
            {t("nav.marketplace")} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Card>
    </div>
  );
}
