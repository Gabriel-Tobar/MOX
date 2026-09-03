"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock, ShieldCheck, X, XCircle } from "lucide-react";
import { PageHeader, EmptyState, StageBadge } from "@/components/common";
import { Card, SectionTitle, Textarea, Field, buttonCls } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { MiniKpi } from "@/components/dashboard/shared";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { useNotifications } from "@/lib/notifications";
import { familyCover, familyMeta } from "@/lib/meta";
import { compact, money, timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Opportunity } from "@/lib/types";

/**
 * Fila de moderação do ADM. Todo ativo cadastrado passa por aqui antes de existir
 * pro resto da rede — aprovar coloca ele no Mercado na hora, recusar devolve o motivo
 * pro dono ler em Projetos.
 */
export default function AprovacoesPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { opportunities, approveOpportunity, rejectOpportunity } = useData();
  const { push } = useNotifications();
  const toast = useToast();
  const [rejecting, setRejecting] = useState<Opportunity | null>(null);

  const pending = useMemo(
    () =>
      opportunities
        .filter((o) => o.approval === "pendente")
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [opportunities],
  );

  const reviewed = useMemo(
    () =>
      opportunities
        .filter((o) => o.reviewedAt)
        .sort((a, b) => new Date(b.reviewedAt!).getTime() - new Date(a.reviewedAt!).getTime())
        .slice(0, 8),
    [opportunities],
  );

  const approvedCount = opportunities.filter((o) => (o.approval ?? "aprovado") === "aprovado").length;
  const rejectedCount = opportunities.filter((o) => o.approval === "recusado").length;

  function handleApprove(o: Opportunity) {
    approveOpportunity(o.id, user?.name ?? "ADM");
    // O aviso é o que faz "Mercado" brilhar na barra lateral até alguém abrir a página.
    push(`${o.title} entrou no Mercado`, "create", o.id, "/mercado");
    toast("Ativo aprovado e publicado no Mercado", "success");
  }

  function handleReject(o: Opportunity, note: string) {
    rejectOpportunity(o.id, user?.name ?? "ADM", note);
    push(`${o.title} foi recusado na moderação`, "admin", o.id, "/projetos");
    toast("Ativo recusado", "info");
    setRejecting(null);
  }

  return (
    <div>
      <PageHeader
        title="Aprovações"
        subtitle="Ativos aguardando liberação para entrar no Mercado."
        actions={
          pending.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-amber-500/12 px-3 py-1.5 text-[0.8rem] font-medium text-amber-300">
              <Clock className="h-3.5 w-3.5" /> {pending.length} na fila
            </span>
          )
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <MiniKpi icon={<Clock className="h-[18px] w-[18px]" />} label="Aguardando" value={String(pending.length)} accent="amber" />
        <MiniKpi icon={<ShieldCheck className="h-[18px] w-[18px]" />} label="No mercado" value={String(approvedCount)} accent="lime" />
        <MiniKpi icon={<XCircle className="h-[18px] w-[18px]" />} label="Recusados" value={String(rejectedCount)} accent="violet" />
      </div>

      {pending.length === 0 ? (
        <EmptyState label="Nenhum ativo esperando aprovação. Tudo em dia." />
      ) : (
        <div className="space-y-3.5">
          <AnimatePresence initial={false}>
            {pending.map((o) => {
              const meta = familyMeta[o.family];
              return (
                <motion.div
                  key={o.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
                  transition={{ type: "spring", stiffness: 360, damping: 32 }}
                  className="card-surface spot flex flex-col gap-4 overflow-hidden p-0 sm:flex-row"
                >
                  <div className="relative h-40 w-full shrink-0 sm:h-auto sm:w-52">
                    <img src={o.imageUrl ?? familyCover(o.family)} alt="" className="h-full w-full object-cover" />
                    <span
                      className="absolute left-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg bg-black/50 backdrop-blur"
                      style={{ color: meta.accent }}
                    >
                      <FamilyIcon family={o.family} className="h-4 w-4" />
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:py-4 sm:pl-0 sm:pr-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <StageBadge stage={o.stage} />
                      <span className="text-[0.72rem] text-dim">
                        {t(meta.key as DictKey)} · enviado {timeAgo(o.createdAt, lang)}
                      </span>
                    </div>

                    <Link href={`/mercado/${o.id}`} className="mt-1.5">
                      <h3 className="text-[1rem] font-medium leading-snug text-text transition-colors hover:text-lime-soft">
                        {o.title}
                      </h3>
                    </Link>
                    <p className="mt-1 text-[0.78rem] text-dim">
                      {o.company ?? t("common.noInfo")} · {o.location}, {o.country}
                    </p>
                    {o.notes && <p className="mt-2 line-clamp-2 text-[0.8rem] text-muted">{o.notes}</p>}

                    <div className="mt-3 flex flex-wrap gap-2 text-[0.76rem]">
                      <span className="rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1 text-muted">
                        {compact(o.volumeTon, lang)} t
                      </span>
                      <span className="rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1 text-lime-soft">
                        {money(o.estValue, lang)}
                      </span>
                      <span className="rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1 text-muted">
                        Qualidade {o.qualityScore}
                      </span>
                    </div>

                    <div className="mt-auto flex flex-wrap gap-2 pt-3.5">
                      <button onClick={() => handleApprove(o)} className={buttonCls("lime", "sm")}>
                        <Check className="h-3.5 w-3.5" /> Aprovar e publicar
                      </button>
                      <button onClick={() => setRejecting(o)} className={buttonCls("ghost", "sm")}>
                        <X className="h-3.5 w-3.5" /> Recusar
                      </button>
                      <Link href={`/mercado/${o.id}`} className={buttonCls("dark", "sm")}>
                        Ver detalhes
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {reviewed.length > 0 && (
        <Card className="mt-5">
          <SectionTitle title="Decisões recentes" hint="Últimos ativos aprovados ou recusados." />
          <ul className="space-y-2">
            {reviewed.map((o) => (
              <li key={o.id} className="flex items-center gap-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5">
                <span
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                    o.approval === "recusado" ? "bg-rose-500/12 text-rose-300" : "bg-lime/12 text-lime-soft",
                  )}
                >
                  {o.approval === "recusado" ? <XCircle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.84rem] text-text">{o.title}</p>
                  <p className="truncate text-[0.72rem] text-dim">
                    {o.approval === "recusado" ? "Recusado" : "Aprovado"} por {o.reviewedBy ?? t("common.noInfo")} ·{" "}
                    {o.reviewedAt ? timeAgo(o.reviewedAt, lang) : t("common.noInfo")}
                    {o.reviewNote ? ` · "${o.reviewNote}"` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <AnimatePresence>
        {rejecting && (
          <RejectModal
            opportunity={rejecting}
            onClose={() => setRejecting(null)}
            onConfirm={(note) => handleReject(rejecting, note)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function RejectModal({
  opportunity,
  onClose,
  onConfirm,
}: {
  opportunity: Opportunity;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState("");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-line-2 bg-surface p-6 shadow-card"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <XCircle className="h-5 w-5 text-rose-300" /> Recusar ativo
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-4 text-[0.84rem] text-muted">
          <span className="text-text">{opportunity.title}</span> não vai pro Mercado. O motivo abaixo aparece pra quem
          cadastrou, em Projetos.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            onConfirm(note.trim());
          }}
          className="space-y-4"
        >
          <Field label="Motivo da recusa">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: faltam fotos do material e o volume informado não bate com a descrição."
              required
              autoFocus
            />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={buttonCls("ghost", "md", "border-rose-500/40 text-rose-300")}>
              Recusar ativo
            </button>
            <button type="button" onClick={onClose} className={buttonCls("dark", "md")}>
              {t("common.cancel")}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
