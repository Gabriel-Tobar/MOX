import type { LeadStage, MaterialFamily, PipelineStatus, Plan, ToolKey } from "@/lib/types";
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

/* ---- Pipeline comercial (Módulo 6 do blueprint) ---- */
export const pipelineOrder: PipelineStatus[] = [
  "nao_contatada",
  "contato",
  "interessada",
  "solicitou",
  "proposta",
  "negociacao",
  "fechado",
  "perdido",
];

/** Estilo + probabilidade ponderada por status (para previsão do CRM). */
export const pipelineStyle: Record<
  PipelineStatus,
  { dot: string; text: string; bg: string; ring: string; prob: number }
> = {
  nao_contatada: { dot: "bg-dim", text: "text-muted", bg: "bg-surface-3", ring: "ring-line-2", prob: 0.05 },
  contato: { dot: "bg-sky-400", text: "text-sky-300", bg: "bg-sky-500/10", ring: "ring-sky-500/30", prob: 0.15 },
  interessada: { dot: "bg-cyan-400", text: "text-cyan-300", bg: "bg-cyan-500/10", ring: "ring-cyan-500/30", prob: 0.3 },
  solicitou: { dot: "bg-violet-400", text: "text-violet-300", bg: "bg-violet-500/10", ring: "ring-violet-500/30", prob: 0.45 },
  proposta: { dot: "bg-amber-400", text: "text-amber-300", bg: "bg-amber-500/10", ring: "ring-amber-500/30", prob: 0.65 },
  negociacao: { dot: "bg-lime", text: "text-lime-soft", bg: "bg-lime/10", ring: "ring-lime/30", prob: 0.8 },
  fechado: { dot: "bg-emerald-400", text: "text-emerald-300", bg: "bg-emerald-500/10", ring: "ring-emerald-500/30", prob: 1 },
  perdido: { dot: "bg-rose-400", text: "text-rose-300", bg: "bg-rose-500/10", ring: "ring-rose-500/30", prob: 0 },
};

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
