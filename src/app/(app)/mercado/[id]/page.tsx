"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { ArrowLeft, Building2, Clock, Eye, Flame, FlaskConical, Heart, MessageCircle, MessagesSquare, Pencil, Star, Trash2, User as UserIcon, XCircle } from "lucide-react";
import { EmptyState, StageBadge } from "@/components/common";
import { ConfirmDialog, buttonCls } from "@/components/ui";
import { Donut } from "@/components/charts";
import { FamilyIcon } from "@/components/family-icon";
import { AssetEditModal } from "@/components/mercado/asset-edit-modal";
import { PublicProfileModal } from "@/components/public-profile-modal";
import { ProfileReviews } from "@/components/reviews/profile-reviews";
import { ProfileRequiredScreen } from "@/components/shell/profile-required";
import { canTradeAssets } from "@/lib/profile-gate";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { familyCover, familyMeta, isGoodAsset } from "@/lib/meta";
import { compact, money, timeAgo, formatDateTime, localeOf, cn } from "@/lib/utils";

export default function OpportunityDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const {
    opportunities,
    companies,
    characterizations,
    deleteOpportunity,
    toggleFavorite,
    isFavorite,
    registerOpportunityInterest,
    registerOpportunityView,
    openConversation,
    restoreTrashItem,
  } = useData();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /** Perfil público aberto ao clicar no responsável pelo ativo. */
  const [profileOf, setProfileOf] = useState<{ id: string; name: string } | null>(null);

  const isAdmin = user?.role === "admin";
  const myCompany = companies.find((c) => c.id === user?.companyId);
  const o = opportunities.find((x) => x.id === params.id);
  const isOwner = !!user && (o?.ownerId === user.id || (!!myCompany && o?.company === myCompany.name));
  const approval = o?.approval ?? "aprovado";

  // Conta a visita uma vez por ativo, por montagem. O ref evita que o re-render
  // disparado pelo próprio incremento vire um loop de contagem.
  const countedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!o || countedRef.current === o.id) return;
    // Dono e ADM não inflam o próprio número — a métrica é sobre o mercado olhando.
    if (isOwner || isAdmin) return;
    if (approval !== "aprovado") return;
    countedRef.current = o.id;
    registerOpportunityView(o.id);
  }, [o, isOwner, isAdmin, approval, registerOpportunityView]);
  const characterization = o?.projectId ? characterizations.find((c) => c.projectId === o.projectId) : undefined;
  const supplier = o?.company ? companies.find((c) => c.name === o.company) : undefined;

  // Perfil incompleto: a pessoa navega o sistema à vontade, mas a ficha do ativo (com o
  // contato de quem anunciou) só abre depois que ela se identifica direito.
  if (!canTradeAssets(user) && !isOwner && !isAdmin) {
    return <ProfileRequiredScreen action="abrir" />;
  }

  if (!o) {
    return (
      <div>
        <EmptyState label={t("market.empty.assets")} />
        <div className="mt-4 flex justify-center">
          <Link href="/mercado" className={buttonCls("dark", "sm")}>
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao mercado
          </Link>
        </div>
      </div>
    );
  }

  const meta = familyMeta[o.family];

  function handleToggleFavorite() {
    if (!o) return;
    const willFavorite = !isFavorite(o.id);
    toggleFavorite(o.id);
    if (willFavorite && myCompany) {
      registerOpportunityInterest({ opportunity: o, companyId: myCompany.id, companyName: myCompany.name, kind: "favorito" });
    }
  }

  /** Abre (ou retoma) a conversa interna com quem anunciou o ativo. */
  function handleTalkToSeller() {
    if (!o || !user || !o.ownerId) return;
    const conversation = openConversation({
      me: { id: user.id, name: user.name },
      other: { id: o.ownerId, name: o.ownerName },
      opportunityId: o.id,
      opportunityTitle: o.title,
    });
    // O interesse conta igual ao do WhatsApp: quem chama pra conversar é lead.
    if (myCompany) {
      registerOpportunityInterest({ opportunity: o, companyId: myCompany.id, companyName: myCompany.name, kind: "contato" });
    }
    router.push(`/chat?c=${conversation.id}`);
  }

  function handleContact() {
    if (!o?.contactPhone) return;
    const digits = o.contactPhone.replace(/\D/g, "");
    const message = t("market.whatsapp.message")
      .replace("{title}", o.title)
      .replace("{name}", user?.name ?? "");
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    if (myCompany) {
      registerOpportunityInterest({ opportunity: o, companyId: myCompany.id, companyName: myCompany.name, kind: "contato" });
    }
  }

  // Ativo fora do ar só é visível pra quem cadastrou e pro ADM — pro resto ele não existe.
  if (approval !== "aprovado" && !isOwner && !isAdmin) {
    return (
      <div>
        <EmptyState label="Este ativo ainda não está disponível no Mercado." />
        <div className="mt-4 flex justify-center">
          <Link href="/mercado" className={buttonCls("dark", "sm")}>
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao mercado
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Aviso de moderação — só quem é dono (ou o ADM) chega a ver esta faixa. */}
      {approval === "pendente" && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3">
          <Clock className="mt-0.5 h-[18px] w-[18px] shrink-0 text-amber-300" />
          <div>
            <p className="text-[0.86rem] font-medium text-amber-200">Aguardando aprovação do ADM</p>
            <p className="mt-0.5 text-[0.8rem] text-amber-200/75">
              Este ativo ainda não aparece no Mercado. Assim que for aprovado, ele entra como novo e
              começa a receber visitas.
            </p>
          </div>
        </div>
      )}
      {approval === "recusado" && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.07] px-4 py-3">
          <XCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-rose-300" />
          <div>
            <p className="text-[0.86rem] font-medium text-rose-200">Ativo recusado na moderação</p>
            {o.reviewNote && <p className="mt-0.5 text-[0.8rem] text-rose-200/75">Motivo: {o.reviewNote}</p>}
          </div>
        </div>
      )}

      {/* Hero — vídeo (quando houver) ou foto de capa, com título sobreposto, estilo página de anúncio.
          Vídeo toca sozinho: autoplay só é permitido pelo navegador quando está mudo. */}
      <div className="relative overflow-hidden rounded-2xl border border-line-2">
        {o.videoUrl ? (
          <video
            src={o.videoUrl}
            autoPlay
            muted
            loop
            playsInline
            className="h-[300px] w-full object-cover sm:h-[400px]"
          />
        ) : (
          /* Sem foto do vendedor, entra a capa ilustrada da família (arte da própria MOX).
             A ilustração é 2:1, então usa uma faixa mais baixa pra não cortar a composição. */
          <img
            src={o.imageUrl ?? familyCover(o.family)}
            alt=""
            className={cn("w-full object-cover", o.imageUrl ? "h-[300px] sm:h-[400px]" : "h-[220px] sm:h-[300px]")}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />

        <Link
          href="/mercado"
          className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-pill bg-black/50 px-3.5 py-2 text-[0.8rem] font-medium text-white backdrop-blur transition-colors hover:bg-black/70"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao mercado
        </Link>

        <div className="absolute right-4 top-4 flex items-center gap-1.5">
          <button
            onClick={handleToggleFavorite}
            title={isFavorite(o.id) ? t("market.favorite.remove") : t("market.favorite.add")}
            className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/90 backdrop-blur transition-colors hover:bg-black/70"
          >
            <Heart className={cn("h-4 w-4", isFavorite(o.id) && "fill-rose-400 text-rose-400")} />
          </button>
          {isAdmin && (
            <>
              <button onClick={() => setEditing(true)} title={t("common.edit")} className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/90 backdrop-blur transition-colors hover:bg-black/70">
                <Pencil className="h-4 w-4" />
              </button>
              <button onClick={() => setDeleting(true)} title={t("common.delete")} className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/90 backdrop-blur transition-colors hover:bg-rose-500/70">
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <StageBadge stage={o.stage} />
            {isGoodAsset(o.favoritesCount) && (
              <span className="inline-flex items-center gap-1 rounded-pill bg-lime px-2.5 py-1 text-[0.7rem] font-semibold text-lime-ink">
                <Flame className="h-3 w-3" /> Ativo bom
              </span>
            )}
            {(o.favoritesCount ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 rounded-pill bg-black/50 px-2.5 py-1 text-[0.7rem] text-white/85 backdrop-blur">
                <Heart className="h-3 w-3 fill-rose-400 text-rose-400" /> {o.favoritesCount} favoritaram
              </span>
            )}
            {(o.viewsCount ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 rounded-pill bg-black/50 px-2.5 py-1 text-[0.7rem] text-white/85 backdrop-blur">
                <Eye className="h-3 w-3" /> {o.viewsCount} {o.viewsCount === 1 ? "visualização" : "visualizações"}
              </span>
            )}
          </div>
          <h1 className="display mt-2 max-w-2xl text-2xl leading-tight text-white sm:text-3xl">{o.title}</h1>
          <p className="mt-1.5 text-[0.9rem] text-white/75">{o.location} · {o.country}{o.company ? ` · ${o.company}` : ""}</p>
        </div>
      </div>

      {/* Faixa de estatísticas — flutua sobre a borda inferior da foto, efeito de card em camada */}
      <div className="relative z-10 -mt-6 px-2 sm:px-4">
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-line-2 bg-surface p-3 shadow-card sm:grid-cols-4 sm:p-4">
          <Stat label="Volume" value={`${compact(o.volumeTon, lang)} t`} />
          <Stat label="Valor estimado" value={money(o.estValue, lang)} accent />
          <Stat label="Qualidade" value={String(o.qualityScore)} />
          <Stat label="Mídia anexada" value={String(o.mediaCount ?? 0)} />
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <div className="space-y-3.5 lg:col-span-2">
          <div className="card-surface p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {o.company && <Row label="Empresa" value={o.company} />}
              {o.contact && <Row label="Contato" value={o.contact} />}
              <div className="flex items-center justify-between gap-3 border-b border-line py-2 text-[0.84rem] last:border-0">
                <span className="shrink-0 text-dim">Responsável</span>
                {o.ownerId ? (
                  <button
                    onClick={() => setProfileOf({ id: o.ownerId, name: o.ownerName })}
                    className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium text-lime-soft transition-colors hover:text-lime"
                  >
                    <UserIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{o.ownerName}</span>
                  </button>
                ) : (
                  <span className="truncate text-right text-text">{o.ownerName}</span>
                )}
              </div>
              {o.deadline && <Row label="Prazo" value={new Date(o.deadline).toLocaleDateString(localeOf(lang))} />}
              <Row label="Atualizado" value={formatDateTime(o.updatedAt, lang)} />
              {o.projectId && <Row label="Projeto" value={o.projectId} />}
            </div>

            {o.notes && (
              <div className="mt-4">
                <p className="mb-1.5 text-[0.72rem] uppercase tracking-wide text-dim">Notas</p>
                <p className="rounded-xl border border-line-2 bg-surface-2 p-3 text-[0.84rem] text-muted">{o.notes}</p>
              </div>
            )}
          </div>

          {characterization && (
            <div className="card-surface p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime-soft">
                  <FlaskConical className="h-[18px] w-[18px]" />
                </span>
                <h3 className="display text-lg text-text">Caracterização técnica</h3>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[auto_1fr]">
                <div className="flex justify-center">
                  <Donut segments={characterization.composition.map((c) => ({ value: c.pct }))} size={112} centerLabel={`${characterization.purityPct}%`} centerSub={t("char.purity")} />
                </div>
                <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  <Row label={t("char.subcomponents")} value={characterization.subcomponents || "—"} />
                  <Row label={t("char.contamination")} value={characterization.contamination || "—"} />
                  {characterization.markets.length > 0 && (
                    <div className="sm:col-span-2"><Row label={t("char.markets")} value={characterization.markets.join(" · ")} /></div>
                  )}
                  {characterization.comments && (
                    <div className="sm:col-span-2"><Row label={t("char.comments")} value={characterization.comments} /></div>
                  )}
                </div>
              </div>
            </div>
          )}
          {/* Reputação de quem anuncia: quem chega no ativo lê e escreve aqui mesmo. */}
          {o.ownerId && (
            <div className="card-surface p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime-soft">
                  <Star className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <h3 className="display text-lg text-text">Avaliações de {o.ownerName}</h3>
                  <p className="text-[0.76rem] text-dim">O que a rede diz sobre quem anunciou este ativo.</p>
                </div>
              </div>
              <ProfileReviews
                targetKind="user"
                targetId={o.ownerId}
                targetName={o.ownerName}
                opportunityId={o.id}
                opportunityTitle={o.title}
              />
            </div>
          )}
        </div>

        {/* Sidebar de ação */}
        <div className="space-y-3.5">
          {o.company && (
            <div className="card-surface p-5">
              <p className="mb-3 text-[0.68rem] font-medium uppercase tracking-[0.14em] text-dim">Fornecedor</p>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-3 font-display text-sm text-lime-soft">
                  {o.company.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-text">{o.company}</p>
                  {supplier ? (
                    <p className="flex items-center gap-1 text-[0.76rem] text-dim">
                      <Star className="h-3 w-3 fill-amber-300 text-amber-300" /> {supplier.rating.toFixed(1)} · {supplier.dealsCount} negócios
                    </p>
                  ) : (
                    <p className="flex items-center gap-1 text-[0.76rem] text-dim"><Building2 className="h-3 w-3" /> {o.country}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="card-surface space-y-2.5 p-5">
            <button onClick={handleToggleFavorite} className={cn(buttonCls(isFavorite(o.id) ? "dark" : "lime", "md"), "w-full")}>
              <Heart className={cn("h-4 w-4", isFavorite(o.id) && "fill-rose-400 text-rose-400")} />
              {isFavorite(o.id) ? t("market.favorite.remove") : t("market.favorite.add")}
            </button>
            {/* Conversa dentro do sistema é o caminho principal; o WhatsApp continua
                como atalho pra quem prefere sair pro celular. */}
            {!isOwner && !!user && !!o.ownerId && (
              <button onClick={handleTalkToSeller} className={cn(buttonCls("lime", "md"), "w-full")}>
                <MessagesSquare className="h-4 w-4" /> Falar com o vendedor
              </button>
            )}
            {!isAdmin && o.contactPhone && (
              <button onClick={handleContact} className={cn(buttonCls("dark", "md"), "w-full")}>
                <MessageCircle className="h-4 w-4" /> {t("market.contact")}
              </button>
            )}
            <p className="pt-1 text-center text-[0.72rem] text-dim">Atualizado {timeAgo(o.updatedAt, lang)}</p>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {editing && <AssetEditModal opportunity={o} onClose={() => setEditing(false)} />}
        {profileOf && (
          <PublicProfileModal
            userId={profileOf.id}
            fallbackName={profileOf.name}
            opportunityId={o.id}
            opportunityTitle={o.title}
            onClose={() => setProfileOf(null)}
          />
        )}
      </AnimatePresence>

      {deleting && (
        <ConfirmDialog
          title={t("common.delete")}
          description={o.title}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          danger
          onConfirm={() => {
            const trashId = deleteOpportunity(o.id);
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
            setDeleting(false);
          }}
          onCancel={() => setDeleting(false)}
        />
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="text-center">
      <div className={cn("text-[1.05rem] font-medium", accent ? "text-lime-soft" : "text-text")}>{value}</div>
      <div className="text-[0.66rem] text-dim">{label}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-1.5">
      <span className="shrink-0 text-dim">{label}</span>
      <span className="text-right text-text">{value}</span>
    </div>
  );
}
