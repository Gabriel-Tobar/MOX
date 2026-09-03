"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Boxes, Building2, ChevronRight, Flame, Heart, MapPin, Sparkles, Store, TrendingUp } from "lucide-react";
import { RatingBadge } from "@/components/common";
import { PublicCompanyModal } from "@/components/public-company-modal";
import { FamilyIcon } from "@/components/family-icon";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import {
  familyCover,
  familyMeta,
  isGoodAsset,
  isNewAsset,
  isPublicAsset,
} from "@/lib/meta";
import { compact, money, timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Company, Opportunity } from "@/lib/types";

/**
 * Vitrine do Início: os ativos que a rede mais favoritou (os "Ativos bons") e as
 * empresas mais bem avaliadas. Tudo aqui leva direto pro Mercado — é a porta de
 * entrada de quem só quer dar uma olhada no que tem disponível.
 */
export function MarketHighlights() {
  const { t, lang } = useI18n();
  const { opportunities, companies, categories } = useData();
  /** Ficha da empresa aberta pelo card — mandar pra busca do Mercado não dizia nada sobre ela. */
  const [viewingCompany, setViewingCompany] = useState<Company | null>(null);

  // Só ativo aprovado circula: o que está na fila do ADM não existe pra quem só quer olhar.
  const publicOpps = opportunities.filter((o) => isPublicAsset(o));

  const featured = [...publicOpps]
    .sort(
      (a, b) =>
        (b.favoritesCount ?? 0) - (a.favoritesCount ?? 0) ||
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    .slice(0, 4);

  /** Os últimos ativos que entraram no sistema — a prateleira de "acabou de chegar". */
  const fresh = [...publicOpps]
    .sort(
      (a, b) =>
        new Date(b.publishedAt ?? b.createdAt).getTime() - new Date(a.publishedAt ?? a.createdAt).getTime(),
    )
    .slice(0, 4);

  /** Quantos ainda estão dentro da janela de "novo" — é o número do topo da página. */
  const newCount = publicOpps.filter((o) => isNewAsset(o)).length;

  /** Números do mercado em linguagem de vitrine — não é dashboard, é "o que tem na loja". */
  const totalVolume = publicOpps.reduce((a, o) => a + o.volumeTon, 0);
  const countries = new Set(publicOpps.map((o) => o.country)).size;

  const categoryStats = categories
    .map((c) => ({ ...c, count: publicOpps.filter((o) => c.families.includes(o.family)).length }))
    .filter((c) => c.count > 0);

  const topCompanies = [...companies]
    .filter((c) => c.accessGranted)
    .map((c) => ({ ...c, liveAssets: publicOpps.filter((o) => o.company === c.name).length }))
    .sort((a, b) => b.rating - a.rating || b.dealsCount - a.dealsCount)
    .slice(0, 4);

  if (featured.length === 0) return null;

  return (
    <section className="mt-3.5">
      {/* Retrato do mercado em 4 números — o "tem isso aqui dentro" pra quem acabou de chegar. */}
      <div className="mb-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MarketStat icon={<Store className="h-[18px] w-[18px]" />} value={String(publicOpps.length)} label="Ativos disponíveis" accent="lime" />
        <MarketStat icon={<Sparkles className="h-[18px] w-[18px]" />} value={String(newCount)} label="Novos no mercado" accent="sky" />
        <MarketStat icon={<Boxes className="h-[18px] w-[18px]" />} value={`${compact(totalVolume, lang)} t`} label="Volume ofertado" accent="violet" />
        <MarketStat icon={<Building2 className="h-[18px] w-[18px]" />} value={String(countries)} label="Países na rede" accent="amber" />
      </div>

      {/* Categorias: a mesma estante do Mercado, como atalho — quem sabe o que quer entra direto. */}
      {categoryStats.length > 0 && (
        <div className="mb-6">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="display flex items-center gap-2.5 text-[1.15rem] text-text">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-violet-500/10 text-violet-300">
                  <Boxes className="h-[18px] w-[18px]" />
                </span>
                Explore por categoria
              </h3>
              <p className="mt-1 text-[0.82rem] text-muted">Escolha o tipo de material que te interessa.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categoryStats.map((c, i) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, type: "spring", stiffness: 340, damping: 30 }}
              >
                <Link
                  href={`/mercado?categoria=${c.id}`}
                  className="group relative flex h-[150px] flex-col justify-end overflow-hidden rounded-xl border border-line-2 p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-lime/40"
                >
                  {c.coverImage ? (
                    <>
                      <img src={c.coverImage} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.05]" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/5" />
                    </>
                  ) : (
                    <>
                      <div className="absolute inset-0 bg-surface-2" />
                      <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${c.accent}26, transparent 70%)` }} />
                    </>
                  )}
                  <span
                    className={cn("relative z-[1] mb-2 grid h-9 w-9 place-items-center rounded-lg", c.coverImage && "bg-white/10 text-white backdrop-blur")}
                    style={c.coverImage ? undefined : { background: `${c.accent}1a`, color: c.accent }}
                  >
                    <FamilyIcon family={c.families[0]} className="h-4 w-4" />
                  </span>
                  <span className={cn("relative z-[1] text-[0.88rem] font-medium leading-tight transition-colors", c.coverImage ? "text-white" : "text-text group-hover:text-lime-soft")}>
                    {c.label}
                  </span>
                  <span className={cn("relative z-[1] mt-1 inline-flex items-center gap-1 text-[0.74rem]", c.coverImage ? "text-white/75" : "text-dim")}>
                    {c.count} {c.count === 1 ? "ativo" : "ativos"}
                    <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      )}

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

      {/* Ativos recentes: os últimos que entraram no sistema. É a prateleira que dá movimento
          à página — quem volta amanhã encontra coisa diferente aqui. */}
      {fresh.length > 0 && (
        <>
          <div className="mb-3 mt-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="display flex items-center gap-2.5 text-[1.15rem] text-text">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sky-500/10 text-sky-300">
                  <Sparkles className="h-[18px] w-[18px]" />
                </span>
                Ativos recentes
              </h3>
              <p className="mt-1 text-[0.82rem] text-muted">Os últimos materiais que entraram na rede.</p>
            </div>
            <Link
              href="/mercado"
              className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
            >
              Ver tudo <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {fresh.map((o) => (
              <FreshCard key={o.id} opportunity={o} lang={lang} t={t} />
            ))}
          </div>
        </>
      )}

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
            <Link
              href="/mercado"
              className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
            >
              Ver a rede <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {topCompanies.map((c, i) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, type: "spring", stiffness: 340, damping: 30 }}
              >
                <button
                  onClick={() => setViewingCompany(c)}
                  className="card-surface spot group relative flex h-full w-full flex-col overflow-hidden p-0 text-left transition-all duration-200 hover:-translate-y-1 hover:border-lime/40 hover:shadow-card"
                >
                  {/* Faixa de cor do material principal — dá identidade ao card sem precisar de logo. */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
                    style={{ background: c.families[0] ? familyMeta[c.families[0]].accent : "rgb(var(--accent))" }}
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-[0.12] blur-2xl transition-opacity duration-300 group-hover:opacity-25"
                    style={{ background: c.families[0] ? familyMeta[c.families[0]].accent : "rgb(var(--accent))" }}
                  />

                  <div className="flex items-start gap-3 p-4 pb-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface-3 font-display text-[0.95rem] text-lime-soft ring-1 ring-inset ring-line-2">
                      {c.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.92rem] font-medium leading-snug text-text transition-colors group-hover:text-lime-soft">
                        {c.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[0.72rem] text-dim">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {[c.city, c.country].filter(Boolean).join(", ") || t("common.noInfo")}
                      </p>
                    </div>
                  </div>

                  <div className="px-4">
                    <RatingBadge rating={c.rating} size="sm" />
                  </div>

                  {/* Os dois números que dizem se vale a conversa: o que ela tem hoje e o que já fechou. */}
                  <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden border-y border-line bg-line">
                    <span className="flex flex-col items-center bg-surface-2 py-2">
                      <span className="text-[0.95rem] font-semibold text-text">{c.liveAssets}</span>
                      <span className="text-[0.66rem] text-dim">no mercado</span>
                    </span>
                    <span className="flex flex-col items-center bg-surface-2 py-2">
                      <span className="text-[0.95rem] font-semibold text-text">{c.dealsCount}</span>
                      <span className="text-[0.66rem] text-dim">negócios</span>
                    </span>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 p-3.5 pt-3">
                    <span className="flex min-w-0 gap-1.5">
                      {c.families.slice(0, 4).map((f) => (
                        <span
                          key={f}
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg ring-1 ring-inset ring-line-2"
                          style={{ background: `${familyMeta[f].accent}1a`, color: familyMeta[f].accent }}
                          title={t(familyMeta[f].key as DictKey)}
                        >
                          <FamilyIcon family={f} className="h-3.5 w-3.5" />
                        </span>
                      ))}
                      {c.families.length === 0 && (
                        <span className="text-[0.72rem] text-dim">Sem material declarado</span>
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-dim transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-lime-soft" />
                  </div>
                </button>
              </motion.div>
            ))}
          </div>
        </>
      )}

      <AnimatePresence>
        {viewingCompany && (
          <PublicCompanyModal company={viewingCompany} onClose={() => setViewingCompany(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}

const statAccent = {
  lime: "bg-lime/10 text-lime-soft",
  sky: "bg-sky-500/10 text-sky-300",
  violet: "bg-violet-500/10 text-violet-300",
  amber: "bg-amber-500/10 text-amber-300",
} as const;

/** Número do mercado em tom de vitrine: fato simples, sem gráfico e sem jargão de dashboard. */
function MarketStat({
  icon,
  value,
  label,
  accent,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  accent: keyof typeof statAccent;
}) {
  return (
    <div className="card-surface spot flex items-center gap-3 p-3.5">
      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full", statAccent[accent])}>{icon}</span>
      <div className="min-w-0">
        <div className="display text-xl leading-none text-text">{value}</div>
        <p className="mt-1 truncate text-[0.74rem] text-dim">{label}</p>
      </div>
    </div>
  );
}

/** Card enxuto da prateleira "Novos no mercado" — a foto e o preço fazem o trabalho. */
function FreshCard({
  opportunity: o,
  lang,
  t,
}: {
  opportunity: Opportunity;
  lang: ReturnType<typeof useI18n>["lang"];
  t: ReturnType<typeof useI18n>["t"];
}) {
  return (
    <Link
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
          style={{ color: familyMeta[o.family].accent }}
        >
          <FamilyIcon family={o.family} className="h-4 w-4" />
        </span>
        {isNewAsset(o) && (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-pill bg-sky-400 px-2 py-1 text-[0.66rem] font-semibold text-[#04121b] shadow-card">
            <Sparkles className="h-3 w-3" /> Novo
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
          <span className="inline-flex shrink-0 items-center gap-1 text-[0.7rem] text-sky-300">
            <TrendingUp className="h-3.5 w-3.5" />
            {timeAgo(o.publishedAt ?? o.createdAt, lang)}
          </span>
        </div>
      </div>
    </Link>
  );
}
