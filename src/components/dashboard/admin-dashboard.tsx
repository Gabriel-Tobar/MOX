"use client";

import Link from "next/link";
import {
  FolderKanban,
  Sparkle,
  Handshake,
  ListTodo,
  CheckCircle2,
  ArrowUpRight,
  PlusCircle,
  GitBranch,
  Timer,
  Users,
  Boxes,
  Wallet,
  ChevronRight,
} from "lucide-react";
import { PageHeader, PipelineBadge, Timestamps } from "@/components/common";
import { Card, SectionTitle, buttonCls } from "@/components/ui";
import { InfoTip } from "@/components/info-tip";
import { Funnel, Bars } from "@/components/charts";
import { MiniKpi, ActivityRow } from "@/components/dashboard/shared";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { activity } from "@/lib/data/seed";
import { stageOrder } from "@/lib/meta";
import { compact, money, timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

/** `embedded`: renderizado dentro do Início (que já tem o próprio cabeçalho), sem PageHeader próprio. */
export function AdminDashboard({ embedded }: { embedded?: boolean } = {}) {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { opportunities, projects, deals, pipelineStages, closures } = useData();
  const canCreate = user?.role === "admin";

  /* ---------- KPIs (blueprint) ---------- */
  const activeProjects = projects.filter((p) => p.status === "ativo").length;
  const newOpps = opportunities.filter((o) => ["novo", "caracterizacao"].includes(o.stage)).length;
  const negotiating = deals.filter((d) => ["interessada", "solicitou", "proposta", "negociacao"].includes(d.stage)).length;
  const activeDeals = deals.filter((d) => !["fechado", "perdido"].includes(d.stage));
  const overdue = activeDeals.filter((d) => new Date(d.nextActionAt).getTime() < Date.now()).length;
  const doneProjects = projects.filter((p) => p.status === "encerrado").length + closures.filter((c) => c.outcome === "ganha").length;

  /* ---------- Funil ---------- */
  const funnel = stageOrder.map((s) => ({
    label: t(`stage.${s}` as DictKey),
    value: opportunities.filter((o) => stageOrder.indexOf(o.stage) >= stageOrder.indexOf(s)).length,
  }));

  /* ---------- Indicadores de eficiência ---------- */
  const closedDeals = deals.filter((d) => d.stage === "fechado");
  const conv = deals.length ? Math.round((closedDeals.length / deals.length) * 100) : 0;
  const buyersConsulted = new Set(deals.map((d) => d.companyId)).size;
  const volTraded = opportunities.filter((o) => ["conectado", "negociacao", "fechado"].includes(o.stage)).reduce((a, o) => a + o.volumeTon, 0);
  const valueMoved = closedDeals.reduce((a, d) => a + d.value, 0) + closures.filter((c) => c.outcome === "ganha").reduce((a, c) => a + (c.finalValue ?? 0), 0);

  const indicators = [
    { icon: <Timer className="h-4 w-4" />, label: t("dash.ind.toChar"), value: "1,8 d", tip: t("tip.ind.toChar") },
    { icon: <Timer className="h-4 w-4" />, label: t("dash.ind.toBuyer"), value: "3,2 d", tip: t("tip.ind.toBuyer") },
    { icon: <Timer className="h-4 w-4" />, label: t("dash.ind.toProposal"), value: "6,5 d", tip: t("tip.ind.toProposal") },
    { icon: <Timer className="h-4 w-4" />, label: t("dash.ind.toClose"), value: "18 d", tip: t("tip.ind.toClose") },
    { icon: <Users className="h-4 w-4" />, label: t("dash.ind.buyersConsulted"), value: String(buyersConsulted), tip: t("tip.ind.buyersConsulted") },
    { icon: <GitBranch className="h-4 w-4" />, label: t("dash.kpi.conversion"), value: `${conv}%`, tip: t("tip.ind.conversion") },
    { icon: <Boxes className="h-4 w-4" />, label: t("dash.ind.volume"), value: `${compact(volTraded, lang)} t`, tip: t("tip.ind.volume") },
    { icon: <Wallet className="h-4 w-4" />, label: t("dash.ind.value"), value: money(valueMoved, lang), tip: t("tip.ind.value") },
  ];

  /* ---------- Analytics avançado (V4) ---------- */
  const valueByFamily = Object.entries(
    opportunities.reduce<Record<string, number>>((acc, o) => {
      acc[o.family] = (acc[o.family] ?? 0) + o.estValue;
      return acc;
    }, {}),
  )
    .map(([label, value]) => ({ label: t(`fam.${label}` as DictKey).split(" ")[0], value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const dealsByStatus = Object.entries(
    deals.reduce<Record<string, number>>((acc, d) => {
      acc[d.stage] = (acc[d.stage] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([id, value]) => ({ label: (pipelineStages.find((s) => s.id === id)?.label ?? id).split(" ")[0], value }));

  const lastUpdate = [...opportunities, ...deals].map((x) => x.updatedAt).sort().reverse()[0] ?? new Date().toISOString();
  const nextActions = [...activeDeals].sort((a, b) => new Date(a.nextActionAt).getTime() - new Date(b.nextActionAt).getTime());

  return (
    <div>
      {!embedded && (
        <PageHeader
          title={t("nav.dashboard")}
          subtitle={t("dash.subtitle")}
          actions={
            canCreate && (
              <Link href="/oportunidade" className={buttonCls("lime", "md")}>
                <PlusCircle className="h-4 w-4" /> {t("nav.opportunity")}
              </Link>
            )
          }
        />
      )}

      <div className="mb-4">
        <Timestamps createdAt={lastUpdate} updatedAt={lastUpdate} compact />
      </div>

      {/* ---------- KPIs ---------- */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <MiniKpi icon={<FolderKanban className="h-[18px] w-[18px]" />} label={t("dash.kpi.activeProjects")} value={String(activeProjects)} info={t("tip.dash.activeProjects")} accent="lime" />
        <MiniKpi icon={<Sparkle className="h-[18px] w-[18px]" />} label={t("dash.kpi.newOpps")} value={String(newOpps)} info={t("tip.dash.newOpps")} accent="sky" />
        <MiniKpi icon={<Handshake className="h-[18px] w-[18px]" />} label={t("dash.kpi.negotiating")} value={String(negotiating)} info={t("tip.dash.negotiating")} accent="violet" />
        <MiniKpi icon={<ListTodo className="h-[18px] w-[18px]" />} label={t("dash.kpi.tasks")} value={String(activeDeals.length)} sub={overdue ? `${overdue} ${t("pipe.overdue").toLowerCase()}` : undefined} info={t("tip.dash.tasks")} accent="amber" />
        <MiniKpi icon={<CheckCircle2 className="h-[18px] w-[18px]" />} label={t("dash.kpi.done")} value={String(doneProjects)} info={t("tip.dash.done")} accent="lime" />
      </div>

      {/* ---------- Funil + Próximas ações ---------- */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle
            title={t("dash.funnel")}
            hint={t("opp.subtitle")}
            right={
              <div className="flex items-center gap-2.5">
                <InfoTip text={t("tip.dash.funnel")} />
                <Link href="/pipeline" className="inline-flex items-center gap-1 text-[0.8rem] text-muted transition-colors hover:text-lime-soft">{t("common.viewAll")} <ArrowUpRight className="h-3.5 w-3.5" /></Link>
              </div>
            }
          />
          <Funnel steps={funnel} />
        </Card>

        <Card>
          <SectionTitle title={t("dash.nextActions")} />
          <ul className="space-y-2">
            {nextActions.slice(0, 5).map((d) => {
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
          </ul>
        </Card>
      </div>

      {/* ---------- Indicadores + Atividade ---------- */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle title={t("dash.indicators")} hint="Eficiência operacional" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {indicators.map((ind) => (
              <div key={ind.label} className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
                <div className="flex items-start justify-between">
                  <span className="text-lime-soft">{ind.icon}</span>
                  <InfoTip text={ind.tip} />
                </div>
                <div className="mt-2 display text-lg text-text">{ind.value}</div>
                <div className="text-[0.68rem] leading-tight text-dim">{ind.label}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <SectionTitle title={t("dash.activity")} />
          <ul className="space-y-1">
            {activity.slice(0, 6).map((a) => (
              <ActivityRow key={a.id} item={a} label={timeAgo(a.at, lang)} />
            ))}
          </ul>
        </Card>
      </div>

      {/* ---------- ANALYTICS AVANÇADO (V4) ---------- */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Card>
          <SectionTitle title={t("analytics.byFamily")} hint={t("analytics.subtitle")} />
          {valueByFamily.length > 0 ? <Bars data={valueByFamily} /> : <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>}
        </Card>
        <Card>
          <SectionTitle title={t("analytics.byStatus")} />
          {dealsByStatus.length > 0 ? <Bars data={dealsByStatus} /> : <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>}
        </Card>
      </div>
    </div>
  );
}
