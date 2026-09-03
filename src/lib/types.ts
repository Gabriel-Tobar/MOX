/* ============================================================
   Modelo de domínio do MOX
   ============================================================ */

export type Role = "buyer" | "seller" | "admin";
export type ThemeName = "dark" | "light";
export type Lang = "pt" | "en" | "es";

/** Visibilidade do perfil público. */
export type ProfileVisibility = "public" | "private";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: Role;
  enabledRoles: Role[];
  /** FK para a Company/conta vinculada — texto livre `company` abaixo fica como legado/exibição. */
  companyId?: string;
  company?: string;
  /**
   * Cargo do usuário. Toda conta nasce como `DEFAULT_POSITION` ("Comum") e só o ADM muda —
   * é um rótulo de hierarquia na rede, não algo que a pessoa escolhe pra si.
   */
  position?: string;
  /**
   * A pessoa declarou que não tem empresa? Nesse caso ela usa o MOX como conta individual e
   * nenhuma empresa é criada/cobrada dela — diferente de `companyId` ausente, que só significa
   * "ainda não vinculou".
   */
  noCompany?: boolean;
  country?: string;
  phone?: string;
  bio?: string;
  visibility: ProfileVisibility;
  /**
   * Status de acesso do usuário, controlado pelo ADM no Banco das Empresas.
   * Só "ativo" usa o sistema normalmente — os demais caem numa tela de bloqueio.
   */
  status: AccountStatus;
  /** Avaliação pública do perfil — outras contas podem avaliar. */
  ratingAvg?: number;
  ratingCount?: number;
  /** O que a conta procura ou tem interesse (material/ativo) — respondido no mini-formulário pós-login. */
  interest?: string;
  /**
   * Passou pelo mini-formulário de 4 perguntas (empresa, interesse, idioma, foto) depois do
   * primeiro login? Só então a conta é "verificada" e não vê o formulário de novo.
   */
  onboarded?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Estágios de qualificação da OPORTUNIDADE (fluxo do blueprint). */
export type LeadStage =
  | "novo"
  | "caracterizacao"
  | "qualificado"
  | "conectado"
  | "negociacao"
  | "fechado"
  | "perdido";

/**
 * Estágio do pipeline comercial (Módulo 6 do blueprint) — configurável por quem usa
 * (cada empresa organiza o funil do jeito que faz sentido pra ela). `kind` é o que
 * o app usa pra saber se o estágio conta como aberto/ganho/perdido nas estatísticas,
 * independente do `id` ou do rótulo escolhido.
 */
export interface PipelineStage {
  id: string;
  label: string;
  /** Cor em hex — desenhada via `style` (opacidade calculada), não classe Tailwind, pra suportar cor dinâmica. */
  color: string;
  kind: "aberto" | "ganho" | "perdido";
  /** Probabilidade de fechamento (0-1) usada no forecast do funil. */
  prob: number;
  order: number;
}

/* ============================================================
   Tipo de produto — o que está sendo cadastrado
   ============================================================ */

/**
 * O que a pessoa está anunciando. Cada tipo abre um conjunto próprio de campos
 * no cadastro (ver `AssetDetails` abaixo) — um equipamento não se descreve do
 * mesmo jeito que um resíduo industrial ou um lote de minério.
 */
export type ProductKind = "ativo" | "residuo" | "minerio";

/** Como o material é entregue/transportado (resíduo). */
export type BulkForm = "granel" | "bags" | "outro";

/** Unidade de medida de quantidade — minério aceita volume, além de massa. */
export type QuantityUnit = "t" | "kg" | "m3";

/** Linha de caracterização química/elementar: elemento, teor e unidade. */
export interface CompositionEntry {
  /** Elemento ou componente — ex: "Nd", "SiO₂". */
  label: string;
  /** Teor informado — texto livre pra aceitar "1,2" e "<0,01". */
  value: string;
  /** Unidade do teor — ex: "%", "ppm", "g/t". */
  unit: string;
}

/**
 * Uma variação do mesmo resíduo: a mesma nomenclatura pode sair da planta em
 * granulometrias diferentes, e cada faixa tem peso/concentração próprios.
 */
export interface WasteGrade {
  id: string;
  /** Faixa granulométrica — ex: "0-5 mm". */
  granulometry: string;
  /** Concentração/teor característico dessa faixa. */
  concentration: string;
  /** Peso específico ou massa associada à faixa. */
  weight: string;
}

/** Condição do material mineral ofertado. */
export type OreCondition =
  | "beneficiado"
  | "concentrado"
  | "rejeito"
  | "rejeito-beneficiamento"
  | "stockpile"
  | "intermediario"
  | "outro";

/** De onde o minério vem. */
export type OreOrigin = "mina-operacao" | "projeto" | "estoque" | "rejeito" | "subproduto" | "outra";

/** Em quanto tempo o material pode ser entregue. */
export type OreAvailability = "imediata" | "semanas" | "meses" | "recorrente";

/** Como a oferta se repete no tempo. */
export type OreOfferProfile = "lote-unico" | "mensal" | "anual" | "sob-consulta";

/** Modal logístico disponível na origem. */
export type OreInfrastructure = "rodoviaria" | "ferroviaria" | "portuaria" | "nenhuma" | "outra";

/** Se existe preço definido para a oferta. */
export type PriceAvailability = "sim" | "nao" | "sob-consulta";

/** Campos exclusivos de RESÍDUO industrial. */
export interface WasteDetails {
  /** Nomenclatura do material, como a indústria o chama. */
  materialName?: string;
  /** Processo industrial que gera o resíduo. */
  process?: string;
  /** Segmento industrial da geradora. */
  segment?: string;
  /** Empresa geradora do resíduo. */
  generatorCompany?: string;
  /** Caracterização: elementos presentes e seus teores. */
  composition?: CompositionEntry[];
  /** Granulometria geral do material (texto livre). */
  granulometry?: string;
  /** Variações do mesmo resíduo por granulometria/concentração/peso. */
  grades?: WasteGrade[];
  /** Quantidade pontual disponível agora. */
  spotQuantity?: string;
  /** Quantidade gerada por mês (recorrente). */
  monthlyQuantity?: string;
  /** Unidade das quantidades acima. */
  quantityUnit?: QuantityUnit;
  city?: string;
  state?: string;
  /** Valor pretendido pelo material. */
  targetPrice?: string;
  /** A granel, em bags ou outro formato. */
  bulkForm?: BulkForm;
}

/** Campos exclusivos de ATIVO/equipamento. */
export interface EquipmentDetails {
  /** Nome do equipamento. */
  equipmentName?: string;
  /** Foto da plaqueta de identificação (base64, modo demo) — base pra leitura por IA depois. */
  nameplateUrl?: string;
  /** Características técnicas em texto livre. */
  technicalSpecs?: string;
  /** Onde o equipamento está fisicamente. */
  currentLocation?: string;
  /** Dimensões (C x L x A). */
  dimensions?: string;
  /** Peso do equipamento. */
  weight?: string;
  /** Processo em que era utilizado. */
  usedInProcess?: string;
  /** Empresa em que era utilizado. */
  usedByCompany?: string;
}

/** Campos exclusivos de MINÉRIO. */
export interface OreDetails {
  /** Tipo de minério (lista fechada + "outros"). */
  oreType?: string;
  /** Descrição quando `oreType` é "outros". */
  oreTypeOther?: string;
  condition?: OreCondition;
  origin?: OreOrigin;
  /** Quantidade disponível. */
  quantity?: string;
  quantityUnit?: QuantityUnit;
  availability?: OreAvailability;
  offerProfile?: OreOfferProfile;
  location?: string;
  infrastructure?: OreInfrastructure[];
  /** Possui análise química? */
  hasChemicalAnalysis?: boolean;
  /** Tabela de análise: elemento / teor / unidade. */
  analysis?: CompositionEntry[];
  /** Quais informações técnicas o vendedor possui (checklist). */
  technicalInfo?: string[];
  /** Documentos técnicos anexados, por tipo. */
  documents?: { id: string; type: string; name: string }[];
  /** Tem preço definido? */
  priceAvailability?: PriceAvailability;
  price?: string;
  /** Unidade do preço — ex: "US$/t". */
  priceUnit?: string;
}

/** Bloco de detalhes específicos do tipo de produto, guardado junto do ativo. */
export interface AssetDetails {
  waste?: WasteDetails;
  equipment?: EquipmentDetails;
  ore?: OreDetails;
}

export type MaterialFamily =
  | "solar"
  | "eolica"
  | "transformadores"
  | "motores"
  | "baterias"
  | "terrasraras"
  | "planta"
  | "cabos";

/** Evento da Timeline — nada acontece fora dela (blueprint). */
export interface TimelineEvent {
  id: string;
  at: string;
  label: string;
  kind: "criou" | "atualizou" | "caracterizou" | "conectou" | "proposta" | "fechou" | "arquivo";
}

/** Documento anexado a um projeto (Módulo 2/3 do blueprint — upload de documentos). */
export interface ProjectFile {
  id: string;
  name: string;
  kind: "foto" | "video" | "documento";
  addedAt: string;
  addedBy: string;
}

/**
 * Situação do ativo na esteira de aprovação do ADM.
 * Todo ativo novo nasce "pendente" e só entra no Mercado depois que o ADM aprova —
 * quem cadastrou continua vendo o dele em Projetos, com o status na cara.
 */
export type AssetApproval = "pendente" | "aprovado" | "recusado";

export interface Opportunity {
  id: string;
  title: string;
  /**
   * O que é isso: equipamento (ativo), resíduo industrial ou minério. Ausente = cadastro
   * antigo, anterior à separação por tipo — tratado como "ativo".
   */
  kind?: ProductKind;
  /** Campos específicos do tipo escolhido — só o bloco correspondente vem preenchido. */
  details?: AssetDetails;
  /** Etiquetas livres que o dono cria pra organizar os próprios ativos em Projetos. */
  tags?: string[];
  /** Pasta (de `AssetFolder`) em que o dono guardou o ativo — ausente = solto na raiz. */
  folderId?: string;
  family: MaterialFamily;
  volumeTon: number;
  location: string;
  country: string;
  stage: LeadStage;
  qualityScore: number;
  estValue: number;
  ownerId: string;
  ownerName: string;
  company?: string;
  contact?: string;
  /** Telefone de contato informado ao cadastrar o ativo. */
  contactPhone?: string;
  deadline?: string;
  projectId?: string;
  /**
   * Caracterização do catálogo em que este ativo se encaixa. A caracterização é a ficha
   * técnica do TIPO de material (ex.: "Módulo fotovoltaico"), mantida pela MOX; cada
   * ativo anunciado aponta pra uma delas, em vez de gerar uma ficha nova por anúncio.
   */
  characterizationId?: string;
  notes?: string;
  mediaCount?: number;
  /** Foto de capa (base64, modo demo) — quando ausente, cai na capa ilustrada da família. */
  imageUrl?: string;
  /** Vídeo do ativo (base64, modo demo; até ~1 min) — quando presente, toca automaticamente no lugar da foto ao abrir o ativo. */
  videoUrl?: string;
  /**
   * Quantas contas favoritaram o ativo. É o termômetro do Mercado: passando de
   * `GOOD_ASSET_FAVORITES`, ele vira "Ativo bom" e entra na vitrine do Início.
   *
   * Derivado de `favoritedBy` quando ele existe — o campo continua aqui porque os ativos
   * de demonstração trazem um número de partida sem lista de quem favoritou.
   */
  favoritesCount?: number;
  /**
   * Quem favoritou este ativo. Favorito é de cada conta: um usuário favoritar não muda
   * a estrela de ninguém, e cada id aqui vale por uma pessoa, não por um clique.
   */
  favoritedBy?: string[];
  /**
   * Quem já abriu este ativo. Uma conta que volta dez vezes conta uma visualização só —
   * o número serve pra medir alcance, e alcance é gente, não recarregamento de página.
   */
  viewedBy?: string[];
  /**
   * Esteira de aprovação: ativo novo entra como "pendente" e fica fora do Mercado até o ADM
   * liberar. Ausente = ativo antigo (criado antes da esteira existir), tratado como aprovado.
   */
  approval?: AssetApproval;
  /** Quem aprovou/recusou e quando — o histórico que a tela de moderação mostra. */
  reviewedBy?: string;
  reviewedAt?: string;
  /** Motivo da recusa, escrito pelo ADM — é o que o dono do ativo lê em Projetos. */
  reviewNote?: string;
  /** Momento em que entrou no Mercado — é a partir daqui que ele conta como "novo no mercado". */
  publishedAt?: string;
  /** Quantas contas distintas abriram a página do ativo. Derivado de `viewedBy`. */
  viewsCount?: number;
  /** Quantas vezes alguém clicou pra falar com o dono. */
  contactsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string; // ID único sequencial, ex: MOX-2026-0001
  seq: number; // número sequencial (0..∞)
  name: string;
  family: MaterialFamily;
  description: string;
  status: "ativo" | "pausado" | "encerrado";
  company?: string;
  contact?: string;
  deadline?: string;
  opportunityIds: string[];
  totalVolumeTon: number;
  estValue: number;
  progress: number; // 0-100
  team?: string[];
  filesCount?: number;
  photosCount?: number;
  files?: ProjectFile[];
  timeline?: TimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export type CompanyType = "comprador" | "vendedor" | "ambos" | "parceiro";
export type CompanyStatus = "verificada" | "validacao" | "suspensa";

/**
 * Status de conta/pagamento na plataforma — independente do status de verificação da rede.
 * "teste" é o valor interno de "pendente aprovação do ADM" (rótulo exibido é "Pendente").
 */
export type AccountStatus = "ativo" | "bloqueado" | "suspenso" | "teste" | "inativo";

/** Os 3 planos comerciais do MOX. */
export type Plan = "standard" | "inteligencia" | "max";

/** Ferramenta gateada por plano/permissão. */
export type ToolKey = "crm" | "ai" | "metrics";

export interface Company {
  id: string;
  name: string;
  type: CompanyType;
  status: CompanyStatus;
  accountStatus: AccountStatus;
  /** Administrador da rede — privilégios elevados concedidos pelo ADM. */
  isNetworkAdmin?: boolean;
  country: string;
  city?: string;
  families: MaterialFamily[];
  capacityTonYear: number;
  accessGranted: boolean;
  contactName?: string;
  contactEmail?: string;
  rating: number; // 0-5
  dealsCount: number;
  plan: Plan;
  /** Override manual do ADM sobre o default do plano — ausente = usa o default do plano inteiro. */
  permissions?: { pages?: string[]; tools?: ToolKey[] };
  createdAt: string;
  updatedAt: string;
}

/** Login/usuário vinculado à conta (empresa) — quem pode acessar o MOX em nome dela. */
export interface TeamMember {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: string; // cargo, texto livre — ex. "Comprador", "Gerente de Compras"
  /** Conta principal da empresa — quem se cadastrou originalmente. */
  isOwner?: boolean;
  createdAt: string;
}

/**
 * Pessoa da equipe interna da MOX — não é ligada a nenhuma empresa cliente (sem `companyId`,
 * diferente de `TeamMember`). Tem um cargo livre e um checklist de páginas que pode acessar
 * (mesmo padrão de `Company.permissions.pages`) — é um cadastro/roster organizacional, não
 * um login de verdade (o app não tem backend de auth pra essas pessoas).
 */
export interface InternalStaffMember {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  cargo: string;
  permissions: { pages: string[] };
  createdAt: string;
  updatedAt: string;
}

/** Cliente da empresa (não é conta MOX — é quem a empresa atende/negocia). */
export interface CompanyClient {
  id: string;
  companyId: string;
  name: string;
  email?: string;
  phone?: string;
  segment?: string;
  notes?: string;
  createdAt: string;
}

/** Card do CRM / pipeline comercial. */
export interface Deal {
  id: string;
  companyId: string;
  companyName: string;
  opportunityId?: string;
  opportunityTitle?: string;
  projectId?: string;
  /** Aponta pro `id` de um `PipelineStage` (lista configurável, ver `pipelineStages` no store). */
  stage: string;
  value: number;
  owner: string;
  nextAction: string;
  nextActionAt: string;
  tags?: string[];
  /** Nome de quem fez a última atualização (movimentação de estágio ou edição). */
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

/** Registro de encerramento de operação/empresa. */
export interface Closure {
  id: string;
  companyName: string;
  reason:
    | "operacao-concluida"
    | "sem-fit"
    | "inatividade"
    | "compliance"
    | "solicitacao";
  outcome: "ganha" | "perdida" | "arquivada";
  finalValue?: number;
  materialTon?: number;
  destinationVerified: boolean;
  summary: string;
  closedBy: string;
  createdAt: string;
}

/** Inteligência de mercado agregada (Caracterização). */
export interface MarketInsight {
  family: MaterialFamily;
  refPriceUsdTon: number;
  trendPct: number;
  recoverablePct: number;
  buyersMapped: number;
  volumeAnalyzedTon: number;
  composition: { label: string; pct: number }[];
  updatedAt: string;
}

/** Registro técnico de caracterização (Módulo 4 do blueprint). */
export interface Characterization {
  id: string;
  projectId?: string;
  material: string;
  family: MaterialFamily;
  subcomponents: string;
  purityPct: number;
  contamination: string;
  weightTon: number;
  estValue: number;
  markets: string[];
  comments: string;
  composition: { label: string; pct: number }[];
  createdAt: string;
  updatedAt: string;
}

/** Item do log de atividade (auditoria). */
export interface ActivityItem {
  id: string;
  kind: "criou" | "atualizou" | "conectou" | "encerrou" | "acessou";
  actor: string;
  target: string;
  at: string;
}

/** Item do changelog institucional exibido na tela Início. */
export interface ChangelogEntry {
  id: string;
  version: string;
  at: string;
  title: string;
  description: string;
}

/** Aviso importante do sistema exibido na tela Início. */
export interface SystemNotice {
  id: string;
  level: "info" | "warning";
  message: string;
}


export type TaskStatus = "aberta" | "em_andamento" | "concluida";

/** Tarefa interna de organização do ADM. */
export interface AdminTask {
  id: string;
  title: string;
  description?: string;
  assignee: string;
  /**
   * Nomes de gente da Equipe interna citada com "@" no texto da tarefa.
   * Quem é citado passa a ver a tarefa no próprio quadro, junto com o responsável.
   */
  mentions?: string[];
  status: TaskStatus;
  dueAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type EventType = "reuniao" | "evento";

/** Evento/reunião da Agenda do ADM. */
export interface AdminEvent {
  id: string;
  title: string;
  description?: string;
  type: EventType;
  attendees?: string[];
  startAt: string;
  endAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Suporte MOX — thread de atendimento entre um usuário e o ADM.
 * `from: "ai"` já existe no tipo pra a futura IA responder tickets sem precisar mexer no modelo depois.
 */
export type SupportMessageAuthor = "user" | "admin" | "ai";

export interface SupportMessage {
  id: string;
  from: SupportMessageAuthor;
  authorName: string;
  body: string;
  at: string;
}

export type SupportTicketStatus = "aberto" | "respondido" | "resolvido";

export interface SupportTicket {
  id: string;
  userEmail: string;
  userName: string;
  userRole: Role;
  subject: string;
  status: SupportTicketStatus;
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Rascunho de Nova Oportunidade — nasce sozinho quando a pessoa começa a preencher o
 * formulário e sai no meio do caminho. Fica em Projetos até ela terminar (reabre o
 * formulário com tudo preenchido) ou excluir. Guarda só o essencial do passo 1
 * (o suficiente pra reconhecer do que se trata), não o formulário inteiro.
 */
export interface AssetDraft {
  id: string;
  ownerId: string;
  title: string;
  kind?: ProductKind;
  details?: AssetDetails;
  family: MaterialFamily;
  company: string;
  contact: string;
  contactPhone?: string;
  volumeTon?: number;
  location?: string;
  country?: string;
  estValue?: number;
  description?: string;
  notes?: string;
  imageUrl?: string;
  projectId?: string;
  step: number;
  updatedAt: string;
}

/**
 * Pasta criada por quem usa pra agrupar os próprios ativos em Projetos. Cada conta vê só
 * as suas; o ADM tem as dele, que ele usa pra organizar a operação por cliente.
 */
export interface AssetFolder {
  id: string;
  /** Dono da pasta — cada conta enxerga só as próprias. */
  ownerId: string;
  name: string;
  /** Cor de destaque da pasta (hex), pra bater o olho e achar. */
  color: string;
  createdAt: string;
  updatedAt: string;
}

/** Card "Em breve" do Início — editável pelo ADM (hoje mostra a teaser da MIE, mas o texto é livre). */
export interface ComingSoonNote {
  title: string;
  description: string;
  updatedAt: string;
}

export type AlertKind = "bloqueio" | "personalizado";

/** Alerta que o ADM envia diretamente para um usuário/perfil específico (por e-mail). */
export interface UserAlert {
  id: string;
  targetEmail: string;
  targetName?: string;
  kind: AlertKind;
  message: string;
  read: boolean;
  createdAt: string;
}

/** Banner promocional/institucional — gerenciado pelo ADM, exibido em Início e/ou Mercado. */
export interface SystemBanner {
  id: string;
  title: string;
  description: string;
  /** Imagem do banner (base64, modo demo) — quando presente, ela é o protagonista visual do banner. */
  imageUrl?: string;
  ctaLabel?: string;
  ctaHref?: string;
  accent?: "lime" | "sky" | "violet" | "amber";
  /** Onde o banner aparece. */
  placement: "inicio" | "mercado";
  /** Ausente = visível pra todos os papéis. */
  roles?: Role[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Categoria do Mercado — a prateleira que agrupa famílias de material. Nasce com os
 * defaults do sistema (ver `marketCategories` em meta.ts) mas o ADM pode editar rótulo,
 * descrição, capa e famílias, ou criar categorias novas — por isso mora no store, não
 * só como constante.
 */
export interface MarketCategory {
  id: string;
  label: string;
  description: string;
  families: MaterialFamily[];
  /** Cor de destaque da prateleira — usada quando não há capa. */
  accent: string;
  /** Imagem de capa da categoria (base64, modo demo) — some, usa o degradê de acento. */
  coverImage?: string;
  createdAt: string;
  updatedAt: string;
}

/* ============================================================
   Avaliação pública de perfil
   ============================================================ */

/**
 * Bloco de conteúdo de uma avaliação. O texto é HTML sanitizado (negrito, itálico,
 * lista, link) e mídia entra como bloco próprio — assim a avaliação é um "post"
 * completo sem virar um editor de documento inteiro.
 */
export type ReviewBlock =
  | { id: string; type: "text"; html: string }
  | { id: string; type: "image"; url: string; caption?: string }
  | { id: string; type: "video"; url: string; caption?: string };

/**
 * Avaliação que uma conta escreve sobre outra (perfil ou empresa). Fica pública na
 * ficha de quem foi avaliado — é o mural de reputação da rede.
 *
 * `targetKind` separa avaliação de pessoa de avaliação de empresa: o `targetId` é o
 * id do perfil ou o id da `Company`, e as duas listas nunca se misturam.
 */
export interface ProfileReview {
  id: string;
  targetKind: "user" | "company";
  targetId: string;
  targetName: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string;
  /** 1 a 5 estrelas. */
  stars: number;
  /** Corpo da avaliação — texto formatado e mídia. */
  blocks: ReviewBlock[];
  /** Ativo que originou a avaliação, quando ela nasceu dentro de um ativo. */
  opportunityId?: string;
  opportunityTitle?: string;
  /** Resposta do avaliado — direito de réplica, pública junto da avaliação. */
  reply?: { body: string; at: string; authorName: string };
  /** IDs de quem marcou a avaliação como útil. */
  helpfulIds?: string[];
  /** ADM escondeu a avaliação (abuso) — some da ficha pública, o ADM continua vendo. */
  hidden?: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ============================================================
   Chat interno — comprador ↔ vendedor
   ============================================================ */

/** Mensagem de uma conversa. Mídia entra pelo mesmo caminho (base64, modo demo). */
export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  /** Anexo opcional — imagem, vídeo ou arquivo, guardado como data URL no modo demo. */
  attachment?: { kind: "image" | "video" | "file"; url: string; name: string };
  /** IDs de quem já leu — a conversa é 1:1, mas a lista deixa o ADM ler sem marcar. */
  readBy?: string[];
  at: string;
}

/**
 * Conversa 1:1 entre duas contas. Nasce de um ativo (botão "Falar com o vendedor")
 * ou direto do perfil. O ADM não participa: ele lê todas, sem entrar como membro.
 */
export interface Conversation {
  id: string;
  /** Exatamente dois participantes — o par que conversa. */
  participantIds: string[];
  /** Nome de cada participante no momento em que a conversa nasceu (fallback de exibição). */
  participantNames: Record<string, string>;
  /** Ativo que originou a conversa, quando houver. */
  opportunityId?: string;
  opportunityTitle?: string;
  /** Empresa que originou a conversa, quando ela nasceu de uma empresa. */
  companyId?: string;
  companyName?: string;
  /** Prévia da última mensagem — o que a lista de contatos mostra sem abrir a conversa. */
  lastMessage?: string;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Como UMA conta enxerga UM contato: o apelido que ela deu e as etiquetas que ela
 * criou. É privado de quem escreveu — o outro lado nunca vê o apelido nem as etiquetas.
 */
export interface ContactSettings {
  /** Dono das anotações. */
  ownerId: string;
  /** Contato anotado. */
  contactId: string;
  /** Apelido — substitui o nome real na lista e no topo da conversa. */
  nickname?: string;
  /** Etiquetas livres criadas por quem anota. */
  tags?: string[];
  /** Conversa fixada no topo da lista. */
  pinned?: boolean;
  updatedAt: string;
}
