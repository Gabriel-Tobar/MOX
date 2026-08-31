"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useNotifications } from "@/lib/notifications";
import {
  Menu,
  Search,
  ChevronDown,
  LogOut,
  User,
  Settings,
  ShieldCheck,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  FolderKanban,
  Building2,
  UserRound,
  MessageCircle,
} from "lucide-react";
import { Avatar, Badge } from "@/components/ui";
import { NotificationsPanel } from "@/components/notifications-panel";
import { PublicProfileModal } from "@/components/public-profile-modal";
import { PublicCompanyModal } from "@/components/public-company-modal";
import { FamilyIcon } from "@/components/family-icon";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { useNetworkPeople } from "@/lib/people";
import { navItems } from "@/lib/nav";
import { planMeta } from "@/lib/meta";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Company } from "@/lib/types";
import { cn } from "@/lib/utils";

function useClickOutside(cb: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) cbRef.current();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);
  return ref;
}

/**
 * Busca global do sistema (topbar) — cruza oportunidades, projetos e empresas.
 * O ícone de estrela é o espaço reservado pra IA futura: por ora só mostra o aviso
 * "em breve" no rodapé do painel, sem fabricar recomendação nenhuma.
 */
function GlobalSearch() {
  const { t } = useI18n();
  const router = useRouter();
  const { opportunities, projects, companies } = useData();
  const people = useNetworkPeople();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  /** Ficha aberta a partir de um resultado — perfil de pessoa ou de empresa. */
  const [profileOf, setProfileOf] = useState<{ id: string; name: string } | null>(null);
  const [companyOf, setCompanyOf] = useState<Company | null>(null);
  const ref = useClickOutside(() => setOpen(false));

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return { opportunities: [], projects: [], companies: [], people: [] };
    return {
      opportunities: opportunities.filter((o) => o.title.toLowerCase().includes(query)).slice(0, 4),
      projects: projects.filter((p) => p.name.toLowerCase().includes(query) || p.id.toLowerCase().includes(query)).slice(0, 4),
      companies: companies.filter((c) => c.name.toLowerCase().includes(query)).slice(0, 4),
      people: people
        .filter((p) => p.name.toLowerCase().includes(query) || (p.company ?? "").toLowerCase().includes(query))
        .slice(0, 4),
    };
  }, [q, opportunities, projects, companies, people]);

  const hasResults =
    results.opportunities.length > 0 ||
    results.projects.length > 0 ||
    results.companies.length > 0 ||
    results.people.length > 0;

  function go(href: string) {
    router.push(href);
    setOpen(false);
    setQ("");
  }

  /** Abre a ficha sem sair da página — a avaliação e o chat estão dentro dela. */
  function openProfile(person: { id: string; name: string }) {
    setProfileOf(person);
    setOpen(false);
    setQ("");
  }

  function openCompany(company: Company) {
    setCompanyOf(company);
    setOpen(false);
    setQ("");
  }

  return (
    <div className="relative" ref={ref}>
      <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 transition-colors focus-within:border-lime/40">
        <Search className="h-4 w-4 shrink-0 text-dim" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={t("common.search")}
          className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
        />
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-dim" aria-hidden />
      </div>

      <AnimatePresence>
        {open && q.trim() && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-full z-40 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-line-2 bg-surface-2 p-2 shadow-card"
          >
            {!hasResults ? (
              <p className="px-3 py-4 text-center text-[0.8rem] text-dim">{t("search.empty")}</p>
            ) : (
              <>
                {results.people.length > 0 && (
                  <SearchGroup label={t("search.group.people")}>
                    {results.people.map((p) => (
                      <SearchItem
                        key={p.id}
                        icon={<UserRound className="h-4 w-4" />}
                        label={p.name}
                        sub={p.company ?? p.position ?? `${p.assetsCount} ativo(s)`}
                        onClick={() => openProfile({ id: p.id, name: p.name })}
                      />
                    ))}
                  </SearchGroup>
                )}
                {results.opportunities.length > 0 && (
                  <SearchGroup label={t("search.group.opportunities")}>
                    {results.opportunities.map((o) => (
                      <SearchItem key={o.id} icon={<FamilyIcon family={o.family} className="h-4 w-4" />} label={o.title} sub={o.location} onClick={() => go(`/mercado/${o.id}`)} />
                    ))}
                  </SearchGroup>
                )}
                {results.companies.length > 0 && (
                  <SearchGroup label={t("search.group.companies")}>
                    {results.companies.map((c) => (
                      <SearchItem key={c.id} icon={<Building2 className="h-4 w-4" />} label={c.name} sub={c.country} onClick={() => openCompany(c)} />
                    ))}
                  </SearchGroup>
                )}
                {results.projects.length > 0 && (
                  <SearchGroup label={t("search.group.projects")}>
                    {results.projects.map((p) => (
                      <SearchItem key={p.id} icon={<FolderKanban className="h-4 w-4" />} label={p.name} sub={p.id} onClick={() => go("/projetos")} />
                    ))}
                  </SearchGroup>
                )}
              </>
            )}
            <div className="mt-1 flex items-center gap-1.5 border-t border-line px-3 pt-2 text-[0.7rem] text-dim">
              <Sparkles className="h-3 w-3 text-lime-soft" /> {t("search.aiComingSoon")}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {profileOf && (
          <PublicProfileModal
            userId={profileOf.id}
            fallbackName={profileOf.name}
            onClose={() => setProfileOf(null)}
          />
        )}
        {companyOf && <PublicCompanyModal company={companyOf} onClose={() => setCompanyOf(null)} />}
      </AnimatePresence>
    </div>
  );
}

function SearchGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-1.5">
      <p className="px-3 py-1 text-[0.66rem] uppercase tracking-wide text-dim">{label}</p>
      {children}
    </div>
  );
}

function SearchItem({ icon, label, sub, onClick }: { icon: React.ReactNode; label: string; sub?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-surface-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-3 text-lime-soft">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.84rem] text-text">{label}</span>
        {sub && <span className="block truncate text-[0.7rem] text-dim">{sub}</span>}
      </span>
    </button>
  );
}

export function Topbar({
  onMenu,
  collapsed,
  onToggleCollapse,
  variant = "sidebar",
}: {
  onMenu: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  /** "sidebar" (ADM, com rail fixo) ou "menu" (buyer/seller, só hambúrguer). */
  variant?: "sidebar" | "menu";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { companies } = useData();
  const { t } = useI18n();
  const company = companies.find((c) => c.id === user?.companyId);

  const titleKey =
    pathname === "/inicio"
      ? "nav.home"
      : (navItems.find((i) => i.href === pathname)?.labelKey ??
        (pathname === "/perfil"
          ? "nav.profile"
          : pathname === "/configuracoes"
            ? "nav.settings"
            : pathname.startsWith("/mercado/")
              ? "nav.marketplace"
              : "nav.dashboard"));

  if (!user) return null;

  return (
    <header className="sticky top-3 z-30 mx-3 flex h-16 items-center gap-3 rounded-3xl border border-line-2 bg-surface/90 px-4 shadow-card backdrop-blur-xl sm:px-6">
      <button
        onClick={onMenu}
        className={cn(
          "grid h-9 w-9 place-items-center rounded-xl border border-line-2 bg-surface-2 text-muted",
          variant === "sidebar" && "lg:hidden",
        )}
        aria-label="Abrir menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* ocultar/mostrar barra lateral (tela cheia) — desktop, só existe no shell de rail fixo */}
      {variant === "sidebar" && (
        <button
          onClick={onToggleCollapse}
          className="hidden h-9 w-9 place-items-center rounded-xl border border-line-2 bg-surface-2 text-muted transition-colors hover:text-lime-soft hover:border-lime/40 lg:grid"
          title={collapsed ? t("shell.expand") : t("shell.collapse")}
          aria-label={collapsed ? t("shell.expand") : t("shell.collapse")}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-[18px] w-[18px]" />
          ) : (
            <PanelLeftClose className="h-[18px] w-[18px]" />
          )}
        </button>
      )}

      <h1 className="display text-lg text-text sm:text-xl">{t(titleKey as DictKey)}</h1>

      <div className="ml-auto hidden md:block md:w-56 lg:w-80">
        <GlobalSearch />
      </div>

      <div className="ml-auto flex items-center gap-2 md:ml-0">
        {/* O plano contratado é informação de bastidor: quem usa o sistema não precisa
            (nem quer) andar com a etiqueta comercial da conta na barra do topo. Só o ADM,
            que administra a rede, continua vendo. */}
        {company && user.role === "admin" && (
          <Badge className="hidden bg-lime/10 text-lime-soft ring-lime/25 sm:inline-flex">{t(planMeta[company.plan].labelKey)}</Badge>
        )}
        <ChatBell />
        <NotifBell />
        <ProfileMenu onLogout={async () => { await signOut(); router.replace("/login"); }} />
      </div>
    </header>
  );
}

/* ---------------- atalho para as conversas ---------------- */
/** Leva direto pro chat e mostra quantas mensagens estão esperando resposta. */
function ChatBell() {
  const { user } = useAuth();
  const { unreadCountFor } = useData();
  const { t } = useI18n();
  if (!user) return null;
  const unread = unreadCountFor(user.id);

  return (
    <Link
      href="/chat"
      className="relative grid h-9 w-9 place-items-center rounded-xl border border-line-2 bg-surface-2 text-muted transition-colors hover:text-lime-soft"
      aria-label={t("nav.chat")}
      title={t("nav.chat")}
    >
      <MessageCircle className="h-[18px] w-[18px]" />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-lime px-1 text-[0.6rem] font-semibold text-lime-ink">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

/* ---------------- sino de notificações (dropdown) ---------------- */
function NotifBell() {
  const { unreadCount } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative grid h-9 w-9 place-items-center rounded-xl border border-line-2 bg-surface-2 text-muted transition-colors hover:text-lime-soft"
        aria-label="Notificações"
        title="Notificações"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[0.6rem] font-semibold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 overflow-hidden rounded-2xl border border-line-2 bg-surface-2 shadow-card"
          >
            <NotificationsPanel />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- menu de perfil ---------------- */
function ProfileMenu({ onLogout }: { onLogout: () => void }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-xl p-0.5 pr-1.5 transition-colors hover:bg-surface-2"
      >
        <Avatar name={user.name} url={user.avatarUrl} size={34} />
        <ChevronDown className="hidden h-3.5 w-3.5 text-dim sm:block" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-line-2 bg-surface-2 p-1.5 shadow-card"
          >
            <div className="flex items-center gap-3 px-3 py-3">
              <Avatar name={user.name} url={user.avatarUrl} size={42} />
              <div className="min-w-0">
                <p className="truncate font-medium text-text">{user.name}</p>
                <p className="truncate text-[0.78rem] text-dim">{user.email}</p>
              </div>
            </div>

            {user.role === "admin" && (
              <>
                <div className="my-1 h-px bg-line" />
                <MenuLink href="/inicio" icon={<ShieldCheck className="h-[18px] w-[18px]" />} label={t("nav.admin")} onClick={() => setOpen(false)} />
              </>
            )}

            <div className="my-1 h-px bg-line" />
            <MenuLink href="/perfil" icon={<User className="h-[18px] w-[18px]" />} label={t("nav.profile")} onClick={() => setOpen(false)} />
            <MenuLink href="/configuracoes" icon={<Settings className="h-[18px] w-[18px]" />} label={t("nav.settings")} onClick={() => setOpen(false)} />
            <div className="my-1 h-px bg-line" />
            <button
              onClick={onLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[0.85rem] text-rose-300 transition-colors hover:bg-rose-500/10"
            >
              <LogOut className="h-[18px] w-[18px]" />
              {t("common.logout")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuLink({
  href,
  icon,
  label,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[0.85rem] text-muted transition-colors hover:bg-surface-3 hover:text-text"
    >
      <span className="text-dim">{icon}</span>
      {label}
    </Link>
  );
}
