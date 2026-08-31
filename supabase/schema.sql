-- ============================================================
--  MOX — Schema Postgres + Row Level Security (RLS)
--
--  IMPORTANTE — onde rodar este arquivo:
--  Este schema usa `auth.users`, `auth.uid()` e `auth.role()`, que só
--  existem em um banco Postgres com o Supabase Auth habilitado (projeto
--  Supabase "de verdade" — grátis, pode ficar em qualquer região).
--  Ele NÃO roda como está num Postgres genérico do Railway (Railway
--  Database), porque lá não existe o schema `auth`.
--
--  Caminho recomendado (o app já está pronto para isso, zero código extra):
--    1) Crie um projeto grátis em supabase.com → SQL Editor → cole este
--       arquivo inteiro → Run.
--    2) Configure Google OAuth em Authentication → Providers → Google
--       (Client ID/Secret do Google Cloud Console) — ver DEPLOY.md.
--    3) No Railway, hospede só o app Next.js e aponte as env vars
--       NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY para
--       esse projeto Supabase. Veja DEPLOY.md para o passo a passo completo.
--
--  Tudo aqui foi pensado para NÃO ter furo de acesso:
--  cada linha só é visível/editável por quem tem direito.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- TIPOS ----------
do $$ begin
  create type user_role as enum ('buyer','seller','admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type lead_stage as enum
    ('novo','caracterizacao','qualificado','conectado','negociacao','fechado','perdido');
exception when duplicate_object then null; end $$;

do $$ begin
  create type profile_visibility as enum ('public','private');
exception when duplicate_object then null; end $$;

do $$ begin
  create type alert_kind as enum ('bloqueio','personalizado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type seller_application_status as enum ('pendente','aprovado','recusado');
exception when duplicate_object then null; end $$;

-- ---------- FUNÇÃO utilitária: updated_at ----------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ============================================================
--  PERFIS  (1:1 com auth.users)
-- ============================================================
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  name          text not null default '',
  email         text not null,
  role          user_role not null default 'buyer',
  enabled_roles user_role[] not null default array['buyer']::user_role[],
  company       text,
  position      text,
  country       text default 'Brasil',
  phone         text,
  bio           text,
  avatar_url    text,
  visibility    profile_visibility not null default 'public',
  seller_verified boolean not null default false,
  -- Status de acesso controlado pelo ADM: ativo | bloqueado | suspenso | teste | inativo.
  -- Só 'ativo' navega no sistema; os demais caem na tela de bloqueio.
  status        text not null default 'ativo',
  -- Respondeu o mini-formulário de boas-vindas? Enquanto false, ele aparece no lugar do app.
  onboarded     boolean not null default false,
  -- O que a conta procura (material/ativo) — respondido no mini-formulário.
  interest      text,
  -- Empresa (conta) vinculada — criada no onboarding, aparece no Banco das Empresas.
  company_id    uuid,
  -- Declarou que não tem empresa? Então usa o MOX como pessoa física.
  no_company    boolean not null default false,
  -- Avaliação pública do perfil (0-5) — perfis com poucas estrelas aparecem em vermelho no app.
  rating_avg    numeric not null default 0,
  rating_count  int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Para bancos que já rodaram uma versão anterior deste schema (create table if not exists
-- não adiciona colunas novas em tabela existente).
alter table public.profiles add column if not exists status text not null default 'ativo';

-- Mini-formulário pós-cadastro (empresa, interesse, idioma, foto): sem estas colunas o
-- "já respondeu" vivia só no navegador e o formulário voltava a cada login.
alter table public.profiles add column if not exists onboarded boolean not null default false;
alter table public.profiles add column if not exists interest text;
-- Empresa (conta) vinculada ao usuário — criada no onboarding e listada no Banco das Empresas.
alter table public.profiles add column if not exists company_id uuid;
-- Conta que declarou não ter empresa (usa o MOX como pessoa física).
alter table public.profiles add column if not exists no_company boolean not null default false;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated
  before update on public.profiles
  for each row execute function set_updated_at();

-- Função "sou admin?" com SECURITY DEFINER evita recursão de RLS.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- Cria o perfil automaticamente quando um usuário se registra.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
--  TABELAS DE DOMÍNIO
-- ============================================================
create table if not exists public.companies (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  type         text not null default 'comprador',
  status       text not null default 'validacao',
  -- Status de conta/pagamento — independente do status de verificação acima.
  -- 'teste' = pendente de aprovação do ADM (rótulo exibido é "Pendente").
  account_status text not null default 'teste',
  is_network_admin boolean not null default false,
  country      text,
  city         text,
  families     text[] not null default '{}',
  capacity_ton_year numeric not null default 0,
  access_granted boolean not null default false,
  contact_name text,
  contact_email text,
  rating       numeric not null default 0,
  deals_count  int not null default 0,
  -- Plano comercial: 'standard' | 'inteligencia' | 'max'.
  plan         text not null default 'standard',
  -- Override manual do ADM sobre o default do plano: { pages?: string[], tools?: string[] }.
  -- Ausente/null = usa o default do plano inteiro (ver PLAN_TOOLS no app).
  permissions  jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
drop trigger if exists trg_companies_updated on public.companies;
create trigger trg_companies_updated before update on public.companies
  for each row execute function set_updated_at();

-- Login/usuário vinculado à conta (empresa) — a aba "Equipe" em Banco das Empresas.
create table if not exists public.team_members (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  name         text not null,
  email        text not null,
  role         text,                                  -- cargo, texto livre
  is_owner     boolean not null default false,         -- conta principal da empresa
  created_at   timestamptz not null default now()
);

-- Cliente da empresa (não é conta MOX — quem a empresa atende/negocia).
-- A aba "Clientes" em Banco das Empresas, com perfil individual e "Analisar perfil".
create table if not exists public.clients (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  name         text not null,
  email        text,
  phone        text,
  segment      text,
  notes        text,
  created_at   timestamptz not null default now()
);

create table if not exists public.projects (
  id           text primary key,                       -- ID legível: MOX-{ano}-{seq}, ex. MOX-2026-0001
  owner_id     uuid references public.profiles(id) on delete set null,
  name         text not null,
  family       text not null,
  description  text,
  status       text not null default 'ativo',
  total_volume_ton numeric not null default 0,
  est_value    numeric not null default 0,
  progress     int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
drop trigger if exists trg_projects_updated on public.projects;
create trigger trg_projects_updated before update on public.projects
  for each row execute function set_updated_at();

create table if not exists public.opportunities (
  id           text primary key,                       -- OPP-XXXX
  owner_id     uuid references public.profiles(id) on delete set null,
  project_id   text references public.projects(id) on delete set null,
  title        text not null,
  family       text not null,
  volume_ton   numeric not null default 0,
  location     text,
  country      text,
  stage        lead_stage not null default 'novo',
  quality_score int not null default 0,
  est_value    numeric not null default 0,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
drop trigger if exists trg_opps_updated on public.opportunities;
create trigger trg_opps_updated before update on public.opportunities
  for each row execute function set_updated_at();

create table if not exists public.deals (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid references public.companies(id) on delete set null,
  opportunity_id text references public.opportunities(id) on delete set null,
  project_id   text references public.projects(id) on delete set null,
  owner_id     uuid references public.profiles(id) on delete set null,
  stage        lead_stage not null default 'novo',
  value        numeric not null default 0,
  next_action  text,
  next_action_at timestamptz,
  tags         text[] not null default '{}',
  -- Nome de quem fez a última atualização (movimentação de estágio ou edição) — texto livre, não FK.
  updated_by   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
drop trigger if exists trg_deals_updated on public.deals;
create trigger trg_deals_updated before update on public.deals
  for each row execute function set_updated_at();

-- Registro técnico de caracterização (Módulo 4 do blueprint) — CRUD do ADM.
create table if not exists public.characterizations (
  id           text primary key,                       -- ID legível: CH-XXXX
  project_id   text references public.projects(id) on delete set null,
  material     text not null,
  family       text not null,
  subcomponents text,
  purity_pct   numeric not null default 0,
  contamination text,
  weight_ton   numeric not null default 0,
  est_value    numeric not null default 0,
  markets      text[] not null default '{}',
  comments     text,
  composition  jsonb not null default '[]',             -- [{ label, pct }]
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
drop trigger if exists trg_characterizations_updated on public.characterizations;
create trigger trg_characterizations_updated before update on public.characterizations
  for each row execute function set_updated_at();

-- Tarefa interna de organização do ADM.
create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  assignee     text not null,
  status       text not null default 'aberta',          -- aberta | em_andamento | concluida
  due_at       timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
drop trigger if exists trg_tasks_updated on public.tasks;
create trigger trg_tasks_updated before update on public.tasks
  for each row execute function set_updated_at();

-- Evento/reunião da Agenda do ADM.
create table if not exists public.events (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  type         text not null default 'reuniao',         -- reuniao | evento
  attendees    text[] not null default '{}',
  start_at     timestamptz not null,
  end_at       timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
drop trigger if exists trg_events_updated on public.events;
create trigger trg_events_updated before update on public.events
  for each row execute function set_updated_at();

create table if not exists public.closures (
  id           uuid primary key default gen_random_uuid(),
  company_name text not null,
  reason       text not null,
  outcome      text not null,
  final_value  numeric,
  material_ton numeric,
  destination_verified boolean not null default false,
  summary      text,
  closed_by    uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table if not exists public.market_insights (
  family       text primary key,
  ref_price_usd_ton numeric not null default 0,
  trend_pct    numeric not null default 0,
  recoverable_pct int not null default 0,
  buyers_mapped int not null default 0,
  volume_analyzed_ton numeric not null default 0,
  composition  jsonb not null default '[]',
  updated_at   timestamptz not null default now()
);

create table if not exists public.activity_log (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null,
  actor_id     uuid references public.profiles(id) on delete set null,
  actor_name   text,
  target       text,
  created_at   timestamptz not null default now()
);

-- Pedido de um comprador para virar vendedor (5 perguntas essenciais) — aguarda aprovação do ADM.
create table if not exists public.seller_applications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles(id) on delete cascade,
  user_email    text not null,
  user_name     text not null,
  company_name  text not null,
  segment       text not null,
  volume        text not null,
  experience    text not null,
  motivation    text not null,
  status        seller_application_status not null default 'pendente',
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz
);

-- Alerta que o ADM envia diretamente para o e-mail de um usuário (bloqueio ou aviso personalizado).
create table if not exists public.user_alerts (
  id            uuid primary key default gen_random_uuid(),
  target_email  text not null,
  target_name   text,
  kind          alert_kind not null default 'personalizado',
  message       text not null,
  read          boolean not null default false,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);

-- Notificações do sino da navbar (sistema, movimentações, overdue, eventos, alertas de admin).
create table if not exists public.notifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles(id) on delete cascade,
  kind          text not null default 'system',      -- move | create | delete | overdue | system | event | admin
  message       text not null,
  read          boolean not null default false,
  ref_id        text,
  created_at    timestamptz not null default now()
);

-- Novidades/changelog exibido no Início — CRUD só do ADM.
create table if not exists public.changelog (
  id            uuid primary key default gen_random_uuid(),
  version       text not null default 'V1.0',
  title         text not null,
  description   text not null,
  created_by    uuid references public.profiles(id) on delete set null,
  at            timestamptz not null default now()
);

-- Avisos do sistema exibidos no Início (ex.: "ambiente em demonstração").
create table if not exists public.system_notices (
  id            uuid primary key default gen_random_uuid(),
  level         text not null default 'info',        -- info | warning
  message       text not null,
  created_at    timestamptz not null default now()
);

-- Tópicos de ajuda exibidos no Início.
create table if not exists public.help_topics (
  id            uuid primary key default gen_random_uuid(),
  icon          text not null default 'book',
  title         text not null,
  description   text not null,
  created_at    timestamptz not null default now()
);

-- Banners promocionais/institucionais do Início e/ou Mercado, opcionalmente restritos por papel.
-- Hoje só a imagem é exibida ao usuário final (título/descrição ficam de apoio interno pro ADM).
create table if not exists public.banners (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text not null,
  image_url     text,
  cta_label     text,
  cta_href      text,
  accent        text default 'lime',                 -- lime | sky | violet | amber
  placement     text not null default 'inicio',       -- inicio | mercado
  roles         user_role[],                          -- null = visível a todos os papéis
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists trg_banners_updated on public.banners;
create trigger trg_banners_updated
  before update on public.banners
  for each row execute function set_updated_at();

-- ============================================================
--  SUPORTE MOX — thread de atendimento usuário ⇄ ADM
--  (from: 'ai' já suportado pra uma futura IA responder tickets)
-- ============================================================
create table if not exists public.support_tickets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles(id) on delete cascade,
  user_email    text not null,
  user_name     text not null,
  user_role     user_role not null default 'buyer',
  subject       text not null,
  status        text not null default 'aberto',        -- aberto | respondido | resolvido
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists trg_support_tickets_updated on public.support_tickets;
create trigger trg_support_tickets_updated
  before update on public.support_tickets
  for each row execute function set_updated_at();

create table if not exists public.support_messages (
  id            uuid primary key default gen_random_uuid(),
  ticket_id     uuid not null references public.support_tickets(id) on delete cascade,
  from_author   text not null default 'user',           -- user | admin | ai
  author_name   text not null,
  body          text not null,
  at            timestamptz not null default now()
);

-- Card "Em breve" do Início (hoje mostra a teaser da MIE) — linha única, editável pelo ADM.
create table if not exists public.coming_soon (
  id            boolean primary key default true check (id),
  title         text not null default 'MIE',
  description   text not null default '',
  updated_at    timestamptz not null default now()
);
insert into public.coming_soon (id) values (true) on conflict (id) do nothing;

-- ============================================================
--  RLS — LIGADO EM TUDO (nada é público por padrão)
-- ============================================================
alter table public.profiles        enable row level security;
alter table public.companies       enable row level security;
alter table public.team_members    enable row level security;
alter table public.clients         enable row level security;
alter table public.projects        enable row level security;
alter table public.opportunities   enable row level security;
alter table public.deals           enable row level security;
alter table public.characterizations enable row level security;
alter table public.closures        enable row level security;
alter table public.market_insights enable row level security;
alter table public.tasks           enable row level security;
alter table public.events          enable row level security;
alter table public.activity_log    enable row level security;
alter table public.seller_applications enable row level security;
alter table public.user_alerts     enable row level security;
alter table public.notifications   enable row level security;
alter table public.changelog       enable row level security;
alter table public.system_notices  enable row level security;
alter table public.help_topics     enable row level security;
alter table public.banners         enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.coming_soon     enable row level security;

-- ---------- PROFILES ----------
drop policy if exists "perfil: leio o meu, o público, ou sou admin" on public.profiles;
create policy "perfil: leio o meu, o público, ou sou admin"
  on public.profiles for select using (
    id = auth.uid() or visibility = 'public' or public.is_admin()
  );
drop policy if exists "perfil: só edito o meu (ou admin)" on public.profiles;
create policy "perfil: só edito o meu (ou admin)"
  on public.profiles for update using (id = auth.uid() or public.is_admin());

-- ---------- COMPANIES (rede: leitura autenticada; escrita só admin) ----------
drop policy if exists "empresas: leitura autenticada" on public.companies;
create policy "empresas: leitura autenticada"
  on public.companies for select using (auth.role() = 'authenticated');
drop policy if exists "empresas: escrita só admin" on public.companies;
create policy "empresas: escrita só admin"
  on public.companies for all using (public.is_admin()) with check (public.is_admin());

-- ---------- TEAM_MEMBERS / CLIENTS (Banco das Empresas: leitura autenticada; escrita só admin) ----------
drop policy if exists "equipe: leitura autenticada" on public.team_members;
create policy "equipe: leitura autenticada"
  on public.team_members for select using (auth.role() = 'authenticated');
drop policy if exists "equipe: escrita só admin" on public.team_members;
create policy "equipe: escrita só admin"
  on public.team_members for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "clientes: leitura autenticada" on public.clients;
create policy "clientes: leitura autenticada"
  on public.clients for select using (auth.role() = 'authenticated');
drop policy if exists "clientes: escrita só admin" on public.clients;
create policy "clientes: escrita só admin"
  on public.clients for all using (public.is_admin()) with check (public.is_admin());

-- ---------- PROJECTS ----------
drop policy if exists "projetos: dono ou admin lê" on public.projects;
create policy "projetos: dono ou admin lê"
  on public.projects for select using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "projetos: dono cria" on public.projects;
create policy "projetos: dono cria"
  on public.projects for insert with check (owner_id = auth.uid() or public.is_admin());
drop policy if exists "projetos: dono/admin edita" on public.projects;
create policy "projetos: dono/admin edita"
  on public.projects for update using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "projetos: dono/admin remove" on public.projects;
create policy "projetos: dono/admin remove"
  on public.projects for delete using (owner_id = auth.uid() or public.is_admin());

-- ---------- OPPORTUNITIES ----------
drop policy if exists "oportunidades: dono ou admin lê" on public.opportunities;
create policy "oportunidades: dono ou admin lê"
  on public.opportunities for select using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "oportunidades: dono cria" on public.opportunities;
create policy "oportunidades: dono cria"
  on public.opportunities for insert with check (owner_id = auth.uid() or public.is_admin());
drop policy if exists "oportunidades: dono/admin edita" on public.opportunities;
create policy "oportunidades: dono/admin edita"
  on public.opportunities for update using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "oportunidades: dono/admin remove" on public.opportunities;
create policy "oportunidades: dono/admin remove"
  on public.opportunities for delete using (owner_id = auth.uid() or public.is_admin());

-- ---------- DEALS (comercial: dono ou admin) ----------
drop policy if exists "deals: dono ou admin" on public.deals;
create policy "deals: dono ou admin"
  on public.deals for all
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- ---------- CHARACTERIZATIONS (leitura autenticada; escrita só admin) ----------
drop policy if exists "caracterizações: leitura autenticada" on public.characterizations;
create policy "caracterizações: leitura autenticada"
  on public.characterizations for select using (auth.role() = 'authenticated');
drop policy if exists "caracterizações: escrita só admin" on public.characterizations;
create policy "caracterizações: escrita só admin"
  on public.characterizations for all using (public.is_admin()) with check (public.is_admin());

-- ---------- CLOSURES / INSIGHTS / LOG ----------
drop policy if exists "encerramentos: só admin" on public.closures;
create policy "encerramentos: só admin"
  on public.closures for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "insights: leitura autenticada" on public.market_insights;
create policy "insights: leitura autenticada"
  on public.market_insights for select using (auth.role() = 'authenticated');
drop policy if exists "insights: escrita só admin" on public.market_insights;
create policy "insights: escrita só admin"
  on public.market_insights for all using (public.is_admin()) with check (public.is_admin());

-- ---------- TASKS / EVENTS (organização interna do ADM — só admin) ----------
drop policy if exists "tarefas: só admin" on public.tasks;
create policy "tarefas: só admin"
  on public.tasks for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "agenda: só admin" on public.events;
create policy "agenda: só admin"
  on public.events for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "log: leitura própria ou admin" on public.activity_log;
create policy "log: leitura própria ou admin"
  on public.activity_log for select using (actor_id = auth.uid() or public.is_admin());
drop policy if exists "log: qualquer autenticado registra" on public.activity_log;
create policy "log: qualquer autenticado registra"
  on public.activity_log for insert with check (auth.role() = 'authenticated');

-- ---------- SELLER_APPLICATIONS (o próprio pedido, ou admin) ----------
drop policy if exists "pedidos de vendedor: dono ou admin lê" on public.seller_applications;
create policy "pedidos de vendedor: dono ou admin lê"
  on public.seller_applications for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "pedidos de vendedor: qualquer autenticado cria o seu" on public.seller_applications;
create policy "pedidos de vendedor: qualquer autenticado cria o seu"
  on public.seller_applications for insert with check (user_id = auth.uid());
drop policy if exists "pedidos de vendedor: só admin aprova/recusa" on public.seller_applications;
create policy "pedidos de vendedor: só admin aprova/recusa"
  on public.seller_applications for update using (public.is_admin());
drop policy if exists "pedidos de vendedor: só admin remove" on public.seller_applications;
create policy "pedidos de vendedor: só admin remove"
  on public.seller_applications for delete using (public.is_admin());

-- ---------- USER_ALERTS (alvo lê o seu; só admin cria/gerencia) ----------
drop policy if exists "alertas: alvo lê o seu ou admin" on public.user_alerts;
create policy "alertas: alvo lê o seu ou admin"
  on public.user_alerts for select using (
    target_email = (select email from public.profiles where id = auth.uid()) or public.is_admin()
  );
drop policy if exists "alertas: alvo marca como lido, admin tudo" on public.user_alerts;
create policy "alertas: alvo marca como lido, admin tudo"
  on public.user_alerts for update using (
    target_email = (select email from public.profiles where id = auth.uid()) or public.is_admin()
  );
drop policy if exists "alertas: só admin cria" on public.user_alerts;
create policy "alertas: só admin cria"
  on public.user_alerts for insert with check (public.is_admin());
drop policy if exists "alertas: só admin remove" on public.user_alerts;
create policy "alertas: só admin remove"
  on public.user_alerts for delete using (public.is_admin());

-- ---------- NOTIFICATIONS (só o dono) ----------
drop policy if exists "notificações: só o dono lê/gerencia" on public.notifications;
create policy "notificações: só o dono lê/gerencia"
  on public.notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- CHANGELOG / SYSTEM_NOTICES / HELP_TOPICS / BANNERS (leitura autenticada; escrita só admin) ----------
drop policy if exists "changelog: leitura autenticada" on public.changelog;
create policy "changelog: leitura autenticada"
  on public.changelog for select using (auth.role() = 'authenticated');
drop policy if exists "changelog: escrita só admin" on public.changelog;
create policy "changelog: escrita só admin"
  on public.changelog for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "avisos: leitura autenticada" on public.system_notices;
create policy "avisos: leitura autenticada"
  on public.system_notices for select using (auth.role() = 'authenticated');
drop policy if exists "avisos: escrita só admin" on public.system_notices;
create policy "avisos: escrita só admin"
  on public.system_notices for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ajuda: leitura autenticada" on public.help_topics;
create policy "ajuda: leitura autenticada"
  on public.help_topics for select using (auth.role() = 'authenticated');
drop policy if exists "ajuda: escrita só admin" on public.help_topics;
create policy "ajuda: escrita só admin"
  on public.help_topics for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "banners: leitura autenticada" on public.banners;
create policy "banners: leitura autenticada"
  on public.banners for select using (auth.role() = 'authenticated');
drop policy if exists "banners: escrita só admin" on public.banners;
create policy "banners: escrita só admin"
  on public.banners for all using (public.is_admin()) with check (public.is_admin());

-- ---------- SUPORTE (dono da thread ou admin) ----------
drop policy if exists "suporte tickets: dono ou admin lê" on public.support_tickets;
create policy "suporte tickets: dono ou admin lê"
  on public.support_tickets for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "suporte tickets: qualquer autenticado abre o seu" on public.support_tickets;
create policy "suporte tickets: qualquer autenticado abre o seu"
  on public.support_tickets for insert with check (user_id = auth.uid());
drop policy if exists "suporte tickets: dono ou admin atualiza" on public.support_tickets;
create policy "suporte tickets: dono ou admin atualiza"
  on public.support_tickets for update using (user_id = auth.uid() or public.is_admin());
drop policy if exists "suporte tickets: só admin remove" on public.support_tickets;
create policy "suporte tickets: só admin remove"
  on public.support_tickets for delete using (public.is_admin());

drop policy if exists "suporte mensagens: dono do ticket ou admin lê" on public.support_messages;
create policy "suporte mensagens: dono do ticket ou admin lê"
  on public.support_messages for select using (
    exists (select 1 from public.support_tickets tk where tk.id = ticket_id and (tk.user_id = auth.uid() or public.is_admin()))
  );
drop policy if exists "suporte mensagens: dono do ticket ou admin escreve" on public.support_messages;
create policy "suporte mensagens: dono do ticket ou admin escreve"
  on public.support_messages for insert with check (
    exists (select 1 from public.support_tickets tk where tk.id = ticket_id and (tk.user_id = auth.uid() or public.is_admin()))
  );
drop policy if exists "suporte mensagens: só admin remove" on public.support_messages;
create policy "suporte mensagens: só admin remove"
  on public.support_messages for delete using (public.is_admin());

-- ---------- COMING_SOON (leitura autenticada; escrita só admin) ----------
drop policy if exists "em breve: leitura autenticada" on public.coming_soon;
create policy "em breve: leitura autenticada"
  on public.coming_soon for select using (auth.role() = 'authenticated');
drop policy if exists "em breve: escrita só admin" on public.coming_soon;
create policy "em breve: escrita só admin"
  on public.coming_soon for update using (public.is_admin());

-- ============================================================
--  ÍNDICES
-- ============================================================
create index if not exists idx_opps_owner on public.opportunities(owner_id);
create index if not exists idx_opps_stage on public.opportunities(stage);
create index if not exists idx_projects_owner on public.projects(owner_id);
create index if not exists idx_deals_owner on public.deals(owner_id);
create index if not exists idx_companies_status on public.companies(status);
create index if not exists idx_companies_account_status on public.companies(account_status);
create index if not exists idx_team_members_company on public.team_members(company_id);
create index if not exists idx_clients_company on public.clients(company_id);
create index if not exists idx_characterizations_project on public.characterizations(project_id);
create index if not exists idx_tasks_status on public.tasks(status);
create index if not exists idx_events_start on public.events(start_at);
create index if not exists idx_seller_apps_status on public.seller_applications(status);
create index if not exists idx_seller_apps_email on public.seller_applications(user_email);
create index if not exists idx_user_alerts_target on public.user_alerts(target_email);
create index if not exists idx_notifications_user on public.notifications(user_id);
create index if not exists idx_changelog_at on public.changelog(at desc);
create index if not exists idx_banners_placement on public.banners(placement);
create index if not exists idx_support_tickets_user on public.support_tickets(user_id);
create index if not exists idx_support_tickets_status on public.support_tickets(status);
create index if not exists idx_support_messages_ticket on public.support_messages(ticket_id);

-- ============================================================
--  AVALIAÇÕES PÚBLICAS DE PERFIL/EMPRESA
--  O mural de reputação da rede: uma conta escreve sobre outra e o texto
--  fica visível pra quem abrir a ficha. Por isso a leitura é aberta a
--  qualquer autenticado — o que não é aberto é ESCREVER no lugar dos outros.
-- ============================================================
create table if not exists public.profile_reviews (
  id            uuid primary key default gen_random_uuid(),
  target_kind   text not null check (target_kind in ('user','company')),
  -- Sem FK: o alvo é um profile OU uma company, dependendo de target_kind.
  target_id     uuid not null,
  target_name   text not null,
  author_id     uuid not null references public.profiles(id) on delete cascade,
  author_name   text not null,
  author_avatar_url text,
  stars         smallint not null check (stars between 1 and 5),
  -- Blocos do corpo (texto formatado + mídia), no mesmo formato do app.
  blocks        jsonb not null default '[]'::jsonb,
  opportunity_id text,
  opportunity_title text,
  reply         jsonb,
  helpful_ids   uuid[] not null default '{}',
  hidden        boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- Uma avaliação por autor por alvo: escrever de novo é editar, não empilhar.
  unique (author_id, target_kind, target_id)
);

drop trigger if exists trg_profile_reviews_updated on public.profile_reviews;
create trigger trg_profile_reviews_updated
  before update on public.profile_reviews
  for each row execute function set_updated_at();

alter table public.profile_reviews enable row level security;

drop policy if exists "avaliações: leitura autenticada" on public.profile_reviews;
create policy "avaliações: leitura autenticada"
  on public.profile_reviews for select using (
    -- Avaliação oculta pelo ADM some da rede, mas o autor e o ADM continuam vendo.
    auth.role() = 'authenticated' and (not hidden or author_id = auth.uid() or public.is_admin())
  );

drop policy if exists "avaliações: escreve em nome próprio" on public.profile_reviews;
create policy "avaliações: escreve em nome próprio"
  on public.profile_reviews for insert with check (
    -- Ninguém avalia como outra pessoa, e ninguém avalia a si mesmo.
    author_id = auth.uid() and not (target_kind = 'user' and target_id = auth.uid())
  );

drop policy if exists "avaliações: autor edita, avaliado responde, admin modera" on public.profile_reviews;
create policy "avaliações: autor edita, avaliado responde, admin modera"
  on public.profile_reviews for update using (
    author_id = auth.uid()
    or public.is_admin()
    -- O avaliado alcança a linha pra publicar a resposta pública.
    or (target_kind = 'user' and target_id = auth.uid())
  );

drop policy if exists "avaliações: autor ou admin remove" on public.profile_reviews;
create policy "avaliações: autor ou admin remove"
  on public.profile_reviews for delete using (author_id = auth.uid() or public.is_admin());

-- ============================================================
--  CHAT INTERNO — comprador ↔ vendedor
--  Conversa 1:1. Quem participa lê e escreve; o ADM lê tudo (fiscalização)
--  mas não escreve em nome de ninguém — a policy de insert exige que o
--  remetente seja a própria conta autenticada.
-- ============================================================
create table if not exists public.conversations (
  id              uuid primary key default gen_random_uuid(),
  participant_ids uuid[] not null,
  participant_names jsonb not null default '{}'::jsonb,
  opportunity_id  text,
  opportunity_title text,
  company_id      uuid references public.companies(id) on delete set null,
  company_name    text,
  last_message    text,
  last_message_at timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Exatamente duas pontas: o modelo do app é 1:1.
  constraint conversations_pair check (array_length(participant_ids, 1) = 2)
);

drop trigger if exists trg_conversations_updated on public.conversations;
create trigger trg_conversations_updated
  before update on public.conversations
  for each row execute function set_updated_at();

alter table public.conversations enable row level security;

drop policy if exists "conversas: participante ou admin lê" on public.conversations;
create policy "conversas: participante ou admin lê"
  on public.conversations for select using (
    auth.uid() = any(participant_ids) or public.is_admin()
  );

drop policy if exists "conversas: só cria conversa da qual participa" on public.conversations;
create policy "conversas: só cria conversa da qual participa"
  on public.conversations for insert with check (auth.uid() = any(participant_ids));

drop policy if exists "conversas: participante atualiza" on public.conversations;
create policy "conversas: participante atualiza"
  on public.conversations for update using (
    auth.uid() = any(participant_ids) or public.is_admin()
  );

drop policy if exists "conversas: participante ou admin remove" on public.conversations;
create policy "conversas: participante ou admin remove"
  on public.conversations for delete using (
    auth.uid() = any(participant_ids) or public.is_admin()
  );

create table if not exists public.chat_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id) on delete cascade,
  sender_name     text not null,
  body            text not null default '',
  attachment      jsonb,
  read_by         uuid[] not null default '{}',
  at              timestamptz not null default now()
);

alter table public.chat_messages enable row level security;

drop policy if exists "mensagens: participante ou admin lê" on public.chat_messages;
create policy "mensagens: participante ou admin lê"
  on public.chat_messages for select using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (auth.uid() = any(c.participant_ids) or public.is_admin())
    )
  );

drop policy if exists "mensagens: escreve em nome próprio, na própria conversa" on public.chat_messages;
create policy "mensagens: escreve em nome próprio, na própria conversa"
  on public.chat_messages for insert with check (
    -- O ADM lê tudo, mas não fala pelos outros: aqui não há exceção de admin.
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() = any(c.participant_ids)
    )
  );

drop policy if exists "mensagens: participante marca como lida" on public.chat_messages;
create policy "mensagens: participante marca como lida"
  on public.chat_messages for update using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() = any(c.participant_ids)
    )
  );

drop policy if exists "mensagens: remetente ou admin remove" on public.chat_messages;
create policy "mensagens: remetente ou admin remove"
  on public.chat_messages for delete using (sender_id = auth.uid() or public.is_admin());

-- ============================================================
--  APELIDOS E ETIQUETAS DE CONTATO
--  Anotação privada de quem escreve: o apelido que você deu a alguém não
--  é visível nem pro contato, nem pro ADM. Por isso, aqui, nem is_admin()
--  abre a porta — é a única tabela do schema com esse grau de reserva.
-- ============================================================
create table if not exists public.contact_settings (
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  contact_id  uuid not null references public.profiles(id) on delete cascade,
  nickname    text,
  tags        text[] not null default '{}',
  pinned      boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (owner_id, contact_id)
);

drop trigger if exists trg_contact_settings_updated on public.contact_settings;
create trigger trg_contact_settings_updated
  before update on public.contact_settings
  for each row execute function set_updated_at();

alter table public.contact_settings enable row level security;

drop policy if exists "contatos: só o dono lê" on public.contact_settings;
create policy "contatos: só o dono lê"
  on public.contact_settings for select using (owner_id = auth.uid());
drop policy if exists "contatos: só o dono cria" on public.contact_settings;
create policy "contatos: só o dono cria"
  on public.contact_settings for insert with check (owner_id = auth.uid());
drop policy if exists "contatos: só o dono edita" on public.contact_settings;
create policy "contatos: só o dono edita"
  on public.contact_settings for update using (owner_id = auth.uid());
drop policy if exists "contatos: só o dono remove" on public.contact_settings;
create policy "contatos: só o dono remove"
  on public.contact_settings for delete using (owner_id = auth.uid());

-- ---------- ÍNDICES DAS TABELAS NOVAS ----------
create index if not exists idx_reviews_target on public.profile_reviews(target_kind, target_id);
create index if not exists idx_reviews_author on public.profile_reviews(author_id);
create index if not exists idx_reviews_created on public.profile_reviews(created_at desc);
create index if not exists idx_conversations_participants on public.conversations using gin(participant_ids);
create index if not exists idx_conversations_last_msg on public.conversations(last_message_at desc);
create index if not exists idx_chat_messages_conversation on public.chat_messages(conversation_id, at);
create index if not exists idx_contact_settings_owner on public.contact_settings(owner_id);
