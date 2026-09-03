"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Boxes, Building2, Globe2, Handshake, MessageCircle, Star, X } from "lucide-react";
import Link from "next/link";
import { Badge, buttonCls } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { ProfileReviews } from "@/components/reviews/profile-reviews";
import { ModalPortal } from "@/components/modal-portal";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { isPublicAsset } from "@/lib/meta";
import { cn, compact as compactNum, money, ratingTone, ratingToneCls } from "@/lib/utils";
import type { Company } from "@/lib/types";
import type { DictKey } from "@/lib/i18n/dictionaries";

/**
 * Ficha pública de uma empresa — o par do `PublicProfileModal` para contas jurídicas.
 * Abre pela busca global e traz a mesma ferramenta de avaliação usada nos perfis, além
 * do botão que inicia a conversa com quem responde pela empresa.
 */
export function PublicCompanyModal({
  company,
  onClose,
}: {
  company: Company;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { opportunities, deals, reviewSummary, openConversation } = useData();
  const router = useRouter();
  const [tab, setTab] = useState<"perfil" | "avaliacoes">("perfil");

  const assets = useMemo(
    () => opportunities.filter((o) => o.company === company.name),
    [opportunities, company.name],
  );
  const closed = deals.filter((d) => d.companyId === company.id && d.stage === "fechado").length;
  // Só o que está de fato circulando: ativo na fila do ADM ou já fechado não conta.
  const liveAssets = useMemo(() => assets.filter((o) => isPublicAsset(o)), [assets]);
  const liveVolume = liveAssets.reduce((a, o) => a + o.volumeTon, 0);
  const liveValue = liveAssets.reduce((a, o) => a + o.estValue, 0);

  // A nota da rede substitui o campo estático assim que existe uma avaliação escrita.
  const summary = reviewSummary("company", company.id);
  const rating = summary.count > 0 ? summary.avg : company.rating;
  const ratingCount = summary.count;
  const tone = ratingToneCls[ratingTone(rating)];

  // Quem representa a empresa no chat: o dono de um ativo dela. Sem ativo cadastrado
  // não há a quem escrever — o botão some em vez de abrir uma conversa vazia.
  const contactOwner = assets.find((o) => o.ownerId && o.ownerId !== user?.id);

  function startChat() {
    if (!user || !contactOwner) return;
    const conversation = openConversation({
      me: { id: user.id, name: user.name },
      other: { id: contactOwner.ownerId, name: contactOwner.ownerName },
      companyId: company.id,
      companyName: company.name,
    });
    onClose();
    router.push(`/chat?c=${conversation.id}`);
  }

  return (
    <ModalPortal>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[200] grid place-items-start justify-center overflow-y-auto bg-black/60 p-4 py-8"
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          onClick={(e) => e.stopPropagation()}
          className="card-surface w-full max-w-xl p-5 sm:p-6"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <p className="text-[0.72rem] uppercase tracking-wide text-dim">Empresa na rede</p>
            <button onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-dim hover:text-text" aria-label="Fechar">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-3.5">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-surface-3 font-display text-xl text-lime-soft">
              {company.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[1.05rem] font-medium text-text">{company.name}</p>
              <p className="flex items-center gap-1.5 text-[0.82rem] text-dim">
                <Globe2 className="h-3.5 w-3.5" />
                {company.city ? `${company.city} · ` : ""}{company.country}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge className="bg-surface-3 text-muted ring-line-2">{t(`comp.type.${company.type}` as DictKey)}</Badge>
                {company.status === "verificada" && (
                  <Badge className="bg-lime/10 text-lime-soft ring-lime/25" dot="bg-lime">
                    Verificada
                  </Badge>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="flex">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className={cn("h-3.5 w-3.5", n <= Math.round(rating) ? cn("fill-current", tone.star) : "text-line-2")} />
                  ))}
                </span>
                <span className="text-[0.76rem] text-dim">
                  {ratingCount > 0
                    ? `${rating.toFixed(1)} · ${ratingCount} ${ratingCount === 1 ? "avaliação" : "avaliações"}`
                    : `${rating.toFixed(1)} · sem avaliações da rede`}
                </span>
              </div>
            </div>
          </div>

          {user && contactOwner && (
            <button onClick={startChat} className={cn(buttonCls("lime", "md"), "mt-4 w-full")}>
              <MessageCircle className="h-4 w-4" /> Falar com {company.name}
            </button>
          )}

          <div className="mt-4 flex gap-1.5 border-b border-line-2">
            {([
              { key: "perfil", label: "Perfil" },
              { key: "avaliacoes", label: `Avaliações${ratingCount ? ` (${ratingCount})` : ""}` },
            ] as const).map((tb) => (
              <button
                key={tb.key}
                onClick={() => setTab(tb.key)}
                className={cn(
                  "-mb-px border-b-2 px-3 py-2 text-[0.82rem] transition-colors",
                  tab === tb.key ? "border-lime text-lime-soft" : "border-transparent text-dim hover:text-text",
                )}
              >
                {tb.label}
              </button>
            ))}
          </div>

          {tab === "perfil" ? (
            <div className="mt-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-line-2 bg-surface-2 p-3 text-center">
                  <Boxes className="mx-auto mb-1 h-4 w-4 text-lime-soft" />
                  <p className="display text-lg text-text">{liveAssets.length}</p>
                  <p className="text-[0.68rem] text-dim">No mercado</p>
                </div>
                <div className="rounded-xl border border-line-2 bg-surface-2 p-3 text-center">
                  <Handshake className="mx-auto mb-1 h-4 w-4 text-lime-soft" />
                  <p className="display text-lg text-text">{company.dealsCount + closed}</p>
                  <p className="text-[0.68rem] text-dim">Negócios</p>
                </div>
                <div className="rounded-xl border border-line-2 bg-surface-2 p-3 text-center">
                  <Building2 className="mx-auto mb-1 h-4 w-4 text-lime-soft" />
                  <p className="display text-lg text-text">{compactNum(company.capacityTonYear, lang)}</p>
                  <p className="text-[0.68rem] text-dim">t/ano</p>
                </div>
              </div>

              {/* O que a empresa tem hoje no Mercado — é a razão de alguém abrir esta ficha. */}
              {liveAssets.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <p className="text-[0.72rem] uppercase tracking-wide text-dim">No Mercado agora</p>
                    <p className="text-[0.72rem] text-dim">
                      {compactNum(liveVolume, lang)} t · {money(liveValue, lang)}
                    </p>
                  </div>
                  <ul className="space-y-1.5">
                    {liveAssets.slice(0, 4).map((o) => (
                      <li key={o.id}>
                        <Link
                          href={`/mercado/${o.id}`}
                          onClick={onClose}
                          className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 transition-colors hover:border-lime/30"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-3 text-lime-soft">
                            <FamilyIcon family={o.family} className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.82rem] text-text">{o.title}</span>
                            <span className="block truncate text-[0.7rem] text-dim">
                              {compactNum(o.volumeTon, lang)} t · {o.location}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {liveAssets.length > 4 && (
                    <Link
                      href={`/mercado?empresa=${encodeURIComponent(company.name)}`}
                      onClick={onClose}
                      className="mt-1.5 inline-block text-[0.76rem] text-muted transition-colors hover:text-lime-soft"
                    >
                      Ver os {liveAssets.length} ativos desta empresa
                    </Link>
                  )}
                </div>
              )}

              {company.families.length > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-[0.72rem] uppercase tracking-wide text-dim">Famílias de material</p>
                  <div className="flex flex-wrap gap-1.5">
                    {company.families.map((f) => (
                      <span key={f} className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-2.5 py-1 text-[0.76rem] text-muted">
                        <FamilyIcon family={f} className="h-3.5 w-3.5" />
                        {t(`fam.${f}` as DictKey)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <ProfileReviews targetKind="company" targetId={company.id} targetName={company.name} compact />
            </div>
          )}
        </motion.div>
      </motion.div>
    </ModalPortal>
  );
}
