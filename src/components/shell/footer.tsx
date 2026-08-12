"use client";

import Link from "next/link";
import { Mail, LifeBuoy } from "lucide-react";
import { Brand } from "@/components/brand";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { navForAccount } from "@/lib/nav";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Company } from "@/lib/types";

export function AppFooter({ company }: { company?: Company | null }) {
  const { user } = useAuth();
  const { t } = useI18n();
  if (!user) return null;

  const items = navForAccount(user.role, company);
  const sections = Array.from(new Set(items.map((i) => i.sectionKey)));
  const year = new Date().getFullYear();

  return (
    <footer className="mt-10 border-t border-line-2 bg-surface-2/40">
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-[1.3fr_1fr_1fr]">
          <div className="max-w-xs">
            <Brand size="lg" />
            <p className="mt-3 text-[0.78rem] leading-relaxed text-dim">{t("footer.tagline")}</p>
          </div>

          <div>
            <p className="text-[0.68rem] font-medium uppercase tracking-[0.14em] text-dim">{t("footer.section.platform")}</p>
            <div className="mt-2.5 space-y-2.5">
              {sections.map((section) => (
                <div key={section}>
                  <p className="text-[0.62rem] uppercase tracking-wide text-dim/70">{t(section as DictKey)}</p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    {items
                      .filter((i) => i.sectionKey === section)
                      .map((i) => (
                        <Link key={i.href} href={i.href} className="text-[0.8rem] text-muted transition-colors hover:text-lime-soft">
                          {t(i.labelKey)}
                        </Link>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[0.68rem] font-medium uppercase tracking-[0.14em] text-dim">{t("footer.section.support")}</p>
            <ul className="mt-2.5 space-y-1.5">
              <li>
                <Link href="/perfil" className="text-[0.82rem] text-muted transition-colors hover:text-lime-soft">
                  {t("nav.profile")}
                </Link>
              </li>
              <li>
                <Link href="/configuracoes" className="text-[0.82rem] text-muted transition-colors hover:text-lime-soft">
                  {t("nav.settings")}
                </Link>
              </li>
              <li>
                <a href="mailto:suporte@mox.com" className="inline-flex items-center gap-1.5 text-[0.82rem] text-muted transition-colors hover:text-lime-soft">
                  <LifeBuoy className="h-3.5 w-3.5" /> {t("footer.support.contact")}
                </a>
              </li>
              <li>
                <a href="mailto:contato@mox.com" className="inline-flex items-center gap-1.5 text-[0.82rem] text-muted transition-colors hover:text-lime-soft">
                  <Mail className="h-3.5 w-3.5" /> {t("footer.contact")}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-line pt-5 text-[0.72rem] text-dim sm:flex-row">
          <span>MOX © {year} · {t("footer.rights")}</span>
          <span className="inline-flex items-center gap-1.5">
            {t("footer.credit")}{" "}
            <a
              href="https://instagram.com/gabrielstobar"
              target="_blank"
              rel="noreferrer noopener"
              className="font-semibold text-muted transition-colors hover:text-lime-soft"
            >
              Gabriel Tobar
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
