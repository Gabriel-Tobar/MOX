"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Building2, Handshake, Lock, MapPin, MessageCircle, Star, X } from "lucide-react";
import { Avatar, buttonCls } from "@/components/ui";
import { ProfileReviews } from "@/components/reviews/profile-reviews";
import { ModalPortal } from "@/components/modal-portal";
import { useAuth, type PublicProfile } from "@/lib/auth";
import { useData } from "@/lib/store";
import { cn, ratingTone, ratingToneCls } from "@/lib/utils";

/**
 * Ficha pública de uma conta — abre ao clicar no nome do responsável por um ativo ou
 * num resultado da busca global.
 *
 * Perfil privado não vira uma tela vazia: reputação e número de negócios continuam
 * visíveis (é o que dá lastro pra negociar), e o resto some com um aviso claro de que a
 * pessoa escolheu não expor os dados. As avaliações da rede ficam sempre à mostra —
 * privado esconde os dados da pessoa, não o que a rede diz sobre ela.
 */
export function PublicProfileModal({
  userId,
  fallbackName,
  opportunityId,
  opportunityTitle,
  onClose,
}: {
  userId: string;
  fallbackName: string;
  /** Ativo de onde a ficha foi aberta — vira a origem da avaliação e da conversa. */
  opportunityId?: string;
  opportunityTitle?: string;
  onClose: () => void;
}) {
  const { getPublicProfile, user } = useAuth();
  const { opportunities, deals, openConversation, reviewSummary } = useData();
  const router = useRouter();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"perfil" | "avaliacoes">("perfil");

  useEffect(() => {
    let alive = true;
    getPublicProfile(userId)
      .then((p) => { if (alive) { setProfile(p); setLoading(false); } })
      .catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [userId, getPublicProfile]);

  // Números que valem mesmo sem perfil carregado: são do próprio movimento na plataforma.
  const assetsCount = opportunities.filter((o) => o.ownerId === userId).length;
  const closedDeals = deals.filter((d) => d.stage === "fechado" && d.owner === (profile?.name ?? fallbackName)).length;

  const name = profile?.name ?? fallbackName;
  const restricted = profile?.restricted ?? false;

  // A contagem é só das avaliações escritas na rede — as que a aba "Avaliações" lista.
  //
  // Antes havia um fallback pro `ratingCount` do perfil, mas ele conta outra coisa: os
  // cliques na estrelinha avulsa, que não geram avaliação nenhuma. O resultado era a aba
  // anunciar "(1)" e abrir vazia. Contador e lista agora saem da mesma fonte.
  const summary = reviewSummary("user", userId);
  const rating = summary.avg;
  const ratingCount = summary.count;

  const isSelf = user?.id === userId;

  function startChat() {
    if (!user) return;
    const conversation = openConversation({
      me: { id: user.id, name: user.name },
      other: { id: userId, name },
      opportunityId,
      opportunityTitle,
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
            <p className="text-[0.72rem] uppercase tracking-wide text-dim">Perfil na rede</p>
            <button onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-dim hover:text-text" aria-label="Fechar">
              <X className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <div className="grid place-items-center py-10">
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-lime/30 border-t-lime" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3.5">
                <Avatar name={name} url={profile?.avatarUrl} size={64} className="text-xl" />
                <div className="min-w-0">
                  <p className="truncate text-[1.05rem] font-medium text-text">{name}</p>
                  {!restricted && (profile?.position || profile?.company) && (
                    <p className="truncate text-[0.82rem] text-dim">
                      {profile?.position}
                      {profile?.position && profile?.company ? " · " : ""}
                      {profile?.company}
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="flex">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={cn(
                            "h-3.5 w-3.5",
                            n <= Math.round(rating) ? cn("fill-current", ratingToneCls[ratingTone(rating)].star) : "text-line-2",
                          )}
                        />
                      ))}
                    </span>
                    <span className="text-[0.76rem] text-dim">
                      {ratingCount > 0 ? `${rating.toFixed(1)} · ${ratingCount} ${ratingCount === 1 ? "avaliação" : "avaliações"}` : "Sem avaliações ainda"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Falar direto com a pessoa — o chat interno, sem sair do sistema. */}
              {user && !isSelf && (
                <button onClick={startChat} className={cn(buttonCls("lime", "md"), "mt-4 w-full")}>
                  <MessageCircle className="h-4 w-4" /> Conversar com {name.split(" ")[0]}
                </button>
              )}

              {/* abas */}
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
                      tab === tb.key
                        ? "border-lime text-lime-soft"
                        : "border-transparent text-dim hover:text-text",
                    )}
                  >
                    {tb.label}
                  </button>
                ))}
              </div>

              {tab === "perfil" ? (
                <div className="mt-4">
                  {/* Reputação e volume seguem públicos mesmo em perfil privado. */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-line-2 bg-surface-2 p-3 text-center">
                      <Handshake className="mx-auto mb-1 h-4 w-4 text-lime-soft" />
                      <p className="display text-lg text-text">{closedDeals}</p>
                      <p className="text-[0.68rem] text-dim">Negócios fechados</p>
                    </div>
                    <div className="rounded-xl border border-line-2 bg-surface-2 p-3 text-center">
                      <Building2 className="mx-auto mb-1 h-4 w-4 text-lime-soft" />
                      <p className="display text-lg text-text">{assetsCount}</p>
                      <p className="text-[0.68rem] text-dim">Ativos cadastrados</p>
                    </div>
                  </div>

                  {restricted ? (
                    <p className="mt-4 flex items-start gap-2 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3 text-[0.8rem] leading-relaxed text-dim">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      Este perfil é privado. A avaliação e o histórico de negócios continuam visíveis, mas os demais dados só são compartilhados em uma negociação.
                    </p>
                  ) : (
                    <>
                      {profile?.country && (
                        <p className="mt-4 flex items-center gap-2 text-[0.82rem] text-muted">
                          <MapPin className="h-4 w-4 text-dim" /> {profile.country}
                        </p>
                      )}
                      {profile?.bio && (
                        <p className="mt-2.5 rounded-xl border border-line-2 bg-surface-2 p-3 text-[0.82rem] leading-relaxed text-muted">
                          {profile.bio}
                        </p>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="mt-4">
                  <ProfileReviews
                    targetKind="user"
                    targetId={userId}
                    targetName={name}
                    opportunityId={opportunityId}
                    opportunityTitle={opportunityTitle}
                    compact
                  />
                </div>
              )}
            </>
          )}
        </motion.div>
      </motion.div>
    </ModalPortal>
  );
}
