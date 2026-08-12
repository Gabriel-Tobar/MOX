"use client";

import Link from "next/link";
import { ArrowRight, Boxes, ChevronRight, FolderKanban, Handshake, Microscope, PlusCircle, Sparkle, TrendingDown, TrendingUp } from "lucide-react";
import { StageBadge, PipelineBadge } from "@/components/common";
import { Card, SectionTitle, buttonCls } from "@/components/ui";
import { Donut, Funnel } from "@/components/charts";
import { MetricsLocked } from "@/components/dashboard/shared";
import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table";
import { FamilyIcon } from "@/components/family-icon";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { toolsForCompany } from "@/lib/nav";
import { stageOrder, familyMeta } from "@/lib/meta";
import { insights } from "@/lib/data/seed";
import { compact, money, timeAgo, cn } from "@/lib/utils";
import type { Opportunity } from "@/lib/types";
import type { DictKey } from "@/lib/i18n/dictionaries";

const negotiatingStages = ["interessada", "solicitou", "proposta", "negociacao"];

/**
 * Painel de mercado do usuário, exibido em Início — une o que antes ficava
 * separado em /dashboard por papel (comprador via Mercado, vendedor via seus ativos),
 * já que qualquer usuário pode explorar oportunidades e cadastrar as suas na mesma sessão.
 */
export function MarketPanel() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { opportunities, deals, projects, companies } = useData();
  const account = companies.find((c) => c.id === user?.companyId);
  const hasMetrics = toolsForCompany(account).includes("metrics");

  const available = opportunities.filter((o) => ["qualificado", "conectado", "negociacao"].includes(o.stage));
  const activeOpps = opportunities.filter((o) => !["fechado", "perdido"].includes(o.stage));
  const negotiating = deals.filter((d) => negotiatingStages.includes(d.stage));
  const activeProjects = projects.filter((p) => p.status === "ativo").length;
  const totalVolume = activeOpps.reduce((a, o) => a + o.volumeTon, 0);

  const teaser = [...available].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 4);

  const funnel = stageOrder.map((s) => ({
    label: t(`stage.${s}` as DictKey),
    value: opportunities.filter((o) => stageOrder.indexOf(o.stage) >= stageOrder.indexOf(s)).length,
  }));

  const dealsByStatus = Object.entries(
    deals.reduce<Record<string, number>>((acc, d) => {
      acc[d.stage] = (acc[d.stage] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([, value]) => ({ value }));

  const nextActions = [...negotiating].sort(
    (a, b) => new Date(a.nextActionAt).getTime() - new Date(b.nextActionAt).getTime(),
  );

  const volumeByFamily = activeOpps.reduce<Record<string, number>>((acc, o) => {
    acc[o.family] = (acc[o.family] ?? 0) + o.volumeTon;
    return acc;
  }, {});
  const familiesByVolume = Object.keys(volumeByFamily).sort((a, b) => volumeByFamily[b] - volumeByFamily[a]) as Opportunity["family"][];
  const topFamily = familiesByVolume.find((f) => insights.some((i) => i.family === f));
  const topInsight = topFamily ? insights.find((i) => i.family === topFamily) : undefined;

  const assetColumns: DataTableColumn<Opportunity>[] = [
    { key: "title", header: "Ativo", render: (o) => <span className="font-medium">{o.title}</span> },
    { key: "family", header: "Família", render: (o) => t(`fam.${o.family}` as DictKey).split(" ")[0] },
    { key: "volume", header: "Volume", align: "right", render: (o) => `${compact(o.volumeTon, lang)} t` },
    { key: "stage", header: "Estágio", render: (o) => <StageBadge stage={o.stage} /> },
    {
      key: "buyer",
      header: "Comprador conectado",
      render: (o) => deals.find((d) => d.opportunityId === o.id)?.companyName ?? "—",
    },
    { key: "updated", header: "Atualizado", align: "right", render: (o) => timeAgo(o.updatedAt, lang) },
  ];

  return (
    <div className="mt-3.5">
      {hasMetrics ? (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <FriendlyKpi icon={<Sparkle className="h-5 w-5" />} value={String(available.length)} label="Oportunidades disponíveis" caption="Ativos prontos pra negociar agora" accent="sky" />
            <FriendlyKpi icon={<Handshake className="h-5 w-5" />} value={String(negotiating.length)} label="Em negociação" caption="Negócios andando com compradores" accent="violet" />
            <FriendlyKpi icon={<Boxes className="h-5 w-5" />} value={`${compact(totalVolume, lang)} t`} label="Volume cadastrado" caption="Total de material já publicado" accent="lime" />
            <FriendlyKpi icon={<FolderKanban className="h-5 w-5" />} value={String(activeProjects)} label="Projetos ativos" caption="Iniciativas em andamento" accent="amber" />
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <SectionTitle title="Como suas oportunidades estão avançando" hint="Cada barra mostra quantos ativos já passaram por aquele estágio." />
              <Funnel steps={funnel} />
            </Card>
            <Card>
              <SectionTitle title="Negócios por status" hint="Distribuição de todos os negócios em andamento." />
              {dealsByStatus.length > 0 ? (
                <div className="flex items-center justify-center py-2">
                  <Donut segments={dealsByStatus} centerLabel={String(deals.length)} centerSub="negócios" />
                </div>
              ) : (
                <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>
              )}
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
      </Card>

      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle title={t("dash.howTo.title")} />
          <ol className="space-y-2.5">
            <HowToStep n={1} label={t("dash.howTo.step1")} />
            <HowToStep n={2} label={t("dash.howTo.step2")} />
            <HowToStep n={3} label={t("dash.howTo.step3")} />
          </ol>
          <Link href="/oportunidade" className={cn(buttonCls("lime", "sm"), "mt-4")}>
            <PlusCircle className="h-4 w-4" /> {t("dash.howTo.cta")}
          </Link>
        </Card>

        <Card>
          <SectionTitle title={t("dash.marketTeaser.title")} hint={t("dash.marketTeaser.hint")} />
          {topInsight && topFamily ? (
            <div>
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: `${familyMeta[topFamily].accent}1a`, color: familyMeta[topFamily].accent }}>
                  <FamilyIcon family={topFamily} className="h-4 w-4" />
                </span>
                <p className="text-[0.86rem] font-medium text-text">{t(familyMeta[topFamily].key as DictKey)}</p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-line-2 bg-surface-2 px-3 py-2">
                  <p className="text-[0.62rem] uppercase tracking-wide text-dim">{t("dash.marketTeaser.refPrice")}</p>
                  <p className="mt-0.5 text-[0.86rem] font-medium text-text">{money(topInsight.refPriceUsdTon, lang)}/t</p>
                </div>
                <div className="rounded-lg border border-line-2 bg-surface-2 px-3 py-2">
                  <p className="text-[0.62rem] uppercase tracking-wide text-dim">{t("dash.marketTeaser.trend")}</p>
                  <p className={cn("mt-0.5 flex items-center gap-1 text-[0.86rem] font-medium", topInsight.trendPct >= 0 ? "text-lime-soft" : "text-rose-300")}>
                    {topInsight.trendPct >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    {topInsight.trendPct >= 0 ? "+" : ""}{topInsight.trendPct}%
                  </p>
                </div>
              </div>
              <Link href="/caracterizacao" className="mt-3 inline-flex items-center gap-1 text-[0.8rem] text-lime-soft hover:underline">
                {t("dash.marketTeaser.cta")} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div>
              <p className="text-[0.8rem] text-dim">{t("dash.marketTeaser.empty")}</p>
              <Link href="/caracterizacao" className="mt-3 inline-flex items-center gap-1 text-[0.8rem] text-lime-soft hover:underline">
                <Microscope className="h-3.5 w-3.5" /> {t("dash.marketTeaser.cta")}
              </Link>
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-3.5">
        <SectionTitle title="Meus ativos" hint="Todos os ativos cadastrados e seu estágio atual." />
        <DataTable columns={assetColumns} rows={activeOpps} emptyLabel="Nenhum ativo cadastrado ainda." />
      </Card>

      <Card className="mt-3.5">
        <SectionTitle title="Negociações em andamento" />
        <ul className="space-y-2">
          {nextActions.slice(0, 6).map((d) => {
            const late = new Date(d.nextActionAt).getTime() < Date.now();
            return (
              <li key={d.id} className="flex items-center gap-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5">
                <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", late ? "bg-rose-500/10 text-rose-300" : "bg-lime/10 text-lime-soft")}>
                  <ChevronRight className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.84rem] text-text">{d.nextAction}</p>
                  <p className="truncate text-[0.72rem] text-dim">{d.companyName} · {timeAgo(d.nextActionAt, lang)}</p>
                </div>
                <PipelineBadge status={d.stage} />
              </li>
            );
          })}
          {nextActions.length === 0 && <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>}
        </ul>
      </Card>
    </div>
  );
}

const friendlyKpiAccent = {
  lime: "bg-lime/10 text-lime-soft",
  sky: "bg-sky-500/10 text-sky-300",
  violet: "bg-violet-500/10 text-violet-300",
  amber: "bg-amber-500/10 text-amber-300",
} as const;

/** KPI com legenda em linguagem simples embaixo do número — pra leigo entender de cara o que aquilo significa. */
function FriendlyKpi({
  icon,
  value,
  label,
  caption,
  accent,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  caption: string;
  accent: keyof typeof friendlyKpiAccent;
}) {
  return (
    <div className="card-surface spot flex items-start gap-3.5 p-4">
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", friendlyKpiAccent[accent])}>{icon}</span>
      <div className="min-w-0">
        <div className="display text-2xl leading-none text-text">{value}</div>
        <p className="mt-1.5 text-[0.82rem] font-medium text-text">{label}</p>
        <p className="mt-0.5 text-[0.72rem] leading-snug text-dim">{caption}</p>
      </div>
    </div>
  );
}

function HowToStep({ n, label }: { n: number; label: string }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lime/10 text-[0.78rem] font-semibold text-lime-soft">{n}</span>
      <p className="text-[0.84rem] text-muted">{label}</p>
    </li>
  );
}
