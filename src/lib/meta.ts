import type { LeadStage, MaterialFamily, Plan, ToolKey } from "@/lib/types";
import type { DictKey } from "@/lib/i18n/dictionaries";

/** Rótulo de cada plano comercial. */
export const planMeta: Record<Plan, { labelKey: DictKey }> = {
  standard: { labelKey: "plan.standard" },
  inteligencia: { labelKey: "plan.inteligencia" },
  max: { labelKey: "plan.max" },
};

/** Ferramentas liberadas por padrão em cada plano — override manual do ADM tem prioridade. */
export const PLAN_TOOLS: Record<Plan, ToolKey[]> = {
  standard: [],
  inteligencia: ["crm", "ai", "metrics"],
  max: ["crm", "ai", "metrics"],
};

/** Cor (classe utilitária) por estágio do lead — usado em badges e barras. */
export const stageStyle: Record<
  LeadStage,
  { dot: string; text: string; bg: string; ring: string }
> = {
  novo: { dot: "bg-dim", text: "text-muted", bg: "bg-surface-3", ring: "ring-line-2" },
  caracterizacao: { dot: "bg-sky-400", text: "text-sky-300", bg: "bg-sky-500/10", ring: "ring-sky-500/30" },
  qualificado: { dot: "bg-lime", text: "text-lime-soft", bg: "bg-lime/10", ring: "ring-lime/30" },
  conectado: { dot: "bg-violet-400", text: "text-violet-300", bg: "bg-violet-500/10", ring: "ring-violet-500/30" },
  negociacao: { dot: "bg-amber-400", text: "text-amber-300", bg: "bg-amber-500/10", ring: "ring-amber-500/30" },
  fechado: { dot: "bg-emerald-400", text: "text-emerald-300", bg: "bg-emerald-500/10", ring: "ring-emerald-500/30" },
  perdido: { dot: "bg-rose-400", text: "text-rose-300", bg: "bg-rose-500/10", ring: "ring-rose-500/30" },
};

export const stageOrder: LeadStage[] = [
  "novo",
  "caracterizacao",
  "qualificado",
  "conectado",
  "negociacao",
  "fechado",
];

/** Metadados de cada família de material. `icon` é o nome do ícone lucide. */
export const familyMeta: Record<
  MaterialFamily,
  { key: string; icon: string; accent: string }
> = {
  solar: { key: "fam.solar", icon: "Sun", accent: "#F5C542" },
  eolica: { key: "fam.eolica", icon: "Wind", accent: "#7FD1E8" },
  transformadores: { key: "fam.transformadores", icon: "Zap", accent: "#F2B84B" },
  motores: { key: "fam.motores", icon: "Cog", accent: "#B79CF0" },
  baterias: { key: "fam.baterias", icon: "BatteryCharging", accent: "#66E0A3" },
  terrasraras: { key: "fam.terrasraras", icon: "Gem", accent: "#F58AC0" },
  planta: { key: "fam.planta", icon: "Factory", accent: "#9AA495" },
  cabos: { key: "fam.cabos", icon: "Cable", accent: "#E8A76B" },
};

/**
 * Capa ilustrada por família (arte própria da MOX, em `public/covers`) — é o que aparece
 * quando o ativo não tem foto. Ninguém fica olhando pra um retângulo vazio no Mercado.
 */
export function familyCover(family: MaterialFamily) {
  return `/covers/${family}.svg`;
}

/** A partir de quantos favoritos um ativo passa a ser destacado como "Ativo bom". */
export const GOOD_ASSET_FAVORITES = 3;

/** Ativo que o mercado já validou: gente suficiente favoritou pra ele virar recomendação. */
export function isGoodAsset(favoritesCount?: number) {
  return (favoritesCount ?? 0) >= GOOD_ASSET_FAVORITES;
}

/* Os estágios do pipeline comercial (Módulo 6 do blueprint) não moram mais aqui:
   viraram dado configurável (`pipelineStages` no store), cada um com rótulo, cor e peso próprios. */

export const familyList: MaterialFamily[] = [
  "solar",
  "eolica",
  "transformadores",
  "motores",
  "baterias",
  "terrasraras",
  "planta",
  "cabos",
];
