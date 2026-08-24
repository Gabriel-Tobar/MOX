import type { LeadStage, MarketCategory, MaterialFamily, Plan, ToolKey } from "@/lib/types";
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

/** Por quantos dias um ativo recém-aprovado carrega o selo "Novo no mercado". */
export const NEW_ASSET_DAYS = 7;

/** Ativo aprovado há pouco tempo — é o que alimenta a prateleira "Novos no mercado". */
export function isNewAsset(o: { approval?: string; publishedAt?: string; createdAt: string }) {
  if (o.approval && o.approval !== "aprovado") return false;
  const since = new Date(o.publishedAt ?? o.createdAt).getTime();
  return Date.now() - since <= NEW_ASSET_DAYS * 24 * 60 * 60 * 1000;
}

/** Estágios que tiram o ativo de circulação — negócio já resolvido, some das prateleiras. */
export const CLOSED_STAGES = ["fechado", "perdido"];

/**
 * O que o Mercado mostra: só ativo aprovado pelo ADM e ainda em circulação.
 * É a regra única de vitrine — Mercado, Início e categorias todos passam por aqui,
 * pra não existir uma tela mostrando o que a outra esconde.
 */
export function isPublicAsset(o: { approval?: string; stage: string }) {
  return (o.approval ?? "aprovado") === "aprovado" && !CLOSED_STAGES.includes(o.stage);
}

/**
 * Nota de desempenho do ativo (0-100) a partir do que a rede fez com ele: quem viu,
 * quem favoritou e quem chamou pra conversar. Contato pesa mais que favorito, que pesa
 * mais que visualização — é a ordem real de intenção de compra.
 */
export function assetPerformance(o: {
  viewsCount?: number;
  favoritesCount?: number;
  contactsCount?: number;
}) {
  const views = o.viewsCount ?? 0;
  const favs = o.favoritesCount ?? 0;
  const contacts = o.contactsCount ?? 0;
  const raw = views * 1 + favs * 12 + contacts * 25;
  // Curva que satura: os primeiros sinais valem muito, depois o ganho desacelera —
  // evita que um ativo antigo com muita visita esmague um novo que está convertendo.
  return Math.min(100, Math.round(100 * (1 - Math.exp(-raw / 90))));
}

/** Taxa de interesse: de quem viu o ativo, quantos demonstraram intenção real. */
export function assetInterestRate(o: {
  viewsCount?: number;
  favoritesCount?: number;
  contactsCount?: number;
}) {
  const views = o.viewsCount ?? 0;
  if (views === 0) return 0;
  return Math.min(100, Math.round((((o.favoritesCount ?? 0) + (o.contactsCount ?? 0)) / views) * 100));
}

/* Os estágios do pipeline comercial (Módulo 6 do blueprint) não moram mais aqui:
   viraram dado configurável (`pipelineStages` no store), cada um com rótulo, cor e peso próprios. */

/**
 * Categorias padrão do Mercado — é assim que a vitrine nasce organizada: em vez de
 * despejar todos os ativos de uma vez, a pessoa escolhe uma prateleira e entra nela.
 * Isso é só o seed inicial; o ADM pode editar rótulo/capa/famílias ou criar categorias
 * novas depois — o estado editável mora no store (`categories`), não aqui.
 */
export const defaultMarketCategories: MarketCategory[] = [
  {
    id: "geracao",
    label: "Geração de energia",
    description: "Painéis solares, pás e equipamentos de parques eólicos.",
    families: ["solar", "eolica"],
    accent: "#F5C542",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "equipamentos",
    label: "Equipamentos elétricos",
    description: "Transformadores e motores industriais de todo porte.",
    families: ["transformadores", "motores"],
    accent: "#F2B84B",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "armazenamento",
    label: "Armazenamento & baterias",
    description: "Baterias BESS, células de lítio e sistemas de energia.",
    families: ["baterias"],
    accent: "#66E0A3",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "metais",
    label: "Metais & terras raras",
    description: "Ímãs permanentes, terras raras e metais estratégicos.",
    families: ["terrasraras"],
    accent: "#F58AC0",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "infraestrutura",
    label: "Infraestrutura & cabos",
    description: "Cabeamento, condutores de cobre e alumínio.",
    families: ["cabos"],
    accent: "#E8A76B",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "plantas",
    label: "Plantas industriais",
    description: "Ativos de planta completa e desmobilização industrial.",
    families: ["planta"],
    accent: "#9AA495",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
];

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
