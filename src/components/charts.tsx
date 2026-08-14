"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/* -------- Área / sparkline -------- */
export function AreaChart({
  data,
  className,
  height = 190,
}: {
  data: number[];
  className?: string;
  height?: number;
}) {
  const id = useId().replace(/:/g, "");
  const W = 520;
  const H = height;
  const pad = 6;
  const max = Math.max(...data) * 1.1;
  const min = Math.min(...data) * 0.9;
  const range = max - min || 1;
  const stepX = (W - pad * 2) / (data.length - 1);
  const pts = data.map((v, i) => ({
    x: pad + i * stepX,
    y: pad + (H - pad * 2) * (1 - (v - min) / range),
  }));

  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[i - 1];
    const cx = (prev.x + p.x) / 2;
    d += ` C${cx} ${prev.y} ${cx} ${p.y} ${p.x} ${p.y}`;
  }
  const area = `${d} L${pts[pts.length - 1].x} ${H} L${pts[0].x} ${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("w-full", className)} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`ga-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(var(--accent))" stopOpacity="0.45" />
          <stop offset="100%" stopColor="rgb(var(--accent))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#ga-${id})`} />
      <path d={d} fill="none" stroke="rgb(var(--accent))" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r="3.4" fill="rgb(var(--accent))" />
    </svg>
  );
}

/* -------- Sparkline compacto -------- */
export function Spark({ data, className }: { data: number[]; className?: string }) {
  const W = 100;
  const H = 28;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const stepX = W / (data.length - 1);
  const d = data
    .map((v, i) => `${i === 0 ? "M" : "L"}${i * stepX} ${H - (H - 4) * ((v - min) / range) - 2}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("w-full", className)} preserveAspectRatio="none">
      <path d={d} fill="none" stroke="rgb(var(--accent))" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

/* -------- Barras -------- */
export function Bars({
  data,
  className,
}: {
  data: { label: string; value: number }[];
  className?: string;
}) {
  const max = Math.max(...data.map((d) => d.value)) || 1;
  return (
    <div className={cn("flex items-stretch gap-1.5 sm:gap-2", className)} style={{ height: 150 }}>
      {data.map((d) => (
        // min-w-0: com muitas barras (ex.: 8 estágios de pipeline) a coluna precisa poder encolher,
        // senão o gráfico estoura a largura da tela no celular.
        <div key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
          <div className="flex w-full flex-1 items-end">
            <div
              className="w-full rounded-t-md bg-gradient-to-t from-lime/30 to-lime transition-all"
              style={{ height: `${(d.value / max) * 100}%` }}
              title={`${d.label}: ${d.value}`}
            />
          </div>
          <span className="truncate text-[0.66rem] text-dim">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/* -------- Donut -------- */
export function Donut({
  segments,
  size = 140,
  centerLabel,
  centerSub,
}: {
  segments: { value: number; color?: string }[];
  size?: number;
  centerLabel?: string;
  centerSub?: string;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const stroke = 16;
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  /** Espaço livre no miolo — o número fica dentro dele; a legenda vai embaixo do gráfico, pra nunca cruzar o anel. */
  const hole = size - stroke * 2 - 24;
  let offset = 0;
  const palette = ["rgb(var(--accent))", "#232A3D", "#7FD1E8", "#B79CF0", "#F5C542"];
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative grid place-items-center" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full -rotate-90">
          {segments.map((s, i) => {
            const len = (s.value / total) * c;
            const el = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color ?? palette[i % palette.length]}
                strokeWidth={stroke}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        {centerLabel && (
          <div className="absolute grid place-items-center text-center leading-none" style={{ width: hole }}>
            <span className="display text-[1.35rem] text-text">{centerLabel}</span>
          </div>
        )}
      </div>
      {centerSub && (
        <p className="max-w-[15ch] text-center text-[0.72rem] leading-snug text-dim">{centerSub}</p>
      )}
    </div>
  );
}

/* -------- Funil de qualificação -------- */
export function Funnel({
  steps,
}: {
  steps: { label: string; value: number }[];
}) {
  const max = Math.max(...steps.map((s) => s.value)) || 1;
  return (
    <div className="space-y-2.5">
      {steps.map((s, i) => (
        <div key={s.label} className="flex items-center gap-3">
          <span className="w-28 shrink-0 text-[0.8rem] text-muted">{s.label}</span>
          <div className="relative h-8 flex-1 overflow-hidden rounded-lg bg-surface-3">
            <div
              className="flex h-full items-center rounded-lg bg-gradient-to-r from-lime-soft/80 to-lime px-3 transition-all"
              style={{ width: `${Math.max(12, (s.value / max) * 100)}%`, opacity: 1 - i * 0.1 }}
            >
              <span className="text-[0.75rem] font-semibold text-lime-ink">{s.value}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
