"use client";

import Link from "next/link";
import { ArrowRight, Building2, Flame, Heart, Store } from "lucide-react";
import { RatingBadge } from "@/components/common";
import { FamilyIcon } from "@/components/family-icon";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { familyCover, familyMeta, isGoodAsset } from "@/lib/meta";
import { compact, money, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

const closedStages = ["fechado", "perdido"];

/**
 * Vitrine do Início: os ativos que a rede mais favoritou (os "Ativos bons") e as
 * empresas mais bem avaliadas. Tudo aqui leva direto pro Mercado — é a porta de
 * entrada de quem só quer dar uma olhada no que tem disponível.
 */
export function MarketHighlights() {
  const { t, lang } = useI18n();
  const { opportunities, companies } = useData();

  const featured = [...opportunities]
    .filter((o) => !closedStages.includes(o.stage))
    .sort(
      (a, b) =>
        (b.favoritesCount ?? 0) - (a.favoritesCount ?? 0) ||
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    .slice(0, 4);

  const topCompanies = [...companies]
    .filter((c) => c.accessGranted)
    .sort((a, b) => b.rating - a.rating || b.dealsCount - a.dealsCount)
    .slice(0, 4);

  if (featured.length === 0) return null;

  return (
    <section className="mt-3.5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="display flex items-center gap-2.5 text-[1.15rem] text-text">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-lime/10 text-lime-soft">
              <Flame className="h-[18px] w-[18px]" />
            </span>
            Melhores ativos do momento
          </h3>
          <p className="mt-1 text-[0.82rem] text-muted">
            O que a rede mais favoritou. Clique em qualquer um pra ver no Mercado.
          </p>
        </div>
        <Link
          href="/mercado"
          className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3.5 py-2 text-[0.8rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
        >
          <Store className="h-3.5 w-3.5" /> Ver o mercado inteiro <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {featured.map((o) => {
          const meta = familyMeta[o.family];
          return (
            <Link
              key={o.id}
              href={`/mercado/${o.id}`}
              className="card-surface spot group flex flex-col overflow-hidden p-0 transition-all duration-200 hover:-translate-y-1 hover:shadow-card"
            >
              <div className="relative h-[124px] w-full overflow-hidden">
                <img
                  src={o.imageUrl ?? familyCover(o.family)}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
                />
                <span
                  className="absolute left-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg bg-black/50 backdrop-blur"
                  style={{ color: meta.accent }}
                >
                  <FamilyIcon family={o.family} className="h-4 w-4" />
                </span>
                {isGoodAsset(o.favoritesCount) && (
                  <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-pill bg-lime px-2 py-1 text-[0.66rem] font-semibold text-lime-ink shadow-card">
                    <Flame className="h-3 w-3" /> Ativo bom
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col p-3.5">
                <h4 className="line-clamp-2 text-[0.92rem] font-medium leading-snug text-text transition-colors group-hover:text-lime-soft">
                  {o.title}
                </h4>
                <p className="mt-1 truncate text-[0.74rem] text-dim">
                  {t(familyMeta[o.family].key as DictKey)} · {o.location}
                </p>

                <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                  <div>
                    <p className="text-[0.95rem] font-semibold text-lime-soft">{money(o.estValue, lang)}</p>
                    <p className="text-[0.7rem] text-dim">{compact(o.volumeTon, lang)} t disponíveis</p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 text-[0.74rem]",
                      isGoodAsset(o.favoritesCount) ? "text-rose-300" : "text-dim",
                    )}
                    title="Contas que favoritaram este ativo"
                  >
                    <Heart className={cn("h-3.5 w-3.5", (o.favoritesCount ?? 0) > 0 && "fill-rose-400 text-rose-400")} />
                    {o.favoritesCount ?? 0}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {topCompanies.length > 0 && (
        <>
          <div className="mb-3 mt-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="display flex items-center gap-2.5 text-[1.15rem] text-text">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sky-500/10 text-sky-300">
                  <Building2 className="h-[18px] w-[18px]" />
                </span>
                Empresas em destaque
              </h3>
              <p className="mt-1 text-[0.82rem] text-muted">Quem está mais bem avaliado na rede MOX.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {topCompanies.map((c) => (
              <Link
                key={c.id}
                href={`/mercado?empresa=${encodeURIComponent(c.name)}`}
                className="card-surface spot group flex items-center gap-3 p-3.5 transition-all duration-200 hover:-translate-y-1 hover:shadow-card"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-3 font-display text-sm text-lime-soft">
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.9rem] font-medium text-text transition-colors group-hover:text-lime-soft">
                    {c.name}
                  </p>
                  <p className="truncate text-[0.72rem] text-dim">
                    {[c.city, c.country].filter(Boolean).join(", ")} · {c.dealsCount} negócios
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <RatingBadge rating={c.rating} size="sm" />
                    <span className="flex gap-1">
                      {c.families.slice(0, 3).map((f) => (
                        <span key={f} style={{ color: familyMeta[f].accent }} title={t(familyMeta[f].key as DictKey)}>
                          <FamilyIcon family={f} className="h-3.5 w-3.5" />
                        </span>
                      ))}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
