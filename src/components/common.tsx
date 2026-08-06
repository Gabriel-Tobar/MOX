"use client";

import { Clock, History, Star } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { stageStyle, pipelineStyle } from "@/lib/meta";
import { formatDateTime, timeAgo, ratingTone, ratingToneCls, cn } from "@/lib/utils";
import type { LeadStage, PipelineStatus } from "@/lib/types";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { Badge } from "@/components/ui";
import { InfoTip } from "@/components/info-tip";
import { Mark } from "@/components/brand";

/* Cabeçalho de página padrão */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="mt-1 hidden h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2 ring-1 ring-inset ring-line-2 sm:grid">
          <Mark className="h-4 w-4" />
        </span>
        <div>
          <h2 className="display text-[1.7rem] leading-tight text-text sm:text-[2rem]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1.5 max-w-[62ch] text-[0.92rem] text-muted">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2.5">{actions}</div>}
    </div>
  );
}

/** Avaliação com cor por faixa: <3 vermelho (mal avaliado), 3-4 âmbar (mediano), 4+ lime (bem avaliado). */
export function RatingBadge({ rating, count, size = "md" }: { rating: number; count?: number; size?: "sm" | "md" }) {
  const c = ratingToneCls[ratingTone(rating)];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-lg ring-1", c.text, c.bg, c.ring, size === "sm" ? "px-1.5 py-0.5 text-[0.72rem]" : "px-2 py-1 text-[0.8rem]")}>
      <Star className={cn(size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3", c.star)} />
      {rating.toFixed(1)}
      {typeof count === "number" && <span className="opacity-70">({count})</span>}
    </span>
  );
}

/* Badge de estágio do lead */
export function StageBadge({ stage }: { stage: LeadStage }) {
  const { t } = useI18n();
  const s = stageStyle[stage];
  return (
    <Badge className={cn(s.text, s.bg, s.ring)} dot={s.dot}>
      {t(`stage.${stage}` as DictKey)}
    </Badge>
  );
}

/* Badge de status do pipeline comercial */
export function PipelineBadge({ status }: { status: PipelineStatus }) {
  const { t } = useI18n();
  const s = pipelineStyle[status];
  return (
    <Badge className={cn(s.text, s.bg, s.ring)} dot={s.dot}>
      {t(`pipe.status.${status}` as DictKey)}
    </Badge>
  );
}

/* Linha de timestamps — criado + atualizado (o carimbo que aparece em tudo) */
export function Timestamps({
  createdAt,
  updatedAt,
  compact,
}: {
  createdAt: string;
  updatedAt?: string;
  compact?: boolean;
}) {
  const { t, lang } = useI18n();
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[0.72rem] text-dim">
        <History className="h-3 w-3" />
        {t("common.updated")} {timeAgo(updatedAt ?? createdAt, lang)}
      </span>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.72rem] text-dim">
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3 w-3" />
        {t("common.created")}: {formatDateTime(createdAt, lang)}
      </span>
      {updatedAt && (
        <span className="inline-flex items-center gap-1.5">
          <History className="h-3 w-3" />
          {t("common.updated")}: {formatDateTime(updatedAt, lang)}
          <span className="text-dim/70">({timeAgo(updatedAt, lang)})</span>
        </span>
      )}
    </div>
  );
}

/* KPI card com sparkline opcional */
export function KpiCard({
  label,
  value,
  delta,
  icon,
  info,
  accent = "lime",
  children,
}: {
  label: string;
  value: string;
  delta?: string;
  icon?: React.ReactNode;
  info?: string;
  accent?: "lime" | "sky" | "violet" | "amber";
  children?: React.ReactNode;
}) {
  const accentCls = {
    lime: "text-lime-soft bg-lime/10",
    sky: "text-sky-300 bg-sky-500/10",
    violet: "text-violet-300 bg-violet-500/10",
    amber: "text-amber-300 bg-amber-500/10",
  }[accent];

  return (
    <div className="card-surface spot p-5">
      <div className="flex items-start justify-between">
        <span className="inline-flex items-center gap-1.5 text-[0.8rem] text-muted">
          {label}
          {info && <InfoTip text={info} />}
        </span>
        {icon && (
          <span className={cn("grid h-8 w-8 place-items-center rounded-lg", accentCls)}>
            {icon}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="display text-[1.9rem] leading-none text-text">{value}</span>
        {delta && (
          <span className="text-[0.78rem] font-medium text-lime-soft">{delta}</span>
        )}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/* Estado vazio */
export function EmptyState({ label }: { label: string }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-line-2 px-6 py-14 text-center text-[0.85rem] leading-relaxed text-dim">
      <p className="max-w-[42ch]">{label}</p>
    </div>
  );
}
