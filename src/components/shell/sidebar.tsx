"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings, User, ShieldCheck, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useNotifications } from "@/lib/notifications";
import { navForAccount } from "@/lib/nav";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Company } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Sidebar({
  open,
  collapsed,
  forceOverlay,
  company,
  onClose,
}: {
  open: boolean;
  collapsed?: boolean;
  /** Buyer/seller: nunca existe rail fixo — o menu é sempre um drawer overlay, em qualquer largura de tela. */
  forceOverlay?: boolean;
  /** Conta vinculada ao usuário — usada pra filtrar o menu por plano/permissões. */
  company?: Company | null;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { t } = useI18n();
  const { unreadForHref } = useNotifications();
  if (!user) return null;

  const items = navForAccount(user.role, company);
  const sections = Array.from(new Set(items.map((i) => i.sectionKey)));

  return (
    <>
      {/* overlay — mobile sempre; em forceOverlay, também no desktop (não há rail fixo) */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity",
          !forceOverlay && "lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />

      {/* Rail flutuante: descolado das bordas da tela pra os cantos arredondados aparecerem de
          verdade (encostado na borda, um raio grande simplesmente não se vê). */}
      <aside
        className={cn(
          "fixed inset-y-3 left-3 z-50 flex w-[240px] flex-col overflow-hidden rounded-3xl border border-line-2 bg-surface shadow-card transition-transform duration-300",
          open ? "translate-x-0" : "-translate-x-[calc(100%+1rem)]",
          !forceOverlay && (collapsed ? "lg:-translate-x-[calc(100%+1rem)]" : "lg:translate-x-0"),
        )}
      >
        {/* topo */}
        <div className="flex items-center justify-between px-5 py-6">
          <Link href="/inicio" onClick={onClose}>
            <Brand size="lg" />
          </Link>
          <button
            onClick={onClose}
            className="text-dim hover:text-text lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* navegação */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
          {sections.map((section) => (
            <div key={section}>
              <p className="flex items-center gap-2 px-3 pb-2 text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-dim">
                <span className="h-[3px] w-[3px] rounded-full bg-dim" />
                {t(section as DictKey)}
              </p>
              <div className="space-y-0.5">
                {items
                  .filter((i) => i.sectionKey === section)
                  .map((item) => {
                    const active = pathname === item.href;
                    const Icon = item.icon;
                    // Novidade não lida nessa página: o item pulsa até a pessoa entrar nela
                    // (entrar é o que marca como visto — ver `markHrefSeen` no layout).
                    const unread = unreadForHref(item.href);
                    const glowing = unread > 0 && !active;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.9rem] transition-all",
                          active
                            ? "bg-lime/10 text-text"
                            : "text-muted hover:translate-x-0.5 hover:bg-surface-2 hover:text-text",
                          glowing && "nav-glow text-text",
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-lime" />
                        )}
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] transition-colors",
                            active
                              ? "text-lime-soft"
                              : glowing
                                ? "text-lime-soft"
                                : "text-dim group-hover:text-muted",
                          )}
                        />
                        <span className="flex-1">{t(item.labelKey)}</span>
                        {glowing && (
                          <span
                            className="nav-dot h-1.5 w-1.5 shrink-0 rounded-full bg-lime"
                            title={`${unread} ${unread === 1 ? "novidade" : "novidades"}`}
                          />
                        )}
                      </Link>
                    );
                  })}
              </div>
            </div>
          ))}
        </nav>

        {/* rodapé */}
        <div className="space-y-0.5 border-t border-line px-3 py-3">
          {user.role === "admin" && (
            <div className="mb-2 flex items-center gap-2 rounded-xl border border-lime/25 bg-lime/[0.06] px-3 py-2 text-[0.78rem] text-lime-soft">
              <ShieldCheck className="h-4 w-4" />
              {t("admin.badge")}
            </div>
          )}
          <FooterLink href="/perfil" active={pathname === "/perfil"} icon={<User className="h-[18px] w-[18px]" />} label={t("nav.profile")} onClose={onClose} />
          <FooterLink href="/configuracoes" active={pathname === "/configuracoes"} icon={<Settings className="h-[18px] w-[18px]" />} label={t("nav.settings")} onClose={onClose} />
        </div>
      </aside>
    </>
  );
}

function FooterLink({
  href,
  active,
  icon,
  label,
  onClose,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClose: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClose}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.9rem] transition-colors",
        active ? "bg-surface-2 text-text" : "text-muted hover:bg-surface-2 hover:text-text",
      )}
    >
      <span className={active ? "text-lime-soft" : "text-dim"}>{icon}</span>
      {label}
    </Link>
  );
}
