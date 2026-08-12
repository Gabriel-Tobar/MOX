"use client";

import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Recycle, Users, Boxes } from "lucide-react";
import { PageHeader, KpiCard, Timestamps } from "@/components/common";
import { Badge } from "@/components/ui";
import { Donut } from "@/components/charts";
import { FamilyIcon } from "@/components/family-icon";
import { useI18n } from "@/lib/i18n";
import { insights } from "@/lib/data/seed";
import { familyMeta } from "@/lib/meta";
import { compact, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

const palette = ["rgb(var(--accent))", "#232A3D", "#7FD1E8", "#B79CF0"];

export default function CharacterizationPage() {
  const { t, lang } = useI18n();

  const avgRecover = Math.round(insights.reduce((a, i) => a + i.recoverablePct, 0) / insights.length);
  const totalBuyers = insights.reduce((a, i) => a + i.buyersMapped, 0);
  const totalVol = insights.reduce((a, i) => a + i.volumeAnalyzedTon, 0);

  return (
    <div>
      <PageHeader title={t("char.title")} subtitle={t("char.subtitle")} />

      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <KpiCard label={t("nav.characterization")} value={String(insights.length)} icon={<Recycle className="h-[18px] w-[18px]" />} accent="lime" info={t("tip.char.total")} />
        <KpiCard label={t("char.recoverable")} value={`${avgRecover}%`} icon={<TrendingUp className="h-[18px] w-[18px]" />} accent="sky" info={t("tip.char.recoverable")} />
        <KpiCard label={t("char.buyers")} value={String(totalBuyers)} icon={<Users className="h-[18px] w-[18px]" />} accent="violet" info={t("tip.char.buyers")} />
        <KpiCard label={t("char.analyzed")} value={`${compact(totalVol, lang)} t`} icon={<Boxes className="h-[18px] w-[18px]" />} accent="amber" info={t("tip.char.analyzed")} />
      </div>

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2 xl:grid-cols-3">
        {insights.map((ins) => {
          const meta = familyMeta[ins.family];
          return (
            <div key={ins.family} className="card-surface spot p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
                    <FamilyIcon family={ins.family} className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[0.95rem] font-medium text-text">{t(meta.key as DictKey)}</p>
                    <p className="text-[0.76rem] text-dim">US$ {ins.refPriceUsdTon}/t</p>
                  </div>
                </div>
                <Badge className={cn("shrink-0 ring-1", ins.trendPct >= 0 ? "text-lime-soft bg-lime/10 ring-lime/30" : "text-rose-300 bg-rose-500/10 ring-rose-500/30")}>
                  {ins.trendPct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />} {ins.trendPct >= 0 ? "+" : ""}{ins.trendPct}%
                </Badge>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <MiniStat label={t("char.recoverable")} value={`${ins.recoverablePct}%`} />
                <MiniStat label={t("char.buyers")} value={String(ins.buyersMapped)} />
                <MiniStat label={t("char.analyzed")} value={`${compact(ins.volumeAnalyzedTon, lang)}t`} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-line pt-4">
                <Donut segments={ins.composition.map((c) => ({ value: c.pct }))} size={104} centerLabel={`${ins.recoverablePct}%`} centerSub={t("char.recoverable")} />
                <div className="flex-1 space-y-1.5">
                  {ins.composition.map((c, i) => (
                    <div key={c.label} className="flex items-center gap-2 text-[0.78rem]">
                      <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: palette[i % palette.length] }} />
                      <span className="flex-1 truncate text-muted">{c.label}</span>
                      <span className="font-medium text-text">{c.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3"><Timestamps createdAt={ins.updatedAt} updatedAt={ins.updatedAt} compact /></div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
      <div className="text-[0.84rem] font-medium text-text">{value}</div>
      <div className="text-[0.6rem] text-dim">{label}</div>
    </div>
  );
}
