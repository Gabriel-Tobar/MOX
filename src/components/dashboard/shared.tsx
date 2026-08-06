import { Plus, Cog, GitBranch, Archive, Zap, Lock } from "lucide-react";
import { InfoTip } from "@/components/info-tip";
import { Card, buttonCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ActivityItem } from "@/lib/types";

export function MiniKpi({
  icon,
  label,
  value,
  sub,
  info,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  info?: string;
  accent: "lime" | "sky" | "violet" | "amber";
}) {
  const cls = {
    lime: "text-lime-soft bg-lime/10",
    sky: "text-sky-300 bg-sky-500/10",
    violet: "text-violet-300 bg-violet-500/10",
    amber: "text-amber-300 bg-amber-500/10",
  }[accent];
  return (
    <div className="card-surface spot p-4">
      <div className="flex items-start justify-between">
        <span className={cn("grid h-8 w-8 place-items-center rounded-lg", cls)}>{icon}</span>
        {info && <InfoTip text={info} />}
      </div>
      <div className="mt-3 display text-[1.7rem] leading-none text-text">{value}</div>
      <div className="mt-1 text-[0.76rem] text-muted">{label}</div>
      {sub && <div className="text-[0.68rem] text-rose-300">{sub}</div>}
    </div>
  );
}

/** Upsell exibido no lugar de KPIs/gráficos quando a conta não tem a ferramenta "metrics" liberada. */
export function MetricsLocked() {
  const { t } = useI18n();
  return (
    <Card spotlight={false} className="flex flex-col items-center py-10 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface-3 text-dim">
        <Lock className="h-5 w-5" />
      </span>
      <h3 className="display mt-3 text-lg text-text">{t("dash.metricsLocked.title")}</h3>
      <p className="mt-1.5 max-w-sm text-[0.84rem] leading-relaxed text-dim">{t("dash.metricsLocked.desc")}</p>
      <a href="mailto:suporte@mox.com" className={cn(buttonCls("lime", "sm"), "mt-4")}>
        {t("dash.metricsLocked.cta")}
      </a>
    </Card>
  );
}

export function ActivityRow({ item, label }: { item: ActivityItem; label: string }) {
  const icon = {
    criou: <Plus className="h-3.5 w-3.5" />,
    atualizou: <Cog className="h-3.5 w-3.5" />,
    conectou: <GitBranch className="h-3.5 w-3.5" />,
    encerrou: <Archive className="h-3.5 w-3.5" />,
    acessou: <Zap className="h-3.5 w-3.5" />,
  }[item.kind];
  return (
    <li className="flex items-start gap-3 py-2">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-3 text-lime-soft">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.83rem] leading-snug text-text"><span className="text-muted">{item.actor}</span> {item.target}</p>
        <p className="text-[0.72rem] text-dim">{label}</p>
      </div>
    </li>
  );
}
