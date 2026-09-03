"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CornerDownRight,
  Eye,
  EyeOff,
  MessageSquareQuote,
  Pencil,
  Star,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { Avatar, ConfirmDialog, buttonCls } from "@/components/ui";
import { RichEditor } from "@/components/rich-editor";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { sanitizeRichText, hasContent } from "@/lib/rich-text";
import { cn, timeAgo, ratingTone, ratingToneCls } from "@/lib/utils";
import type { ProfileReview, ReviewBlock } from "@/lib/types";

/**
 * Mural de avaliações de um perfil ou empresa.
 *
 * É a mesma ferramenta em todo lugar (ficha do anunciante, empresa, perfil próprio):
 * lê o que a rede escreveu e, pra quem tem direito, escreve ali mesmo — não existe
 * "página de avaliação" separada. Quem é avaliado não se avalia, mas pode responder
 * publicamente cada avaliação; o ADM enxerga tudo, inclusive o que ele escondeu.
 */
export function ProfileReviews({
  targetKind,
  targetId,
  targetName,
  opportunityId,
  opportunityTitle,
  compact,
}: {
  targetKind: ProfileReview["targetKind"];
  targetId: string;
  targetName: string;
  /** Ativo de onde a avaliação está sendo escrita — fica registrado como origem. */
  opportunityId?: string;
  opportunityTitle?: string;
  /** Versão enxuta (dentro de um modal): esconde a distribuição por estrela. */
  compact?: boolean;
}) {
  const { user } = useAuth();
  const { lang } = useI18n();
  const toast = useToast();
  const {
    reviewsFor,
    reviewSummary,
    addReview,
    updateReview,
    deleteReview,
    replyToReview,
    toggleReviewHelpful,
    setReviewHidden,
    restoreTrashItem,
  } = useData();

  const isAdmin = user?.role === "admin";
  // Perfil de pessoa é o próprio dono; empresa é minha se for a que estou vinculado.
  const isTargetSelf = !!user && (targetKind === "user" ? user.id === targetId : user.companyId === targetId);

  const list = useMemo(
    () => reviewsFor(targetKind, targetId, isAdmin),
    [reviewsFor, targetKind, targetId, isAdmin],
  );
  const summary = useMemo(() => reviewSummary(targetKind, targetId), [reviewSummary, targetKind, targetId]);
  const mine = user ? list.find((r) => r.authorId === user.id) : undefined;

  const [composing, setComposing] = useState(false);
  const [editing, setEditing] = useState<ProfileReview | null>(null);
  const [deleting, setDeleting] = useState<ProfileReview | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");

  const canWrite = !!user && !isTargetSelf;
  const tone = ratingToneCls[ratingTone(summary.avg)];

  function handleDelete(review: ProfileReview) {
    const trashId = deleteReview(review.id);
    toast("Avaliação excluída", "error", {
      label: "Desfazer",
      onClick: () => {
        restoreTrashItem(trashId)
          ? toast("Avaliação restaurada", "success")
          : toast("Não foi possível restaurar este item.", "error");
      },
    });
    setDeleting(null);
  }

  function submitReply(review: ProfileReview) {
    if (!user) return;
    replyToReview(review.id, replyBody, user.name);
    setReplyingTo(null);
    setReplyBody("");
    toast("Resposta publicada", "success");
  }

  return (
    <div>
      {/* resumo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("grid h-12 w-12 place-items-center rounded-xl", tone.bg)}>
            <span className={cn("display text-lg", tone.text)}>
              {summary.count ? summary.avg.toFixed(1) : "0.0"}
            </span>
          </div>
          <div>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={cn(
                    "h-3.5 w-3.5",
                    n <= Math.round(summary.avg) ? cn("fill-current", tone.star) : "text-line-2",
                  )}
                />
              ))}
            </div>
            <p className="mt-0.5 text-[0.76rem] text-dim">
              {summary.count > 0
                ? `${summary.count} ${summary.count === 1 ? "avaliação" : "avaliações"} da rede`
                : "Ainda sem avaliações"}
            </p>
          </div>
        </div>

        {canWrite && !composing && !editing && (
          <button onClick={() => setComposing(true)} className={buttonCls("lime", "sm")}>
            <MessageSquareQuote className="h-3.5 w-3.5" />
            {mine ? "Editar minha avaliação" : "Avaliar"}
          </button>
        )}
      </div>

      {/* distribuição por estrela — só quando há o que distribuir */}
      {!compact && summary.count > 0 && (
        <div className="mt-3.5 space-y-1">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = summary.breakdown[star] ?? 0;
            const pct = summary.count ? (n / summary.count) * 100 : 0;
            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-8 shrink-0 text-right text-[0.7rem] text-dim">{star}★</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                  <div className="h-full rounded-full bg-lime/70 transition-[width] duration-500" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-6 shrink-0 text-[0.7rem] text-dim">{n}</span>
              </div>
            );
          })}
        </div>
      )}

      {isTargetSelf && (
        <p className="mt-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.78rem] text-dim">
          Esta é a sua reputação pública. Você não avalia a si, mas pode responder cada avaliação recebida.
        </p>
      )}

      {/* editor */}
      <AnimatePresence>
        {(composing || editing) && user && (
          <ReviewComposer
            key="composer"
            targetName={targetName}
            initial={editing ?? mine}
            onCancel={() => { setComposing(false); setEditing(null); }}
            onSubmit={({ stars, html, blocks }) => {
              const body: ReviewBlock[] = [{ id: "text", type: "text", html }, ...blocks];
              const target = editing ?? mine;
              if (target) {
                updateReview(target.id, { stars, blocks: body });
                toast("Avaliação atualizada", "success");
              } else {
                addReview({
                  targetKind,
                  targetId,
                  targetName,
                  authorId: user.id,
                  authorName: user.name,
                  authorAvatarUrl: user.avatarUrl,
                  stars,
                  blocks: body,
                  opportunityId,
                  opportunityTitle,
                });
                toast("Avaliação publicada", "success");
              }
              setComposing(false);
              setEditing(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* lista */}
      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-2 px-3.5 py-6 text-center text-[0.8rem] text-dim">
            Nenhuma avaliação ainda. {canWrite ? "Seja o primeiro a avaliar." : ""}
          </p>
        ) : (
          list.map((r) => {
            const isAuthor = user?.id === r.authorId;
            const helpful = r.helpfulIds ?? [];
            const marked = !!user && helpful.includes(user.id);
            const rtone = ratingToneCls[ratingTone(r.stars)];
            return (
              <article
                key={r.id}
                className={cn(
                  "rounded-xl border border-line-2 bg-surface-2 p-3.5",
                  r.hidden && "border-rose-500/30 bg-rose-500/[0.04]",
                )}
              >
                <div className="flex items-start gap-3">
                  <Avatar name={r.authorName} url={r.authorAvatarUrl} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="truncate text-[0.86rem] font-medium text-text">{r.authorName}</p>
                      <span className="flex items-center">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className={cn("h-3 w-3", n <= r.stars ? cn("fill-current", rtone.star) : "text-line-2")} />
                        ))}
                      </span>
                      <span className="text-[0.7rem] text-dim">{timeAgo(r.createdAt, lang)}</span>
                      {r.hidden && (
                        <span className="rounded-pill bg-rose-500/10 px-2 py-0.5 text-[0.66rem] text-rose-300">Oculta pelo ADM</span>
                      )}
                    </div>
                    {r.opportunityTitle && (
                      <p className="mt-0.5 truncate text-[0.72rem] text-dim">Sobre o ativo: {r.opportunityTitle}</p>
                    )}

                    <ReviewBody blocks={r.blocks} />

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => user && toggleReviewHelpful(r.id, user.id)}
                        disabled={!user}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-[0.72rem] transition-colors disabled:opacity-40",
                          marked
                            ? "border-lime/40 bg-lime/10 text-lime-soft"
                            : "border-line-2 bg-surface text-dim hover:text-text",
                        )}
                      >
                        <ThumbsUp className="h-3 w-3" /> Útil{helpful.length > 0 ? ` · ${helpful.length}` : ""}
                      </button>

                      {isTargetSelf && !r.reply && (
                        <button
                          onClick={() => { setReplyingTo(r.id); setReplyBody(""); }}
                          className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface px-2.5 py-1 text-[0.72rem] text-dim transition-colors hover:text-text"
                        >
                          <CornerDownRight className="h-3 w-3" /> Responder
                        </button>
                      )}

                      {isAuthor && (
                        <button
                          onClick={() => setEditing(r)}
                          className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface px-2.5 py-1 text-[0.72rem] text-dim transition-colors hover:text-text"
                        >
                          <Pencil className="h-3 w-3" /> Editar
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          onClick={() => setReviewHidden(r.id, !r.hidden)}
                          className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface px-2.5 py-1 text-[0.72rem] text-dim transition-colors hover:text-amber-300"
                        >
                          {r.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          {r.hidden ? "Reexibir" : "Ocultar"}
                        </button>
                      )}

                      {(isAuthor || isAdmin) && (
                        <button
                          onClick={() => setDeleting(r)}
                          className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface px-2.5 py-1 text-[0.72rem] text-dim transition-colors hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" /> Excluir
                        </button>
                      )}
                    </div>

                    {/* resposta pública do avaliado */}
                    {r.reply && (
                      <div className="mt-2.5 rounded-lg border-l-2 border-lime/40 bg-surface px-3 py-2">
                        <p className="text-[0.72rem] text-dim">
                          Resposta de {r.reply.authorName} · {timeAgo(r.reply.at, lang)}
                        </p>
                        <p className="mt-0.5 whitespace-pre-wrap text-[0.82rem] leading-relaxed text-muted">{r.reply.body}</p>
                        {isTargetSelf && (
                          <button
                            onClick={() => replyToReview(r.id, "", user?.name ?? "")}
                            className="mt-1 text-[0.7rem] text-dim transition-colors hover:text-rose-300"
                          >
                            Remover resposta
                          </button>
                        )}
                      </div>
                    )}

                    {replyingTo === r.id && (
                      <div className="mt-2.5">
                        <textarea
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          rows={3}
                          autoFocus
                          placeholder="Responda publicamente a esta avaliação…"
                          className="w-full rounded-xl border border-line-2 bg-surface px-3 py-2 text-[0.82rem] text-text outline-none placeholder:text-dim focus:border-lime/40"
                        />
                        <div className="mt-1.5 flex gap-2">
                          <button
                            onClick={() => submitReply(r)}
                            disabled={!replyBody.trim()}
                            className={cn(buttonCls("lime", "sm"), "disabled:opacity-40")}
                          >
                            Publicar resposta
                          </button>
                          <button onClick={() => setReplyingTo(null)} className={buttonCls("ghost", "sm")}>Cancelar</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {deleting && (
        <ConfirmDialog
          title="Excluir avaliação"
          description={`A avaliação de ${deleting.authorName} sai da ficha pública. Dá pra desfazer logo em seguida.`}
          confirmLabel="Excluir"
          cancelLabel="Cancelar"
          danger
          onConfirm={() => handleDelete(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/** Renderiza o corpo salvo: o HTML passa pelo sanitizador, a mídia vira bloco visual. */
function ReviewBody({ blocks }: { blocks: ReviewBlock[] }) {
  return (
    <div className="mt-1.5">
      {blocks.map((b) => {
        if (b.type === "text") {
          const clean = sanitizeRichText(b.html);
          if (!clean.trim()) return null;
          return (
            <div
              key={b.id}
              className="rich-body text-[0.84rem] leading-relaxed text-muted"
              dangerouslySetInnerHTML={{ __html: clean }}
            />
          );
        }
        if (b.type === "image") {
          return <img key={b.id} src={b.url} alt={b.caption ?? ""} className="mt-2 max-h-72 w-full rounded-lg border border-line-2 object-cover" />;
        }
        return (
          <video key={b.id} src={b.url} controls playsInline className="mt-2 max-h-72 w-full rounded-lg border border-line-2 object-cover" />
        );
      })}
    </div>
  );
}

/** Formulário de escrita — estrelas + editor formatado. */
function ReviewComposer({
  targetName,
  initial,
  onSubmit,
  onCancel,
}: {
  targetName: string;
  initial?: ProfileReview;
  onSubmit: (data: { stars: number; html: string; blocks: ReviewBlock[] }) => void;
  onCancel: () => void;
}) {
  const initialText = initial?.blocks.find((b) => b.type === "text");
  const [stars, setStars] = useState(initial?.stars ?? 5);
  const [hover, setHover] = useState(0);
  const [html, setHtml] = useState(initialText && initialText.type === "text" ? initialText.html : "");
  const [blocks, setBlocks] = useState<ReviewBlock[]>(
    (initial?.blocks ?? []).filter((b) => b.type !== "text"),
  );

  // Estrela é obrigatória; o texto só é exigido se não houver mídia anexada.
  const valid = stars > 0 && (hasContent(html) || blocks.length > 0);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-3.5 rounded-xl border border-lime/25 bg-lime/[0.04] p-3.5">
        <p className="text-[0.78rem] text-muted">
          Sua avaliação sobre <span className="font-medium text-text">{targetName}</span> fica pública
          para toda a rede.
        </p>

        <div className="mt-2.5 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setStars(n)}
              onMouseEnter={() => setHover(n)}
              className="p-0.5"
              aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
            >
              <Star
                className={cn(
                  "h-5 w-5 transition-colors",
                  n <= (hover || stars) ? "fill-amber-300 text-amber-300" : "text-line-2",
                )}
              />
            </button>
          ))}
          <span className="ml-1.5 text-[0.76rem] text-dim">{hover || stars} de 5</span>
        </div>

        <div className="mt-2.5">
          <RichEditor
            html={html}
            blocks={blocks}
            onChangeHtml={setHtml}
            onChangeBlocks={setBlocks}
            placeholder="Conte como foi negociar. Use negrito, listas, links, fotos e vídeos."
          />
        </div>

        <div className="mt-2.5 flex gap-2">
          <button
            onClick={() => onSubmit({ stars, html, blocks })}
            disabled={!valid}
            className={cn(buttonCls("lime", "sm"), "disabled:opacity-40")}
          >
            {initial ? "Salvar alterações" : "Publicar avaliação"}
          </button>
          <button onClick={onCancel} className={buttonCls("ghost", "sm")}>Cancelar</button>
        </div>
      </div>
    </motion.div>
  );
}
