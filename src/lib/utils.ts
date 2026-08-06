import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Lang } from "@/lib/types";

const bcp47: Record<Lang, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };

/** BCP-47 locale tag para o idioma ativo — use com toLocaleDateString/Intl diretamente. */
export function localeOf(lang: Lang) {
  return bcp47[lang];
}

/** Junta classes Tailwind resolvendo conflitos. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Gera um ID curto legível para projetos/ativos, ex: MOX-7K3Q. */
export function shortId(prefix = "MOX") {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${out}`;
}

/** Formata data/hora conforme o idioma ativo. */
export function formatDateTime(iso: string, locale: Lang = "pt") {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(bcp47[locale], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/** "há 3 h", "há 2 d" — tempo relativo curto. */
export function timeAgo(iso: string, locale: Lang = "pt") {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (locale === "pt") {
    if (min < 1) return "agora";
    if (min < 60) return `há ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.round(h / 24);
    if (d < 30) return `há ${d} d`;
    const mo = Math.round(d / 30);
    return `há ${mo} mes${mo > 1 ? "es" : ""}`;
  }
  if (locale === "es") {
    if (min < 1) return "ahora";
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    const d = Math.round(h / 24);
    if (d < 30) return `hace ${d} d`;
    const mo = Math.round(d / 30);
    return `hace ${mo} mes${mo > 1 ? "es" : ""}`;
  }
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.round(d / 30);
  return `${mo}mo ago`;
}

/** Formata valores em BRL/USD de forma compacta. */
export function money(value: number, locale: Lang = "pt") {
  const currency = locale === "pt" ? "BRL" : "USD";
  return new Intl.NumberFormat(bcp47[locale], {
    style: "currency",
    currency,
    notation: value >= 100000 ? "compact" : "standard",
    maximumFractionDigits: value >= 100000 ? 1 : 0,
  }).format(value);
}

/** Número compacto: 1.2k, 3.4M. */
export function compact(value: number, locale: Lang = "pt") {
  return new Intl.NumberFormat(bcp47[locale], {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/** Classifica uma nota 0-5 em tom visual: ruim (vermelho) → mediano (âmbar) → bom (lime). */
export function ratingTone(rating: number): "bad" | "mid" | "good" {
  if (rating < 3) return "bad";
  if (rating < 4) return "mid";
  return "good";
}

export const ratingToneCls: Record<ReturnType<typeof ratingTone>, { text: string; bg: string; ring: string; star: string }> = {
  bad: { text: "text-rose-300", bg: "bg-rose-500/10", ring: "ring-rose-500/30", star: "fill-rose-300" },
  mid: { text: "text-amber-300", bg: "bg-amber-500/10", ring: "ring-amber-500/30", star: "fill-amber-300" },
  good: { text: "text-lime-soft", bg: "bg-lime/10", ring: "ring-lime/30", star: "fill-lime-soft" },
};

/** Iniciais para avatar. */
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
