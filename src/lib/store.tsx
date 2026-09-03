"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AdminEvent,
  AdminTask,
  AssetDetails,
  ChatMessage,
  ContactSettings,
  Conversation,
  ProfileReview,
  AssetDraft,
  AssetFolder,
  Characterization,
  ChangelogEntry,
  Closure,
  ComingSoonNote,
  Company,
  CompanyClient,
  Deal,
  InternalStaffMember,
  MarketCategory,
  Opportunity,
  PipelineStage,
  ProductKind,
  Project,
  ProjectFile,
  SupportMessage,
  SupportMessageAuthor,
  SupportTicket,
  SupportTicketStatus,
  SystemBanner,
  TeamMember,
  TimelineEvent,
  UserAlert,
} from "@/lib/types";
import {
  characterizations as seedCharacterizations,
  closures as seedClosures,
  companies as seedCompanies,
  deals as seedDeals,
  opportunities as seedOpps,
  projects as seedProjects,
} from "@/lib/data/seed";
import { tasks as seedTasks } from "@/lib/data/tasks";
import { teamMembers as seedTeamMembers, clients as seedClients } from "@/lib/data/team";
import { events as seedEvents } from "@/lib/data/events";
import { changelog as seedChangelog } from "@/lib/data/announcements";
import { banners as seedBanners } from "@/lib/data/banners";
import { defaultMarketCategories } from "@/lib/meta";
import {
  fetchCompanies,
  patchCompany,
  removeCompany,
  upsertCompany,
} from "@/lib/supabase/companies";

const STORE_KEY = "elementos.store.v2";

/* ---------- helpers ---------- */
function now() {
  return new Date().toISOString();
}
function uid() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}
function nextOppId(list: Opportunity[]) {
  const max = list.reduce((m, o) => {
    const n = parseInt(o.id.replace(/\D/g, ""), 10);
    return isNaN(n) ? m : Math.max(m, n);
  }, 4800);
  return `OPP-${max + 1}`;
}
function nextProjectId(list: Project[]) {
  const seq = list.reduce((m, p) => Math.max(m, p.seq), 0) + 1;
  const year = new Date().getFullYear();
  return { id: `MOX-${year}-${String(seq).padStart(4, "0")}`, seq };
}
/**
 * A tabela `companies` tem id `uuid`, e as empresas de demonstração usam ids curtos
 * ("c1"…"c8") que o banco recusaria. Só o que tem forma de UUID — ou seja, o que foi
 * criado dentro do app — é sincronizado.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isPersistedCompanyId(id: string) {
  return UUID_RE.test(id);
}

function nextCharacterizationId(list: Characterization[]) {
  const max = list.reduce((m, c) => {
    const n = parseInt(c.id.replace(/\D/g, ""), 10);
    return isNaN(n) ? m : Math.max(m, n);
  }, 0);
  return `CH-${String(max + 1).padStart(4, "0")}`;
}

/** Seed inicial da equipe interna — só pra não abrir a aba vazia na primeira vez. */
const seedInternalStaff: InternalStaffMember[] = [
  {
    id: "staff-1",
    name: "Gabriel Tobar",
    email: "contato@mox.com",
    cargo: "Fundador & Desenvolvedor",
    permissions: { pages: ["/inicio", "/mercado", "/oportunidade", "/empresas", "/tarefas", "/suporte"] },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

/** Seed dos estágios do Pipeline — a partir daqui é 100% editável por quem usa (renomear, recolorir, criar, excluir, reordenar). */
const seedPipelineStages: PipelineStage[] = [
  { id: "nao_contatada", label: "Não contatada", color: "#8B93A7", kind: "aberto", prob: 0.05, order: 0 },
  { id: "contato", label: "Contato realizado", color: "#38BDF8", kind: "aberto", prob: 0.15, order: 1 },
  { id: "interessada", label: "Interessada", color: "#22D3EE", kind: "aberto", prob: 0.3, order: 2 },
  { id: "solicitou", label: "Solicitou informações", color: "#A78BFA", kind: "aberto", prob: 0.45, order: 3 },
  { id: "proposta", label: "Proposta enviada", color: "#FBBF24", kind: "aberto", prob: 0.65, order: 4 },
  { id: "negociacao", label: "Negociação", color: "#84CC16", kind: "aberto", prob: 0.8, order: 5 },
  { id: "fechado", label: "Fechado", color: "#34D399", kind: "ganho", prob: 1, order: 6 },
  { id: "perdido", label: "Perdido", color: "#FB7185", kind: "perdido", prob: 0, order: 7 },
];

/**
 * Normaliza o que veio do localStorage pro formato atual:
 * - com `favoritedBy`, o contador é o tamanho da lista (mais o ponto de partida do seed):
 *   é o formato novo, em que favorito é por conta;
 * - sem ela, o estado é de antes dessa mudança, quando o contador subia a cada clique e
 *   podia estar inflado. Ele é preservado como está — mexer chutaria um número que não
 *   dá pra reconstruir — e passa a valer como ponto de partida dali pra frente;
 * - `viewedBy` ausente = visualizações contadas por abertura de página, não por pessoa.
 *   O número antigo fica, e as visitas novas passam a contar uma por conta;
 * - `approval` ausente = ativo de antes da esteira de aprovação existir, então já entra como
 *   aprovado — senão o Mercado sumiria inteiro pra quem já usava o sistema.
 */
function normalizeOpportunities(list: Opportunity[]): Opportunity[] {
  return list.map((o) => {
    const seeded = seedOpps.find((s) => s.id === o.id)?.favoritesCount ?? 0;
    return {
      ...o,
      favoritesCount: o.favoritedBy
        ? o.favoritedBy.length + seeded
        : (o.favoritesCount ?? seeded),
      approval: o.approval ?? "aprovado",
      publishedAt: o.publishedAt ?? o.createdAt,
    };
  });
}

interface StoreCtx {
  opportunities: Opportunity[];
  projects: Project[];
  deals: Deal[];
  companies: Company[];
  /** Estágios do Pipeline/CRM — lista configurável (ver `addPipelineStage`/`updatePipelineStage`/`deletePipelineStage`/`reorderPipelineStage`). */
  pipelineStages: PipelineStage[];

  addOpportunityWithProject: (input: NewOpportunityInput) => {
    opportunity: Opportunity;
    project: Project;
  };
  updateOpportunity: (id: string, patch: Partial<Opportunity>) => void;
  deleteOpportunity: (id: string) => string;

  /** Ativos esperando o aval do ADM — a fila de moderação. */
  pendingOpportunities: Opportunity[];
  /**
   * ADM libera o ativo: ele entra no Mercado na hora, marcado como novo
   * (`publishedAt` = agora), e é a partir daí que o desempenho dele começa a contar.
   */
  approveOpportunity: (id: string, reviewer: string) => void;
  /** ADM recusa o ativo, com um motivo que o dono lê em Projetos. */
  rejectOpportunity: (id: string, reviewer: string, note: string) => void;
  /**
   * Contabiliza que uma conta abriu o ativo. Repetir a visita não soma de novo: o
   * número é de pessoas alcançadas, não de recarregamentos.
   */
  registerOpportunityView: (id: string, userId: string) => void;

  addProject: (input: Partial<Project> & { name: string; family: Project["family"] }) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  reorderProjects: (ordered: Project[]) => void;
  deleteProject: (id: string) => string;
  addProjectFile: (projectId: string, file: { name: string; kind: ProjectFile["kind"]; addedBy: string }) => void;
  removeProjectFile: (projectId: string, fileId: string) => void;

  addDeal: (input: NewDealInput) => Deal;
  updateDeal: (id: string, patch: Partial<Deal>) => void;
  moveDeal: (id: string, stage: string, updatedBy?: string) => void;
  deleteDeal: (id: string) => string;
  addPipelineStage: (input: Omit<PipelineStage, "id" | "order">) => PipelineStage;
  updatePipelineStage: (id: string, patch: Partial<Omit<PipelineStage, "id">>) => void;
  /** Bloqueia (retorna `false`) se algum negócio ainda estiver nesse estágio — evita perder o histórico do card silenciosamente. */
  deletePipelineStage: (id: string) => boolean;
  /** Move um estágio uma posição pra frente (`dir: 1`) ou pra trás (`dir: -1`) na ordem das colunas. */
  reorderPipelineStage: (id: string, dir: 1 | -1) => void;
  /** Favoritar ou entrar em contato com um ativo qualifica o comprador direto no Pipeline do vendedor — cria o Deal se não existir, ou só marca a tag se já existir. */
  registerOpportunityInterest: (input: {
    opportunity: Opportunity;
    companyId: string;
    companyName: string;
    kind: "favorito" | "contato";
  }) => void;

  addCompany: (input: NewCompanyInput) => Company;
  updateCompany: (id: string, patch: Partial<Company>) => void;
  toggleCompanyAccess: (id: string) => void;
  /** Remove a empresa e, em cascata, todos os negócios (CRM) ligados a ela. Retorna quantos negócios foram removidos junto. */
  deleteCompany: (id: string) => number;

  closures: Closure[];
  addClosure: (input: Omit<Closure, "id" | "createdAt">) => Closure;
  updateClosure: (id: string, patch: Partial<Closure>) => void;
  reorderClosures: (ordered: Closure[]) => void;
  deleteClosure: (id: string) => string;

  tasks: AdminTask[];
  addTask: (input: Omit<AdminTask, "id" | "createdAt" | "updatedAt">) => AdminTask;
  updateTask: (id: string, patch: Partial<AdminTask>) => void;
  deleteTask: (id: string) => string;

  characterizations: Characterization[];
  addCharacterization: (input: Omit<Characterization, "id" | "createdAt" | "updatedAt">) => Characterization;
  updateCharacterization: (id: string, patch: Partial<Characterization>) => void;
  deleteCharacterization: (id: string) => string;

  teamMembers: TeamMember[];
  addTeamMember: (input: Omit<TeamMember, "id" | "createdAt">) => TeamMember;
  updateTeamMember: (id: string, patch: Partial<TeamMember>) => void;
  deleteTeamMember: (id: string) => string;

  /** Equipe interna da MOX — cadastro organizacional, não empresas clientes. */
  internalStaff: InternalStaffMember[];
  addInternalStaff: (input: Omit<InternalStaffMember, "id" | "createdAt" | "updatedAt">) => InternalStaffMember;
  updateInternalStaff: (id: string, patch: Partial<InternalStaffMember>) => void;
  deleteInternalStaff: (id: string) => string;

  clients: CompanyClient[];
  addClient: (input: Omit<CompanyClient, "id" | "createdAt">) => CompanyClient;
  updateClient: (id: string, patch: Partial<CompanyClient>) => void;
  deleteClient: (id: string) => string;

  events: AdminEvent[];
  addEvent: (input: Omit<AdminEvent, "id" | "createdAt" | "updatedAt">) => AdminEvent;
  updateEvent: (id: string, patch: Partial<AdminEvent>) => void;
  deleteEvent: (id: string) => string;

  alerts: UserAlert[];
  addAlert: (input: Omit<UserAlert, "id" | "createdAt" | "read">) => UserAlert;
  markAlertRead: (id: string) => void;
  deleteAlert: (id: string) => void;

  changelog: ChangelogEntry[];
  addChangelogEntry: (input: Omit<ChangelogEntry, "id" | "at">) => ChangelogEntry;
  deleteChangelogEntry: (id: string) => string;

  /**
   * Favoritos de UMA conta. Quem lê passa o próprio id; favoritar não mexe na lista de
   * ninguém, só no contador público do ativo.
   */
  favoriteIdsOf: (userId: string) => string[];
  toggleFavorite: (opportunityId: string, userId: string) => void;
  isFavorite: (opportunityId: string, userId: string) => boolean;

  banners: SystemBanner[];
  addBanner: (input: Omit<SystemBanner, "id" | "createdAt" | "updatedAt">) => SystemBanner;
  updateBanner: (id: string, patch: Partial<SystemBanner>) => void;
  deleteBanner: (id: string) => string;

  /** Categorias do Mercado — nascem dos defaults do sistema, mas o ADM edita/cria/apaga. */
  categories: MarketCategory[];
  addCategory: (input: Omit<MarketCategory, "id" | "createdAt" | "updatedAt">) => MarketCategory;
  updateCategory: (id: string, patch: Partial<MarketCategory>) => void;
  deleteCategory: (id: string) => string;

  /** Move um ativo já existente pra outro projeto — ajusta os totais dos dois projetos envolvidos. */
  moveOpportunityToProject: (opportunityId: string, newProjectId: string) => void;

  /** Rascunhos de Nova Oportunidade — salvos sozinhos enquanto a pessoa preenche o formulário. */
  drafts: AssetDraft[];
  saveDraft: (input: Omit<AssetDraft, "id" | "updatedAt"> & { id?: string }) => AssetDraft;
  deleteDraft: (id: string) => string;

  /** Pastas de organização de ativos em Projetos — cada conta enxerga só as suas. */
  folders: AssetFolder[];
  addFolder: (input: { ownerId: string; name: string; color: string }) => AssetFolder;
  updateFolder: (id: string, patch: Partial<Pick<AssetFolder, "name" | "color">>) => void;
  /** Apaga a pasta e solta de volta na raiz os ativos que estavam nela. */
  deleteFolder: (id: string) => void;
  /** Move um ativo pra uma pasta (ou pra raiz, com `folderId` nulo). */
  moveAssetToFolder: (opportunityId: string, folderId: string | null) => void;
  /** Substitui as etiquetas de um ativo. */
  setAssetTags: (opportunityId: string, tags: string[]) => void;

  /** Suporte MOX — thread por usuário; código pronto pra uma IA assumir as respostas no futuro (`from: "ai"`). */
  supportTickets: SupportTicket[];
  addSupportTicket: (input: { userEmail: string; userName: string; userRole: SupportTicket["userRole"]; subject: string; message: string }) => SupportTicket;
  replySupportTicket: (ticketId: string, body: string, authorName: string, from: SupportMessageAuthor) => void;
  updateSupportTicketStatus: (ticketId: string, status: SupportTicketStatus) => void;
  /** Apaga a thread inteira (ex.: ticket aberto sem querer) — vai pra Lixeira, pode desfazer. */
  deleteSupportTicket: (ticketId: string) => string;

  /* ---------- Avaliações públicas de perfil/empresa ---------- */
  /** Todas as avaliações escritas na rede — filtre por alvo com `reviewsFor`. */
  reviews: ProfileReview[];
  /** Avaliações visíveis de um alvo (as escondidas pelo ADM saem, salvo se `includeHidden`). */
  reviewsFor: (targetKind: ProfileReview["targetKind"], targetId: string, includeHidden?: boolean) => ProfileReview[];
  /** Média, total e distribuição por estrela de um alvo — só sobre o que está visível. */
  reviewSummary: (targetKind: ProfileReview["targetKind"], targetId: string) => { avg: number; count: number; breakdown: Record<number, number> };
  addReview: (input: Omit<ProfileReview, "id" | "createdAt" | "updatedAt">) => ProfileReview;
  updateReview: (id: string, patch: Partial<Pick<ProfileReview, "stars" | "blocks">>) => void;
  deleteReview: (id: string) => string;
  /** Resposta pública do avaliado — direito de réplica. Corpo vazio remove a resposta. */
  replyToReview: (id: string, body: string, authorName: string) => void;
  /** Marca/desmarca a avaliação como útil para uma conta. */
  toggleReviewHelpful: (id: string, userId: string) => void;
  /** ADM esconde/reexibe uma avaliação abusiva sem apagá-la do histórico. */
  setReviewHidden: (id: string, hidden: boolean) => void;

  /* ---------- Chat interno (comprador ↔ vendedor) ---------- */
  conversations: Conversation[];
  chatMessages: ChatMessage[];
  /** Conversas de uma conta, mais recentes primeiro. O ADM lê `conversations` inteiro. */
  conversationsFor: (userId: string) => Conversation[];
  /**
   * Abre a conversa com alguém: devolve a que já existe entre os dois ou cria uma nova.
   * O contexto (ativo/empresa) é gravado só na criação — a conversa é do par, não do ativo.
   */
  openConversation: (input: {
    me: { id: string; name: string };
    other: { id: string; name: string };
    opportunityId?: string;
    opportunityTitle?: string;
    companyId?: string;
    companyName?: string;
  }) => Conversation;
  messagesOf: (conversationId: string) => ChatMessage[];
  sendChatMessage: (input: {
    conversationId: string;
    senderId: string;
    senderName: string;
    body: string;
    attachment?: ChatMessage["attachment"];
  }) => ChatMessage;
  /** Marca como lidas as mensagens que a conta recebeu na conversa. */
  markConversationRead: (conversationId: string, userId: string) => void;
  /** Quantas mensagens a conta ainda não leu (numa conversa, ou no sistema todo). */
  unreadCountFor: (userId: string, conversationId?: string) => number;
  deleteConversation: (id: string) => void;

  /* ---------- Apelidos e etiquetas de contato (privados de quem anota) ---------- */
  contactSettings: ContactSettings[];
  contactSettingsFor: (ownerId: string, contactId: string) => ContactSettings | undefined;
  /** Nome que uma conta vê pra um contato: o apelido que ela deu, ou o nome real. */
  contactDisplayName: (ownerId: string, contactId: string, fallback: string) => string;
  setContactSettings: (
    ownerId: string,
    contactId: string,
    patch: Partial<Omit<ContactSettings, "ownerId" | "contactId" | "updatedAt">>,
  ) => void;
  /** Todas as etiquetas já criadas por uma conta — alimenta filtro e sugestões. */
  contactTagsOf: (ownerId: string) => string[];

  /** Restaura um item excluído de volta pra onde estava. Devolve `false` se o id já saiu do buffer (limite de 30). */
  restoreTrashItem: (trashId: string) => boolean;

  /** Texto do card "Em breve" do Início — editável pelo ADM. */
  comingSoon: ComingSoonNote;
  updateComingSoon: (patch: { title: string; description: string }) => void;
}

type TrashKind =
  | "opportunity"
  | "project"
  | "deal"
  | "closure"
  | "task"
  | "characterization"
  | "teamMember"
  | "internalStaff"
  | "client"
  | "event"
  | "changelog"
  | "banner"
  | "category"
  | "draft"
  | "supportTicket"
  | "review";

interface TrashEntry {
  id: string;
  kind: TrashKind;
  item: unknown;
  deletedAt: string;
}

export interface NewCompanyInput {
  name: string;
  type: Company["type"];
  country: string;
  contactName?: string;
  contactEmail?: string;
}

export interface NewOpportunityInput {
  title: string;
  /** Ativo (equipamento), resíduo ou minério — decide o bloco de `details` preenchido. */
  kind: ProductKind;
  /** Campos específicos do tipo escolhido. */
  details?: AssetDetails;
  family: Project["family"];
  company: string;
  contact: string;
  contactPhone?: string;
  volumeTon: number;
  location: string;
  country: string;
  deadline?: string;
  estValue: number;
  description: string;
  notes?: string;
  mediaCount?: number;
  imageUrl?: string;
  videoUrl?: string;
  ownerId: string;
  ownerName: string;
  qualityScore: number;
  linkProjectId?: string; // vincular a projeto existente em vez de criar
}

export interface NewDealInput {
  companyId: string;
  companyName: string;
  value: number;
  owner: string;
  nextAction: string;
  stage: string;
  opportunityId?: string;
  opportunityTitle?: string;
  projectId?: string;
  tags?: string[];
}

const Ctx = createContext<StoreCtx | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [opportunities, setOpportunities] = useState<Opportunity[]>(seedOpps);
  const [projects, setProjects] = useState<Project[]>(seedProjects);
  const [deals, setDeals] = useState<Deal[]>(seedDeals);
  const [pipelineStages, setPipelineStages] = useState<PipelineStage[]>(seedPipelineStages);
  const [companies, setCompanies] = useState<Company[]>(seedCompanies);
  const [closures, setClosures] = useState<Closure[]>(seedClosures);
  const [tasks, setTasks] = useState<AdminTask[]>(seedTasks);
  const [characterizations, setCharacterizations] = useState<Characterization[]>(seedCharacterizations);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(seedTeamMembers);
  const [internalStaff, setInternalStaff] = useState<InternalStaffMember[]>(seedInternalStaff);
  const [clients, setClients] = useState<CompanyClient[]>(seedClients);
  const [events, setEvents] = useState<AdminEvent[]>(seedEvents);
  const [alerts, setAlerts] = useState<UserAlert[]>([]);
  const [changelog, setChangelog] = useState<ChangelogEntry[]>(seedChangelog);
  /** Favoritos por conta: { userId: [oppId, ...] }. Antes era uma lista só, do navegador — o que fazia o favorito de um valer pra todos. */
  const [favoritesByUser, setFavoritesByUser] = useState<Record<string, string[]>>({});
  const [banners, setBanners] = useState<SystemBanner[]>(seedBanners);
  const [categories, setCategories] = useState<MarketCategory[]>(defaultMarketCategories);
  const [drafts, setDrafts] = useState<AssetDraft[]>([]);
  const [folders, setFolders] = useState<AssetFolder[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [reviews, setReviews] = useState<ProfileReview[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [contactSettings, setContactSettings] = useState<ContactSettings[]>([]);
  /**
   * Buffer de itens excluídos pra permitir "Desfazer" — só em memória, não persiste entre sessões.
   * É `ref` (e não `state`) de propósito: o botão "Desfazer" do toast nasce no mesmo tick da
   * exclusão, então uma cópia em `state` ainda estaria vazia na hora do clique — o restore lia
   * uma lista velha e o item nunca voltava. Com `ref`, gravação e leitura enxergam sempre o
   * buffer atual, e nada aqui precisa disparar re-render.
   */
  const trashRef = useRef<TrashEntry[]>([]);
  const [comingSoon, setComingSoon] = useState<ComingSoonNote>({
    title: "MIE",
    description: "A inteligência artificial do MOX está a caminho: respostas automáticas, sugestões de negociação e leitura de mercado em tempo real.",
    updatedAt: new Date(0).toISOString(),
  });
  const [hydrated, setHydrated] = useState(false);

  // Carrega do localStorage (só no cliente).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.opportunities) setOpportunities(normalizeOpportunities(s.opportunities));
        if (s.projects) setProjects(s.projects);
        if (s.deals) setDeals(s.deals);
        if (s.pipelineStages) setPipelineStages(s.pipelineStages);
        if (s.companies) setCompanies(s.companies);
        if (s.closures) setClosures(s.closures);
        if (s.tasks) setTasks(s.tasks);
        if (s.characterizations) setCharacterizations(s.characterizations);
        if (s.teamMembers) setTeamMembers(s.teamMembers);
        if (s.internalStaff) setInternalStaff(s.internalStaff);
        if (s.clients) setClients(s.clients);
        if (s.events) setEvents(s.events);
        if (s.alerts) setAlerts(s.alerts);
        if (s.changelog) setChangelog(s.changelog);
        if (s.favoritesByUser) setFavoritesByUser(s.favoritesByUser);
        if (s.banners) setBanners(s.banners);
        if (s.categories) setCategories(s.categories);
        if (s.drafts) setDrafts(s.drafts);
        if (s.folders) setFolders(s.folders);
        if (s.supportTickets) setSupportTickets(s.supportTickets);
        if (s.reviews) setReviews(s.reviews);
        if (s.conversations) setConversations(s.conversations);
        if (s.chatMessages) setChatMessages(s.chatMessages);
        if (s.contactSettings) setContactSettings(s.contactSettings);
        if (s.comingSoon) setComingSoon(s.comingSoon);
      }
    } catch {
      /* ignora estado corrompido → mantém seed */
    }
    setHydrated(true);
  }, []);

  /**
   * Traz as empresas do banco depois de hidratar o estado local.
   *
   * É o que faz uma empresa cadastrada numa máquina existir em todas as outras: sem
   * isso, ela só vivia no localStorage de quem a criou. As do banco vencem as locais de
   * mesmo id (o banco é a fonte da verdade); as de demonstração, que não têm id UUID e
   * portanto nunca são gravadas, seguem intactas ao lado.
   */
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    fetchCompanies().then((remote) => {
      if (cancelled || !remote) return;
      setCompanies((local) => {
        const byId = new Map(remote.map((c) => [c.id, c]));
        const keptLocal = local.filter((c) => !byId.has(c.id) && !isPersistedCompanyId(c.id));
        return [...remote, ...keptLocal];
      });
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  // Sincroniza entre abas do mesmo navegador (ex.: ADM aprova numa aba, vendedor vê na outra).
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORE_KEY || !e.newValue) return;
      try {
        const s = JSON.parse(e.newValue);
        if (s.opportunities) setOpportunities(normalizeOpportunities(s.opportunities));
        if (s.projects) setProjects(s.projects);
        if (s.deals) setDeals(s.deals);
        if (s.pipelineStages) setPipelineStages(s.pipelineStages);
        if (s.companies) setCompanies(s.companies);
        if (s.closures) setClosures(s.closures);
        if (s.tasks) setTasks(s.tasks);
        if (s.characterizations) setCharacterizations(s.characterizations);
        if (s.teamMembers) setTeamMembers(s.teamMembers);
        if (s.internalStaff) setInternalStaff(s.internalStaff);
        if (s.clients) setClients(s.clients);
        if (s.events) setEvents(s.events);
        if (s.alerts) setAlerts(s.alerts);
        if (s.changelog) setChangelog(s.changelog);
        if (s.favoritesByUser) setFavoritesByUser(s.favoritesByUser);
        if (s.banners) setBanners(s.banners);
        if (s.categories) setCategories(s.categories);
        if (s.drafts) setDrafts(s.drafts);
        if (s.folders) setFolders(s.folders);
        if (s.supportTickets) setSupportTickets(s.supportTickets);
        if (s.reviews) setReviews(s.reviews);
        if (s.conversations) setConversations(s.conversations);
        if (s.chatMessages) setChatMessages(s.chatMessages);
        if (s.contactSettings) setContactSettings(s.contactSettings);
        if (s.comingSoon) setComingSoon(s.comingSoon);
      } catch {
        /* ignora */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Persiste a cada mudança (após hidratar, para não sobrescrever com seed).
  //
  // Com debounce: serializar o store inteiro é caro — são 26 coleções, e mensagens de chat
  // podem carregar anexos em base64 de vários MB. Gravar de forma síncrona a cada tecla
  // digitada ou mensagem enviada travava a interface. Agora as mudanças em rajada viram
  // uma gravação só, e o estado em memória (que é o que a tela lê) continua instantâneo.
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(
          STORE_KEY,
          JSON.stringify({ opportunities, projects, deals, pipelineStages, companies, closures, tasks, characterizations, teamMembers, internalStaff, clients, events, alerts, changelog, favoritesByUser, banners, categories, drafts, folders, supportTickets, reviews, conversations, chatMessages, contactSettings, comingSoon }),
        );
      } catch {
        /* localStorage cheio (ex.: muitas imagens de banner em base64) — ignora, estado em memória segue válido */
      }
    }, 400);
    return () => clearTimeout(id);
  }, [hydrated, opportunities, projects, deals, pipelineStages, companies, closures, tasks, characterizations, teamMembers, internalStaff, clients, events, alerts, changelog, favoritesByUser, banners, categories, drafts, folders, supportTickets, reviews, conversations, chatMessages, contactSettings, comingSoon]);

  const value = useMemo<StoreCtx>(() => {
    const mkTimeline = (label: string): TimelineEvent[] => [
      { id: uid(), at: now(), kind: "criou", label },
    ];

    /** Guarda o item excluído no buffer de undo e devolve o id do registro (pra ligar no botão "Desfazer" do toast). */
    function pushTrash(kind: TrashKind, item: unknown): string {
      const trashId = uid();
      trashRef.current = [{ id: trashId, kind, item, deletedAt: now() }, ...trashRef.current].slice(0, 30);
      return trashId;
    }

    return {
      opportunities,
      projects,
      deals,
      pipelineStages,
      companies,

      addOpportunityWithProject(input) {
        const ts = now();
        const oppId = nextOppId(opportunities);

        const linkedProject = input.linkProjectId ? projects.find((p) => p.id === input.linkProjectId) : undefined;

        let project: Project;
        if (linkedProject) {
          project = linkedProject;
        } else {
          const { id, seq } = nextProjectId(projects);
          project = {
            id,
            seq,
            name: input.title,
            family: input.family,
            description: input.description || input.notes || "",
            status: "ativo",
            company: input.company,
            contact: input.contact,
            deadline: input.deadline,
            opportunityIds: [oppId],
            totalVolumeTon: input.volumeTon,
            estValue: input.estValue,
            progress: Math.max(8, Math.round(input.qualityScore / 3)),
            team: [input.ownerName],
            filesCount: input.mediaCount ?? 0,
            photosCount: 0,
            timeline: mkTimeline("Projeto criado a partir de nova oportunidade"),
            createdAt: ts,
            updatedAt: ts,
          };
        }

        const opportunity: Opportunity = {
          id: oppId,
          title: input.title,
          kind: input.kind,
          details: input.details,
          family: input.family,
          volumeTon: input.volumeTon,
          location: input.location,
          country: input.country,
          stage: input.qualityScore >= 60 ? "caracterizacao" : "novo",
          qualityScore: input.qualityScore,
          estValue: input.estValue,
          ownerId: input.ownerId,
          ownerName: input.ownerName,
          company: input.company,
          contact: input.contact,
          contactPhone: input.contactPhone,
          deadline: input.deadline,
          projectId: project.id,
          notes: input.notes || input.description,
          mediaCount: input.mediaCount ?? 0,
          imageUrl: input.imageUrl,
          videoUrl: input.videoUrl,
          // Nasce na fila do ADM. Enquanto estiver assim, não aparece no Mercado pra ninguém —
          // só pro dono (em Projetos) e pra tela de moderação.
          approval: "pendente",
          favoritesCount: 0,
          // Listas vazias, não ausentes: é o que marca o ativo como já nascido no
          // formato "por conta", em vez de estado antigo a ser preservado.
          favoritedBy: [],
          viewsCount: 0,
          viewedBy: [],
          contactsCount: 0,
          createdAt: ts,
          updatedAt: ts,
        };

        setOpportunities((l) => [opportunity, ...l]);
        if (linkedProject) {
          setProjects((l) =>
            l.map((p) =>
              p.id === project.id
                ? {
                    ...p,
                    opportunityIds: [...p.opportunityIds, oppId],
                    totalVolumeTon: p.totalVolumeTon + input.volumeTon,
                    estValue: p.estValue + input.estValue,
                    updatedAt: ts,
                  }
                : p,
            ),
          );
        } else {
          setProjects((l) => [project, ...l]);
        }
        return { opportunity, project };
      },

      updateOpportunity(id, patch) {
        setOpportunities((l) => l.map((o) => (o.id === id ? { ...o, ...patch, updatedAt: now() } : o)));
      },

      deleteOpportunity(id) {
        const item = opportunities.find((o) => o.id === id);
        setOpportunities((l) => l.filter((o) => o.id !== id));
        return item ? pushTrash("opportunity", item) : "";
      },

      moveOpportunityToProject(opportunityId, newProjectId) {
        const opp = opportunities.find((o) => o.id === opportunityId);
        if (!opp || opp.projectId === newProjectId) return;
        const oldProjectId = opp.projectId;
        const ts = now();

        setOpportunities((l) => l.map((o) => (o.id === opportunityId ? { ...o, projectId: newProjectId, updatedAt: ts } : o)));

        setProjects((l) =>
          l.map((p) => {
            if (p.id === oldProjectId) {
              return {
                ...p,
                opportunityIds: p.opportunityIds.filter((id) => id !== opportunityId),
                totalVolumeTon: Math.max(0, p.totalVolumeTon - opp.volumeTon),
                estValue: Math.max(0, p.estValue - opp.estValue),
                updatedAt: ts,
              };
            }
            if (p.id === newProjectId) {
              return {
                ...p,
                opportunityIds: p.opportunityIds.includes(opportunityId) ? p.opportunityIds : [...p.opportunityIds, opportunityId],
                totalVolumeTon: p.totalVolumeTon + opp.volumeTon,
                estValue: p.estValue + opp.estValue,
                updatedAt: ts,
              };
            }
            return p;
          }),
        );
      },

      pendingOpportunities: opportunities.filter((o) => o.approval === "pendente"),

      approveOpportunity(id, reviewer) {
        const ts = now();
        setOpportunities((l) =>
          l.map((o) =>
            o.id === id
              ? {
                  ...o,
                  approval: "aprovado",
                  reviewedBy: reviewer,
                  reviewedAt: ts,
                  reviewNote: undefined,
                  // Publicar zera o relógio do "novo no mercado": a vitrine ordena por isso,
                  // não pela data de cadastro (que pode ser de semanas atrás, esperando aprovação).
                  publishedAt: ts,
                  updatedAt: ts,
                }
              : o,
          ),
        );
      },

      rejectOpportunity(id, reviewer, note) {
        const ts = now();
        setOpportunities((l) =>
          l.map((o) =>
            o.id === id
              ? { ...o, approval: "recusado", reviewedBy: reviewer, reviewedAt: ts, reviewNote: note, updatedAt: ts }
              : o,
          ),
        );
      },

      registerOpportunityView(id, userId) {
        if (!userId) return;
        // Só o contador muda — `updatedAt` fica quieto, senão abrir um ativo o empurraria
        // pro topo de "mais recentes" sem nada ter mudado nele de verdade.
        setOpportunities((l) =>
          l.map((o) => {
            if (o.id !== id) return o;
            const seen = o.viewedBy ?? [];
            // Visita repetida da mesma conta não soma: o número é de gente alcançada.
            // Devolver o mesmo objeto evita render (e gravação) à toa.
            if (seen.includes(userId)) return o;
            const viewedBy = [...seen, userId];
            return { ...o, viewedBy, viewsCount: (o.viewsCount ?? 0) + 1 };
          }),
        );
      },

      addProject(input) {
        const ts = now();
        const { id, seq } = nextProjectId(projects);
        const project: Project = {
          id,
          seq,
          name: input.name,
          family: input.family,
          description: input.description ?? "",
          status: input.status ?? "ativo",
          company: input.company,
          contact: input.contact,
          deadline: input.deadline,
          opportunityIds: input.opportunityIds ?? [],
          totalVolumeTon: input.totalVolumeTon ?? 0,
          estValue: input.estValue ?? 0,
          progress: input.progress ?? 5,
          team: input.team ?? [],
          filesCount: 0,
          photosCount: 0,
          timeline: mkTimeline("Projeto criado"),
          createdAt: ts,
          updatedAt: ts,
        };
        setProjects((l) => [project, ...l]);
        return project;
      },

      updateProject(id, patch) {
        setProjects((l) =>
          l.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: now() } : p,
          ),
        );
      },

      reorderProjects(ordered) {
        setProjects(ordered);
      },

      deleteProject(id) {
        const item = projects.find((p) => p.id === id);
        setProjects((l) => l.filter((p) => p.id !== id));
        return item ? pushTrash("project", item) : "";
      },

      addProjectFile(projectId, file) {
        const ts = now();
        const entry: ProjectFile = { id: uid(), name: file.name, kind: file.kind, addedAt: ts, addedBy: file.addedBy };
        setProjects((l) =>
          l.map((p) => {
            if (p.id !== projectId) return p;
            const isPhoto = file.kind === "foto";
            return {
              ...p,
              files: [entry, ...(p.files ?? [])],
              filesCount: (p.filesCount ?? 0) + (isPhoto ? 0 : 1),
              photosCount: (p.photosCount ?? 0) + (isPhoto ? 1 : 0),
              timeline: [
                { id: uid(), at: ts, kind: "arquivo", label: `Arquivo anexado: ${file.name}` },
                ...(p.timeline ?? []),
              ],
              updatedAt: ts,
            };
          }),
        );
      },

      removeProjectFile(projectId, fileId) {
        setProjects((l) =>
          l.map((p) => {
            if (p.id !== projectId) return p;
            const target = p.files?.find((f) => f.id === fileId);
            if (!target) return p;
            const isPhoto = target.kind === "foto";
            return {
              ...p,
              files: (p.files ?? []).filter((f) => f.id !== fileId),
              filesCount: Math.max(0, (p.filesCount ?? 0) - (isPhoto ? 0 : 1)),
              photosCount: Math.max(0, (p.photosCount ?? 0) - (isPhoto ? 1 : 0)),
              updatedAt: now(),
            };
          }),
        );
      },

      addDeal(input) {
        const ts = now();
        const deal: Deal = {
          id: uid(),
          companyId: input.companyId,
          companyName: input.companyName,
          projectId: input.projectId,
          opportunityId: input.opportunityId,
          opportunityTitle: input.opportunityTitle,
          stage: input.stage,
          value: input.value,
          owner: input.owner,
          nextAction: input.nextAction,
          nextActionAt: ts,
          tags: input.tags,
          updatedBy: input.owner,
          createdAt: ts,
          updatedAt: ts,
        };
        setDeals((l) => [deal, ...l]);
        return deal;
      },

      updateDeal(id, patch) {
        setDeals((l) =>
          l.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: now() } : d)),
        );
      },

      moveDeal(id, stage, updatedBy) {
        setDeals((l) =>
          l.map((d) =>
            d.id === id
              ? { ...d, stage, updatedAt: now(), ...(updatedBy ? { updatedBy } : {}) }
              : d,
          ),
        );
      },

      deleteDeal(id) {
        const item = deals.find((d) => d.id === id);
        setDeals((l) => l.filter((d) => d.id !== id));
        return item ? pushTrash("deal", item) : "";
      },

      addPipelineStage(input) {
        const stage: PipelineStage = { ...input, id: uid(), order: pipelineStages.length };
        setPipelineStages((l) => [...l, stage]);
        return stage;
      },

      updatePipelineStage(id, patch) {
        setPipelineStages((l) => l.map((s) => (s.id === id ? { ...s, ...patch } : s)));
      },

      deletePipelineStage(id) {
        if (deals.some((d) => d.stage === id)) return false;
        setPipelineStages((l) => l.filter((s) => s.id !== id).map((s, i) => ({ ...s, order: i })));
        return true;
      },

      reorderPipelineStage(id, dir) {
        setPipelineStages((l) => {
          const ordered = [...l].sort((a, b) => a.order - b.order);
          const i = ordered.findIndex((s) => s.id === id);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= ordered.length) return l;
          [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
          return ordered.map((s, idx) => ({ ...s, order: idx }));
        });
      },

      registerOpportunityInterest({ opportunity, companyId, companyName, kind }) {
        const defaultStage = pipelineStages.find((s) => s.kind === "aberto")?.id ?? pipelineStages[0]?.id ?? "";
        if (kind === "contato") {
          setOpportunities((l) =>
            l.map((o) => (o.id === opportunity.id ? { ...o, contactsCount: (o.contactsCount ?? 0) + 1 } : o)),
          );
        }
        setDeals((l) => {
          const existing = l.find((d) => d.companyId === companyId && d.opportunityId === opportunity.id);
          const ts = now();
          if (existing) {
            return l.map((d) =>
              d.id === existing.id
                ? { ...d, tags: Array.from(new Set([...(d.tags ?? []), kind])), updatedAt: ts }
                : d,
            );
          }
          const deal: Deal = {
            id: uid(),
            companyId,
            companyName,
            opportunityId: opportunity.id,
            opportunityTitle: opportunity.title,
            stage: defaultStage,
            value: opportunity.estValue,
            owner: opportunity.ownerName,
            nextAction: kind === "contato" ? "Retornar contato: comprador chamou no chat" : "Avaliar comprador que favoritou o ativo",
            nextActionAt: ts,
            tags: [kind],
            updatedBy: opportunity.ownerName,
            createdAt: ts,
            updatedAt: ts,
          };
          return [deal, ...l];
        });
      },

      addCompany(input) {
        const ts = now();
        const company: Company = {
          id: uid(),
          name: input.name,
          type: input.type,
          status: "validacao",
          accountStatus: "teste",
          isNetworkAdmin: false,
          country: input.country,
          families: [],
          capacityTonYear: 0,
          accessGranted: false,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          rating: 0,
          dealsCount: 0,
          plan: "standard",
          createdAt: ts,
          updatedAt: ts,
        };
        setCompanies((l) => [company, ...l]);
        // A tela não espera o banco: a empresa já aparece, e a gravação segue em
        // paralelo. Se falhar, o console diz por quê e o estado local continua de pé.
        if (isPersistedCompanyId(company.id)) void upsertCompany(company);
        return company;
      },

      updateCompany(id, patch) {
        setCompanies((l) =>
          l.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now() } : c)),
        );
        if (isPersistedCompanyId(id)) void patchCompany(id, patch);
      },

      toggleCompanyAccess(id) {
        const next = !companies.find((c) => c.id === id)?.accessGranted;
        setCompanies((l) =>
          l.map((c) =>
            c.id === id
              ? { ...c, accessGranted: !c.accessGranted, updatedAt: now() }
              : c,
          ),
        );
        if (isPersistedCompanyId(id)) void patchCompany(id, { accessGranted: next });
      },

      deleteCompany(id) {
        const removedDeals = deals.filter((d) => d.companyId === id).length;
        setCompanies((l) => l.filter((c) => c.id !== id));
        // Cascata: nenhum negócio do CRM pode sobreviver a uma empresa removida.
        setDeals((l) => l.filter((d) => d.companyId !== id));
        if (isPersistedCompanyId(id)) void removeCompany(id);
        return removedDeals;
      },

      closures,

      addClosure(input) {
        const closure: Closure = { ...input, id: uid(), createdAt: now() };
        setClosures((l) => [closure, ...l]);
        return closure;
      },

      updateClosure(id, patch) {
        setClosures((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      },

      reorderClosures(ordered) {
        setClosures(ordered);
      },

      deleteClosure(id) {
        const item = closures.find((c) => c.id === id);
        setClosures((l) => l.filter((c) => c.id !== id));
        return item ? pushTrash("closure", item) : "";
      },

      tasks,

      addTask(input) {
        const ts = now();
        const task: AdminTask = { ...input, id: uid(), createdAt: ts, updatedAt: ts };
        setTasks((l) => [task, ...l]);
        return task;
      },

      updateTask(id, patch) {
        setTasks((l) => l.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now() } : t)));
      },

      deleteTask(id) {
        const item = tasks.find((t) => t.id === id);
        setTasks((l) => l.filter((t) => t.id !== id));
        return item ? pushTrash("task", item) : "";
      },

      characterizations,

      addCharacterization(input) {
        const ts = now();
        const ch: Characterization = { ...input, id: nextCharacterizationId(characterizations), createdAt: ts, updatedAt: ts };
        setCharacterizations((l) => [ch, ...l]);
        return ch;
      },

      updateCharacterization(id, patch) {
        setCharacterizations((l) => l.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now() } : c)));
      },

      deleteCharacterization(id) {
        const item = characterizations.find((c) => c.id === id);
        setCharacterizations((l) => l.filter((c) => c.id !== id));
        return item ? pushTrash("characterization", item) : "";
      },

      teamMembers,

      addTeamMember(input) {
        const member: TeamMember = { ...input, id: uid(), createdAt: now() };
        setTeamMembers((l) => [member, ...l]);
        return member;
      },

      updateTeamMember(id, patch) {
        setTeamMembers((l) => l.map((m) => (m.id === id ? { ...m, ...patch } : m)));
      },

      deleteTeamMember(id) {
        const item = teamMembers.find((m) => m.id === id);
        setTeamMembers((l) => l.filter((m) => m.id !== id));
        return item ? pushTrash("teamMember", item) : "";
      },

      internalStaff,

      addInternalStaff(input) {
        const ts = now();
        const member: InternalStaffMember = { ...input, id: uid(), createdAt: ts, updatedAt: ts };
        setInternalStaff((l) => [member, ...l]);
        return member;
      },

      updateInternalStaff(id, patch) {
        setInternalStaff((l) => l.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: now() } : m)));
      },

      deleteInternalStaff(id) {
        const item = internalStaff.find((m) => m.id === id);
        setInternalStaff((l) => l.filter((m) => m.id !== id));
        return item ? pushTrash("internalStaff", item) : "";
      },

      clients,

      addClient(input) {
        const client: CompanyClient = { ...input, id: uid(), createdAt: now() };
        setClients((l) => [client, ...l]);
        return client;
      },

      updateClient(id, patch) {
        setClients((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      },

      deleteClient(id) {
        const item = clients.find((c) => c.id === id);
        setClients((l) => l.filter((c) => c.id !== id));
        return item ? pushTrash("client", item) : "";
      },

      events,

      addEvent(input) {
        const ts = now();
        const ev: AdminEvent = { ...input, id: uid(), createdAt: ts, updatedAt: ts };
        setEvents((l) => [ev, ...l]);
        return ev;
      },

      updateEvent(id, patch) {
        setEvents((l) => l.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now() } : e)));
      },

      deleteEvent(id) {
        const item = events.find((e) => e.id === id);
        setEvents((l) => l.filter((e) => e.id !== id));
        return item ? pushTrash("event", item) : "";
      },

      alerts,

      addAlert(input) {
        const alert: UserAlert = { ...input, id: uid(), read: false, createdAt: now() };
        setAlerts((l) => [alert, ...l]);
        return alert;
      },

      markAlertRead(id) {
        setAlerts((l) => l.map((a) => (a.id === id ? { ...a, read: true } : a)));
      },

      deleteAlert(id) {
        setAlerts((l) => l.filter((a) => a.id !== id));
      },

      changelog,

      addChangelogEntry(input) {
        const entry: ChangelogEntry = { ...input, id: uid(), at: now() };
        setChangelog((l) => [entry, ...l]);
        return entry;
      },

      deleteChangelogEntry(id) {
        const item = changelog.find((c) => c.id === id);
        setChangelog((l) => l.filter((c) => c.id !== id));
        return item ? pushTrash("changelog", item) : "";
      },

      favoriteIdsOf(userId) {
        return favoritesByUser[userId] ?? [];
      },

      toggleFavorite(opportunityId, userId) {
        if (!userId) return;
        const mine = favoritesByUser[userId] ?? [];
        const removing = mine.includes(opportunityId);
        setFavoritesByUser((map) => ({
          ...map,
          [userId]: removing
            ? (map[userId] ?? []).filter((id) => id !== opportunityId)
            : [...(map[userId] ?? []), opportunityId],
        }));
        // A lista de quem favoritou é o que o contador público conta. Guardar os ids (em
        // vez de só somar 1) é o que impede a mesma conta de inflar o número clicando
        // duas vezes, e o que permite descontar certo quando ela desfavorita.
        setOpportunities((l) =>
          l.map((o) => {
            if (o.id !== opportunityId) return o;
            const by = o.favoritedBy ?? [];
            const favoritedBy = removing
              ? by.filter((u) => u !== userId)
              : by.includes(userId)
                ? by
                : [...by, userId];
            // `favoritesCount` continua sendo o número que as telas leem — ele só deixa
            // de ser um contador cego e passa a ser o tamanho da lista (mais o ponto de
            // partida dos ativos de demonstração, pra vitrine não zerar).
            const seeded = seedOpps.find((s) => s.id === o.id)?.favoritesCount ?? 0;
            return { ...o, favoritedBy, favoritesCount: favoritedBy.length + seeded };
          }),
        );
      },

      isFavorite(opportunityId, userId) {
        return (favoritesByUser[userId] ?? []).includes(opportunityId);
      },


      banners,

      addBanner(input) {
        const banner: SystemBanner = { ...input, id: uid(), createdAt: now(), updatedAt: now() };
        setBanners((l) => [banner, ...l]);
        return banner;
      },

      updateBanner(id, patch) {
        setBanners((l) => l.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: now() } : b)));
      },

      deleteBanner(id) {
        const item = banners.find((b) => b.id === id);
        setBanners((l) => l.filter((b) => b.id !== id));
        return item ? pushTrash("banner", item) : "";
      },

      categories,

      addCategory(input) {
        const category: MarketCategory = { ...input, id: uid(), createdAt: now(), updatedAt: now() };
        setCategories((l) => [...l, category]);
        return category;
      },

      updateCategory(id, patch) {
        setCategories((l) => l.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now() } : c)));
      },

      deleteCategory(id) {
        const item = categories.find((c) => c.id === id);
        setCategories((l) => l.filter((c) => c.id !== id));
        return item ? pushTrash("category", item) : "";
      },

      drafts,

      saveDraft(input) {
        const ts = now();
        if (input.id) {
          const id = input.id;
          let saved: AssetDraft | undefined;
          setDrafts((l) =>
            l.map((d) => {
              if (d.id !== id) return d;
              saved = { ...d, ...input, id, updatedAt: ts };
              return saved;
            }),
          );
          if (saved) return saved;
        }
        const draft: AssetDraft = { ...input, id: input.id ?? uid(), updatedAt: ts };
        setDrafts((l) => [draft, ...l.filter((d) => d.id !== draft.id)]);
        return draft;
      },

      folders,

      addFolder(input) {
        const ts = now();
        const folder: AssetFolder = { id: uid(), ownerId: input.ownerId, name: input.name, color: input.color, createdAt: ts, updatedAt: ts };
        setFolders((l) => [folder, ...l]);
        return folder;
      },

      updateFolder(id, patch) {
        setFolders((l) => l.map((f) => (f.id === id ? { ...f, ...patch, updatedAt: now() } : f)));
      },

      deleteFolder(id) {
        setFolders((l) => l.filter((f) => f.id !== id));
        // Apagar a pasta não pode sumir com os ativos: eles voltam pra raiz.
        setOpportunities((l) =>
          l.map((o) => (o.folderId === id ? { ...o, folderId: undefined, updatedAt: now() } : o)),
        );
      },

      moveAssetToFolder(opportunityId, folderId) {
        setOpportunities((l) =>
          l.map((o) => (o.id === opportunityId ? { ...o, folderId: folderId ?? undefined, updatedAt: now() } : o)),
        );
      },

      setAssetTags(opportunityId, tags) {
        const clean = Array.from(new Set(tags.map((x) => x.trim()).filter(Boolean)));
        setOpportunities((l) =>
          l.map((o) => (o.id === opportunityId ? { ...o, tags: clean, updatedAt: now() } : o)),
        );
      },

      deleteDraft(id) {
        const item = drafts.find((d) => d.id === id);
        setDrafts((l) => l.filter((d) => d.id !== id));
        return item ? pushTrash("draft", item) : "";
      },

      supportTickets,

      addSupportTicket({ userEmail, userName, userRole, subject, message }) {
        const ts = now();
        const ticket: SupportTicket = {
          id: uid(),
          userEmail,
          userName,
          userRole,
          subject,
          status: "aberto",
          messages: [{ id: uid(), from: "user", authorName: userName, body: message, at: ts }],
          createdAt: ts,
          updatedAt: ts,
        };
        setSupportTickets((l) => [ticket, ...l]);
        return ticket;
      },

      replySupportTicket(ticketId, body, authorName, from) {
        const ts = now();
        setSupportTickets((l) =>
          l.map((tk) =>
            tk.id === ticketId
              ? {
                  ...tk,
                  status: from === "user" ? "aberto" : "respondido",
                  messages: [...tk.messages, { id: uid(), from, authorName, body, at: ts }],
                  updatedAt: ts,
                }
              : tk,
          ),
        );
      },

      updateSupportTicketStatus(ticketId, status) {
        setSupportTickets((l) => l.map((tk) => (tk.id === ticketId ? { ...tk, status, updatedAt: now() } : tk)));
      },

      deleteSupportTicket(ticketId) {
        const item = supportTickets.find((tk) => tk.id === ticketId);
        setSupportTickets((l) => l.filter((tk) => tk.id !== ticketId));
        return item ? pushTrash("supportTicket", item) : "";
      },

      /* ---------- Avaliações públicas ---------- */
      reviews,

      reviewsFor(targetKind, targetId, includeHidden) {
        return reviews
          .filter((r) => r.targetKind === targetKind && r.targetId === targetId)
          .filter((r) => includeHidden || !r.hidden)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      },

      reviewSummary(targetKind, targetId) {
        const list = reviews.filter(
          (r) => r.targetKind === targetKind && r.targetId === targetId && !r.hidden,
        );
        const breakdown: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        for (const r of list) breakdown[r.stars] = (breakdown[r.stars] ?? 0) + 1;
        const avg = list.length ? list.reduce((a, r) => a + r.stars, 0) / list.length : 0;
        return { avg, count: list.length, breakdown };
      },

      addReview(input) {
        const ts = now();
        const review: ProfileReview = { ...input, id: uid(), helpfulIds: [], createdAt: ts, updatedAt: ts };
        // Uma conta avalia a outra uma vez só: escrever de novo substitui a avaliação
        // anterior, em vez de empilhar várias do mesmo autor e inflar a média.
        setReviews((l) => [
          review,
          ...l.filter(
            (r) =>
              !(r.authorId === input.authorId && r.targetKind === input.targetKind && r.targetId === input.targetId),
          ),
        ]);
        return review;
      },

      updateReview(id, patch) {
        setReviews((l) => l.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now() } : r)));
      },

      deleteReview(id) {
        const item = reviews.find((r) => r.id === id);
        setReviews((l) => l.filter((r) => r.id !== id));
        return item ? pushTrash("review", item) : "";
      },

      replyToReview(id, body, authorName) {
        const clean = body.trim();
        setReviews((l) =>
          l.map((r) =>
            r.id === id
              ? { ...r, reply: clean ? { body: clean, at: now(), authorName } : undefined, updatedAt: now() }
              : r,
          ),
        );
      },

      toggleReviewHelpful(id, userId) {
        setReviews((l) =>
          l.map((r) => {
            if (r.id !== id) return r;
            const current = r.helpfulIds ?? [];
            const next = current.includes(userId)
              ? current.filter((x) => x !== userId)
              : [...current, userId];
            return { ...r, helpfulIds: next, updatedAt: now() };
          }),
        );
      },

      setReviewHidden(id, hidden) {
        setReviews((l) => l.map((r) => (r.id === id ? { ...r, hidden, updatedAt: now() } : r)));
      },

      /* ---------- Chat interno ---------- */
      conversations,
      chatMessages,

      conversationsFor(userId) {
        return conversations
          .filter((c) => c.participantIds.includes(userId))
          .sort(
            (a, b) =>
              new Date(b.lastMessageAt ?? b.updatedAt).getTime() -
              new Date(a.lastMessageAt ?? a.updatedAt).getTime(),
          );
      },

      openConversation({ me, other, opportunityId, opportunityTitle, companyId, companyName }) {
        const existing = conversations.find(
          (c) => c.participantIds.includes(me.id) && c.participantIds.includes(other.id),
        );
        if (existing) return existing;
        const ts = now();
        const conversation: Conversation = {
          id: uid(),
          participantIds: [me.id, other.id],
          participantNames: { [me.id]: me.name, [other.id]: other.name },
          opportunityId,
          opportunityTitle,
          companyId,
          companyName,
          createdAt: ts,
          updatedAt: ts,
        };
        setConversations((l) => [conversation, ...l]);
        return conversation;
      },

      messagesOf(conversationId) {
        return chatMessages
          .filter((m) => m.conversationId === conversationId)
          .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
      },

      sendChatMessage({ conversationId, senderId, senderName, body, attachment }) {
        const ts = now();
        const message: ChatMessage = {
          id: uid(),
          conversationId,
          senderId,
          senderName,
          body,
          attachment,
          // Quem escreve já leu a própria mensagem.
          readBy: [senderId],
          at: ts,
        };
        setChatMessages((l) => [...l, message]);
        // A prévia da lista é texto: anexo sem legenda aparece pelo tipo dele.
        const preview =
          body.trim() ||
          (attachment
            ? attachment.kind === "image"
              ? "Imagem"
              : attachment.kind === "video"
                ? "Vídeo"
                : attachment.name
            : "");
        setConversations((l) =>
          l.map((c) =>
            c.id === conversationId ? { ...c, lastMessage: preview, lastMessageAt: ts, updatedAt: ts } : c,
          ),
        );
        return message;
      },

      markConversationRead(conversationId, userId) {
        setChatMessages((l) => {
          // Só devolve lista nova se houver mesmo o que marcar. Um `.map()` cego criava
          // array novo a cada chamada, o que trocava `chatMessages` → recriava o value do
          // provider → refazia `messagesOf`/`selected` → disparava de novo o efeito que
          // chama esta função: laço infinito de render, com um JSON.stringify do store
          // inteiro no localStorage a cada volta. Era o que travava a tela do chat.
          let changed = false;
          const next = l.map((m) => {
            if (m.conversationId !== conversationId) return m;
            const readBy = m.readBy ?? [];
            if (readBy.includes(userId)) return m;
            changed = true;
            return { ...m, readBy: [...readBy, userId] };
          });
          return changed ? next : l;
        });
      },

      unreadCountFor(userId, conversationId) {
        // Só conta o que chegou pra essa conta: a própria mensagem nunca fica "não lida",
        // e o ADM lendo a conversa dos outros não zera o contador de ninguém.
        const mine = new Set(
          conversations.filter((c) => c.participantIds.includes(userId)).map((c) => c.id),
        );
        return chatMessages.filter(
          (m) =>
            (conversationId ? m.conversationId === conversationId : true) &&
            mine.has(m.conversationId) &&
            m.senderId !== userId &&
            !(m.readBy ?? []).includes(userId),
        ).length;
      },

      deleteConversation(id) {
        setConversations((l) => l.filter((c) => c.id !== id));
        setChatMessages((l) => l.filter((m) => m.conversationId !== id));
      },

      /* ---------- Apelidos e etiquetas de contato ---------- */
      contactSettings,

      contactSettingsFor(ownerId, contactId) {
        return contactSettings.find((c) => c.ownerId === ownerId && c.contactId === contactId);
      },

      contactDisplayName(ownerId, contactId, fallback) {
        const found = contactSettings.find((c) => c.ownerId === ownerId && c.contactId === contactId);
        return found?.nickname?.trim() || fallback;
      },

      setContactSettings(ownerId, contactId, patch) {
        const ts = now();
        setContactSettings((l) => {
          const i = l.findIndex((c) => c.ownerId === ownerId && c.contactId === contactId);
          if (i < 0) return [...l, { ownerId, contactId, ...patch, updatedAt: ts }];
          const next = [...l];
          next[i] = { ...next[i], ...patch, updatedAt: ts };
          return next;
        });
      },

      contactTagsOf(ownerId) {
        const all = contactSettings
          .filter((c) => c.ownerId === ownerId)
          .flatMap((c) => c.tags ?? []);
        return Array.from(new Set(all)).sort((a, b) => a.localeCompare(b));
      },

      restoreTrashItem(trashId) {
        const entry = trashRef.current.find((e) => e.id === trashId);
        if (!entry) return false;
        switch (entry.kind) {
          case "opportunity": setOpportunities((l) => [entry.item as Opportunity, ...l]); break;
          case "project": setProjects((l) => [entry.item as Project, ...l]); break;
          case "deal": setDeals((l) => [entry.item as Deal, ...l]); break;
          case "closure": setClosures((l) => [entry.item as Closure, ...l]); break;
          case "task": setTasks((l) => [entry.item as AdminTask, ...l]); break;
          case "characterization": setCharacterizations((l) => [entry.item as Characterization, ...l]); break;
          case "teamMember": setTeamMembers((l) => [entry.item as TeamMember, ...l]); break;
          /* faltava: excluir alguém da Equipe interna ia pra Lixeira, mas o Desfazer não tinha o que fazer. */
          case "internalStaff": setInternalStaff((l) => [entry.item as InternalStaffMember, ...l]); break;
          case "client": setClients((l) => [entry.item as CompanyClient, ...l]); break;
          case "event": setEvents((l) => [entry.item as AdminEvent, ...l]); break;
          case "changelog": setChangelog((l) => [entry.item as ChangelogEntry, ...l]); break;
          case "banner": setBanners((l) => [entry.item as SystemBanner, ...l]); break;
          case "category": setCategories((l) => [...l, entry.item as MarketCategory]); break;
          case "draft": setDrafts((l) => [entry.item as AssetDraft, ...l]); break;
          case "supportTicket": setSupportTickets((l) => [entry.item as SupportTicket, ...l]); break;
          case "review": setReviews((l) => [entry.item as ProfileReview, ...l]); break;
        }
        trashRef.current = trashRef.current.filter((e) => e.id !== trashId);
        return true;
      },

      comingSoon,

      updateComingSoon(patch) {
        setComingSoon({ ...patch, updatedAt: now() });
      },
    };
  }, [opportunities, projects, deals, pipelineStages, companies, closures, tasks, characterizations, teamMembers, internalStaff, clients, events, alerts, changelog, favoritesByUser, banners, categories, drafts, folders, supportTickets, reviews, conversations, chatMessages, contactSettings, comingSoon]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useData precisa estar dentro de <DataProvider>");
  return c;
}
