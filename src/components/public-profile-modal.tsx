"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Building2, Handshake, Lock, MapPin, Star, X } from "lucide-react";
import { Avatar } from "@/components/ui";
import { useAuth, type PublicProfile } from "@/lib/auth";
import { useData } from "@/lib/store";
import { cn, ratingTone, ratingToneCls } from "@/lib/utils";

/**
 * Ficha pública de quem cadastrou um ativo — abre ao clicar no nome do responsável.
 *
 * Perfil privado não vira uma tela vazia: reputação e número de negócios continuam
 * visíveis (é o que dá lastro pra negociar), e o resto some com um aviso claro de que a
 * pessoa escolheu não expor os dados.
 */
export function PublicProfileModal({
  userId,
  fallbackName,
  onClose,
}: {
  userId: string;
  fallbackName: string;
  onClose: () => void;
}) {
  const { getPublicProfile } = useAuth();
  const { opportunities, deals } = useData();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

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
  const rating = profile?.ratingAvg ?? 0;
  const ratingCount = profile?.ratingCount ?? 0;
  const restricted = profile?.restricted ?? false;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[200] grid place-items-center overflow-y-auto bg-black/60 p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        onClick={(e) => e.stopPropagation()}
        className="card-surface w-full max-w-md p-5 sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <p className="text-[0.72rem] uppercase tracking-wide text-dim">Perfil do anunciante</p>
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

            {/* Reputação e volume seguem públicos mesmo em perfil privado. */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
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
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
