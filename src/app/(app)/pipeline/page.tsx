"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  User,
  Clock,
  DollarSign,
  ChevronRight,
  ChevronLeft,
  GripVertical,
  TrendingUp,
  Wallet,
  Trophy,
  Percent,
  Activity,
  CircleDollarSign,
  AlertCircle,
  LayoutGrid,
  Rows3,
  Tag,
  Columns3,
} from "lucide-react";
import { PageHeader } from "@/components/common";
import { ConfirmDialog, Field, Input, Select, TagInput, buttonCls } from "@/components/ui";
import { InfoTip } from "@/components/info-tip";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { useNotifications } from "@/lib/notifications";
import { money, timeAgo, cn } from "@/lib/utils";
import type { Deal, PipelineStage } from "@/lib/types";

type View = "kanban" | "list";

/** Paleta das colunas do funil — cor é dado (hex), não classe Tailwind, porque o estágio é criado por quem usa. */
const stageColors = ["#8B93A7", "#38BDF8", "#22D3EE", "#A78BFA", "#F472B6", "#FBBF24", "#F97316", "#84CC16", "#34D399", "#FB7185"];

export default function PipelinePage() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { user } = useAuth();
  const {
    deals,
    companies,
    pipelineStages,
    addDeal,
    updateDeal,
    moveDeal,
    deleteDeal,
    addPipelineStage,
    updatePipelineStage,
    deletePipelineStage,
    reorderPipelineStage,
    restoreTrashItem,
  } = useData();
  const { push, hasRef } = useNotifications();

  /** O funil é de quem usa: qualquer conta monta as próprias colunas (não é privilégio de ADM). */
  const canManage = !!user;

  const [view, setView] = useState<View>("kanban");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [modal, setModal] = useState<{ deal: Deal | null; stage?: string } | null>(null);
  const [stageModal, setStageModal] = useState<PipelineStage | "new" | null>(null);
  const [deletingStage, setDeletingStage] = useState<PipelineStage | null>(null);

  const stages = useMemo(() => [...pipelineStages].sort((a, b) => a.order - b.order), [pipelineStages]);
  const stageById = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages]);
  /** Estágio some da lista (config antiga no navegador) → trata como aberto, pra o negócio não sumir das contas. */
  const kindOf = (stageId: string) => stageById.get(stageId)?.kind ?? "aberto";
  const labelOf = (stageId: string) => stageById.get(stageId)?.label ?? stageId;

  /* ---------- estatísticas ---------- */
  const active = deals.filter((d) => kindOf(d.stage) === "aberto");
  const totalOpen = active.reduce((a, d) => a + d.value, 0);
  const forecast = active.reduce((a, d) => a + d.value * (stageById.get(d.stage)?.prob ?? 0), 0);
  const wonDeals = deals.filter((d) => kindOf(d.stage) === "ganho");
  const won = wonDeals.reduce((a, d) => a + d.value, 0);
  const wonCount = wonDeals.length;
  const lostCount = deals.filter((d) => kindOf(d.stage) === "perdido").length;
  const conv = wonCount + lostCount ? Math.round((wonCount / (wonCount + lostCount)) * 100) : 0;
  const avgTicket = deals.length ? deals.reduce((a, d) => a + d.value, 0) / deals.length : 0;
  const overdueDeals = active.filter((d) => new Date(d.nextActionAt).getTime() < Date.now());

  const byStage = useMemo(
    () => Object.fromEntries(stages.map((s) => [s.id, deals.filter((d) => d.stage === s.id)])) as Record<string, Deal[]>,
    [deals, stages],
  );

  // Automação (V2): avisa uma vez por negócio quando a ação vence — sem duplicar a cada re-render.
  useEffect(() => {
    overdueDeals.forEach((d) => {
      if (!hasRef(d.id, "overdue")) {
        push(`${d.companyName}: ${d.nextAction}`, "overdue", d.id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals]);

  function onDrop(stageId: string) {
    if (dragId) {
      const d = deals.find((x) => x.id === dragId);
      if (d && d.stage !== stageId) {
        moveDeal(dragId, stageId, user?.name);
        const msg = `${d.companyName} → ${labelOf(stageId)}`;
        toast(msg, "success");
        push(msg, "move", d.id);
      }
    }
    setDragId(null);
    setOverStage(null);
  }

  function changeStage(id: string, stageId: string) {
    const d = deals.find((x) => x.id === id);
    if (!d || d.stage === stageId) return;
    moveDeal(id, stageId, user?.name);
    const msg = `${d.companyName} → ${labelOf(stageId)}`;
    toast(msg, "success");
    push(msg, "move", id);
  }

  function removeDeal(d: Deal) {
    const trashId = deleteDeal(d.id);
    toast(`${d.companyName}: ${t("common.delete")}`, "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
    push(`${t("common.delete")}: ${d.companyName}`, "delete", d.id);
  }

  function removeStage(s: PipelineStage) {
    setDeletingStage(null);
    if (deletePipelineStage(s.id)) toast(`Coluna "${s.label}" excluída`, "success");
    else toast("Mova os negócios dessa coluna antes de excluir", "error");
  }

  return (
    <div>
      <PageHeader
        title={t("pipe.title")}
        subtitle={t("pipe.subtitle")}
        actions={
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-0.5 rounded-xl border border-line-2 bg-surface-2 p-1">
              <ViewBtn active={view === "kanban"} onClick={() => setView("kanban")} icon={<LayoutGrid className="h-4 w-4" />} label={t("pipe.view.kanban")} />
              <ViewBtn active={view === "list"} onClick={() => setView("list")} icon={<Rows3 className="h-4 w-4" />} label={t("pipe.view.list")} />
            </div>
            <button onClick={() => setModal({ deal: null })} className={buttonCls("lime", "md")}>
              <Plus className="h-4 w-4" /> {t("pipe.add")}
            </button>
          </div>
        }
      />

      {/* ---------- Estatísticas ---------- */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-6">
        <Stat icon={<Wallet className="h-[18px] w-[18px]" />} label={t("pipe.total")} value={money(totalOpen, lang)} info={t("tip.pipe.total")} accent="lime" />
        <Stat icon={<TrendingUp className="h-[18px] w-[18px]" />} label={t("pipe.forecast")} value={money(forecast, lang)} info={t("tip.pipe.forecast")} accent="sky" />
        <Stat icon={<Trophy className="h-[18px] w-[18px]" />} label={t("pipe.won")} value={money(won, lang)} info={t("tip.pipe.won")} accent="violet" />
        <Stat icon={<Percent className="h-[18px] w-[18px]" />} label={t("pipe.conversion")} value={`${conv}%`} info={t("tip.pipe.conversion")} accent="amber" />
        <Stat icon={<Activity className="h-[18px] w-[18px]" />} label={t("pipe.active")} value={String(active.length)} info={t("tip.pipe.active")} accent="lime" />
        <Stat icon={<CircleDollarSign className="h-[18px] w-[18px]" />} label={t("pipe.avgTicket")} value={money(avgTicket, lang)} info={t("tip.pipe.avgTicket")} accent="sky" />
      </div>

      {overdueDeals.length > 0 && (
        <div className="mt-3.5 flex items-center gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.07] px-3.5 py-3 text-[0.84rem] text-rose-300">
          <AlertCircle className="h-4 w-4" /> <b>{overdueDeals.length}</b> {t("pipe.overdue").toLowerCase()}
        </div>
      )}

      {/* ---------- Visualização ---------- */}
      <div className="mt-4">
        {view === "kanban" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {stages.map((s, i) => {
              const col = byStage[s.id] ?? [];
              const sum = col.reduce((a, d) => a + d.value, 0);
              const isOver = overStage === s.id;
              return (
                <motion.div
                  layout
                  key={s.id}
                  onDragOver={(e) => { e.preventDefault(); setOverStage(s.id); }}
                  onDragLeave={() => setOverStage((cur) => (cur === s.id ? null : cur))}
                  onDrop={() => onDrop(s.id)}
                  className={cn(
                    "group/col flex flex-col rounded-2xl border bg-surface/60 p-3 transition-colors",
                    isOver ? "border-lime/50 bg-lime/[0.05]" : "border-line-2",
                  )}
                >
                  <div className="mb-3 px-1">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                      <span className="truncate text-[0.9rem] font-medium text-text">{s.label}</span>
                      <span className="shrink-0 rounded-pill bg-surface-3 px-2 py-0.5 text-[0.7rem] text-dim">{col.length}</span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-1 gap-y-1.5">
                      <span className="truncate text-[0.78rem] font-medium text-muted">{money(sum, lang)}</span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {/* No touch não existe hover: nessas telas os controles ficam sempre à mostra. */}
                        {canManage && (
                          <div className="flex items-center gap-0.5 transition-opacity focus-within:opacity-100 lg:opacity-0 lg:group-hover/col:opacity-100">
                            <ColBtn onClick={() => reorderPipelineStage(s.id, -1)} disabled={i === 0} title="Mover pra esquerda"><ChevronLeft className="h-3.5 w-3.5" /></ColBtn>
                            <ColBtn onClick={() => reorderPipelineStage(s.id, 1)} disabled={i === stages.length - 1} title="Mover pra direita"><ChevronRight className="h-3.5 w-3.5" /></ColBtn>
                            <ColBtn onClick={() => setStageModal(s)} title="Editar coluna"><Pencil className="h-3 w-3" /></ColBtn>
                            <ColBtn onClick={() => setDeletingStage(s)} title="Excluir coluna" danger><Trash2 className="h-3 w-3" /></ColBtn>
                          </div>
                        )}
                        <button
                          onClick={() => setModal({ deal: null, stage: s.id })}
                          className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft"
                          title={t("pipe.add")}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2.5">
                    {col.length === 0 ? (
                      <div className={cn("grid place-items-center rounded-xl border border-dashed py-8 text-[0.74rem] transition-colors", isOver ? "border-lime/40 text-lime-soft" : "border-line-2 text-dim")}>
                        {t("pipe.empty")}
                      </div>
                    ) : (
                      <AnimatePresence>
                        {col.map((d) => (
                          <DealCard
                            key={d.id}
                            deal={d}
                            open={s.kind === "aberto"}
                            onDragStart={() => setDragId(d.id)}
                            onDragEnd={() => { setDragId(null); setOverStage(null); }}
                            dragging={dragId === d.id}
                            onEdit={() => setModal({ deal: d })}
                            onDelete={() => removeDeal(d)}
                          />
                        ))}
                      </AnimatePresence>
                    )}
                  </div>
                </motion.div>
              );
            })}

            {canManage && (
              <motion.button
                layout
                onClick={() => setStageModal("new")}
                className="grid min-h-[140px] place-items-center rounded-2xl border border-dashed border-line-2 bg-surface/30 p-3 text-[0.82rem] text-dim transition-colors hover:border-lime/40 hover:text-lime-soft"
              >
                <span className="inline-flex flex-col items-center gap-1.5">
                  <Columns3 className="h-5 w-5" />
                  Nova coluna
                </span>
              </motion.button>
            )}
          </div>
        ) : (
          <ListView deals={deals} stages={stages} onEdit={(d) => setModal({ deal: d })} onDelete={removeDeal} onStageChange={changeStage} />
        )}
      </div>

      <AnimatePresence>
        {modal && (
          <DealModal
            deal={modal.deal}
            initialStage={modal.stage}
            stages={stages}
            companies={companies}
            onClose={() => setModal(null)}
            onSave={(data) => {
              if (!modal.deal) {
                const d = addDeal(data);
                toast(`${t("pipe.newDeal")} ✓`, "success");
                push(`${t("pipe.newDeal")}: ${d.companyName}`, "create", d.id);
              } else {
                const prevStage = modal.deal.stage;
                updateDeal(modal.deal.id, { ...data, updatedBy: user?.name });
                toast(`${t("common.edit")} ✓`, "success");
                if (data.stage !== prevStage) push(`${data.companyName} → ${labelOf(data.stage)}`, "move", modal.deal.id);
              }
              setModal(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {stageModal && (
          <StageModal
            stage={stageModal === "new" ? null : stageModal}
            onClose={() => setStageModal(null)}
            onSave={(data) => {
              if (stageModal === "new") {
                addPipelineStage(data);
                toast(`Coluna "${data.label}" criada`, "success");
              } else {
                updatePipelineStage(stageModal.id, data);
                toast(`${t("common.edit")} ✓`, "success");
              }
              setStageModal(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deletingStage && (
          <ConfirmDialog
            title="Excluir coluna"
            description={`${deletingStage.label} — os negócios precisam ser movidos antes.`}
            confirmLabel={t("common.delete")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => removeStage(deletingStage)}
            onCancel={() => setDeletingStage(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Toggle de visualização ---------------- */
function ViewBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.78rem] font-medium transition-colors",
        active ? "bg-lime text-lime-ink" : "text-muted hover:text-text",
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

/* ---------------- Botãozinho de gestão da coluna ---------------- */
function ColBtn({ children, onClick, title, disabled, danger }: { children: React.ReactNode; onClick: () => void; title: string; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={cn(
        "grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors",
        disabled ? "cursor-not-allowed opacity-30" : danger ? "hover:border-rose-500/40 hover:text-rose-300" : "hover:border-lime/40 hover:text-lime-soft",
      )}
    >
      {children}
    </button>
  );
}

/* ---------------- Card (Kanban) ---------------- */
function DealCard({ deal: d, open, onDragStart, onDragEnd, dragging, onEdit, onDelete }: {
  deal: Deal; open: boolean; onDragStart: () => void; onDragEnd: () => void; dragging: boolean; onEdit: () => void; onDelete: () => void;
}) {
  const { t, lang } = useI18n();
  const late = open && new Date(d.nextActionAt).getTime() < Date.now();
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: dragging ? 0.4 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className="group cursor-grab rounded-xl border border-line-2 bg-surface-2 p-3.5 shadow-card active:cursor-grabbing"
    >
      <div className="flex items-start gap-2">
        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-dim" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.92rem] font-medium text-text">{d.companyName}</p>
          {d.opportunityTitle && <p className="mt-0.5 truncate text-[0.76rem] text-dim">{d.opportunityTitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button onClick={onEdit} className="grid h-7 w-7 place-items-center rounded-md text-dim hover:text-lime-soft" title={t("common.edit")}><Pencil className="h-3.5 w-3.5" /></button>
          <button onClick={onDelete} className="grid h-7 w-7 place-items-center rounded-md text-dim hover:text-rose-300" title={t("common.delete")}><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5 text-[0.98rem] font-semibold text-lime-soft">
        <DollarSign className="h-4 w-4" />{money(d.value, lang)}
      </div>

      {d.tags && d.tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {d.tags.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-1 text-[0.7rem] text-violet-300">
              <Tag className="h-2.5 w-2.5" />{tag}
            </span>
          ))}
        </div>
      )}

      <div className={cn("mt-2.5 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[0.76rem]", late ? "border-rose-500/25 bg-rose-500/[0.06] text-rose-300" : "border-line-2 bg-surface text-muted")}>
        <ChevronRight className="mt-0.5 h-3 w-3 shrink-0" />
        <span className="line-clamp-2">{d.nextAction}</span>
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[0.72rem] text-dim">
        <span className="inline-flex min-w-0 items-center gap-1"><User className="h-3 w-3 shrink-0" /><span className="truncate">{d.owner}</span></span>
        <span className={cn("inline-flex shrink-0 items-center gap-1", late && "text-rose-300")}><Clock className="h-3 w-3" />{timeAgo(d.nextActionAt, lang)}</span>
      </div>
      {d.updatedBy && (
        <p className="mt-1.5 truncate text-[0.7rem] text-dim">{t("pipe.updatedBy")}: <span className="text-muted">{d.updatedBy}</span></p>
      )}
    </motion.div>
  );
}

/* ---------------- Visualização em Lista (CRM profissional) ---------------- */
function ListView({
  deals,
  stages,
  onEdit,
  onDelete,
  onStageChange,
}: {
  deals: Deal[];
  stages: PipelineStage[];
  onEdit: (d: Deal) => void;
  onDelete: (d: Deal) => void;
  onStageChange: (id: string, stage: string) => void;
}) {
  const { t } = useI18n();
  const [sortKey, setSortKey] = useState<"value" | "updated">("updated");

  const sorted = useMemo(
    () =>
      [...deals].sort((a, b) =>
        sortKey === "value" ? b.value - a.value : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
    [deals, sortKey],
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-line-2">
      <div className="hidden grid-cols-[1.7fr_0.9fr_1.3fr_0.9fr_1.6fr_0.8fr_auto] gap-3 border-b border-line-2 bg-surface-2 px-4 py-2.5 text-[0.66rem] uppercase tracking-wide text-dim md:grid">
        <span>{t("pipe.col.company")}</span>
        <button onClick={() => setSortKey("value")} className={cn("text-left transition-colors hover:text-muted", sortKey === "value" && "text-lime-soft")}>{t("pipe.col.value")}</button>
        <span>{t("pipe.col.status")}</span>
        <span>{t("pipe.col.owner")}</span>
        <span>{t("pipe.col.next")}</span>
        <button onClick={() => setSortKey("updated")} className={cn("text-left transition-colors hover:text-muted", sortKey === "updated" && "text-lime-soft")}>{t("pipe.col.updated")}</button>
        <span />
      </div>
      <div className="divide-y divide-line-2 bg-surface">
        {sorted.map((d) => (
          <ListRow key={d.id} deal={d} stages={stages} onEdit={() => onEdit(d)} onDelete={() => onDelete(d)} onStageChange={onStageChange} />
        ))}
        {sorted.length === 0 && <div className="p-8 text-center text-[0.82rem] text-dim">{t("common.empty")}</div>}
      </div>
    </div>
  );
}

function ListRow({
  deal: d,
  stages,
  onEdit,
  onDelete,
  onStageChange,
}: {
  deal: Deal;
  stages: PipelineStage[];
  onEdit: () => void;
  onDelete: () => void;
  onStageChange: (id: string, stage: string) => void;
}) {
  const { t, lang } = useI18n();
  const late = (stages.find((s) => s.id === d.stage)?.kind ?? "aberto") === "aberto" && new Date(d.nextActionAt).getTime() < Date.now();
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-4 py-3.5 text-[0.82rem] md:grid-cols-[1.7fr_0.9fr_1.3fr_0.9fr_1.6fr_0.8fr_auto] md:items-center md:gap-3">
      <div className="col-span-2 min-w-0 md:col-span-1">
        <p className="truncate font-medium text-text">{d.companyName}</p>
        {d.opportunityTitle && <p className="truncate text-[0.72rem] text-dim">{d.opportunityTitle}</p>}
        {d.tags && d.tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {d.tags.map((tag) => (
              <span key={tag} className="inline-flex items-center gap-0.5 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[0.62rem] text-violet-300">
                <Tag className="h-2 w-2" />{tag}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="font-medium text-lime-soft md:font-normal">{money(d.value, lang)}</div>
      <select
        value={d.stage}
        onChange={(e) => onStageChange(d.id, e.target.value)}
        className="w-full rounded-lg border border-line-2 bg-surface-2 px-2 py-1.5 text-[0.76rem] text-text outline-none transition-colors focus:border-lime"
      >
        {stages.map((s) => (
          <option key={s.id} value={s.id}>{s.label}</option>
        ))}
      </select>
      <div className="truncate text-muted">{d.owner}</div>
      <div className={cn("truncate", late ? "text-rose-300" : "text-muted")}>{d.nextAction}</div>
      <div className={cn("text-[0.74rem]", late ? "text-rose-300" : "text-dim")}>
        {timeAgo(d.updatedAt, lang)}
        {d.updatedBy && <span className="block text-[0.64rem] text-dim">{t("pipe.updatedBy")}: {d.updatedBy}</span>}
      </div>
      <div className="col-span-2 flex items-center gap-1 md:col-span-1 md:justify-end">
        <button onClick={onEdit} className="grid h-7 w-7 place-items-center rounded-md text-dim hover:text-lime-soft" title={t("common.edit")}><Pencil className="h-3.5 w-3.5" /></button>
        <button onClick={onDelete} className="grid h-7 w-7 place-items-center rounded-md text-dim hover:text-rose-300" title={t("common.delete")}><Trash2 className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  );
}

/* ---------------- Modal criar/editar negócio ---------------- */
function DealModal({ deal, initialStage, stages, companies, onClose, onSave }: {
  deal: Deal | null;
  initialStage?: string;
  stages: PipelineStage[];
  companies: { id: string; name: string }[];
  onClose: () => void;
  onSave: (d: { companyId: string; companyName: string; value: number; owner: string; nextAction: string; stage: string; opportunityTitle?: string; tags?: string[] }) => void;
}) {
  const { t } = useI18n();
  const [companyId, setCompanyId] = useState(deal?.companyId ?? companies[0]?.id ?? "");
  const [value, setValue] = useState(String(deal?.value ?? ""));
  const [owner, setOwner] = useState(deal?.owner ?? "Ana Costa");
  const [nextAction, setNextAction] = useState(deal?.nextAction ?? "");
  const [stage, setStage] = useState(deal?.stage ?? initialStage ?? stages[0]?.id ?? "");
  const [oppTitle, setOppTitle] = useState(deal?.opportunityTitle ?? "");
  const [tags, setTags] = useState<string[]>(deal?.tags ?? []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const company = companies.find((c) => c.id === companyId);
    if (!company) return;
    onSave({ companyId, companyName: company.name, value: Number(value) || 0, owner, nextAction: nextAction || "Definir próxima ação", stage, opportunityTitle: oppTitle || undefined, tags: tags.length ? tags : undefined });
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{deal ? t("common.edit") : t("pipe.newDeal")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("pipe.company")}>
            <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Oportunidade / ativo"><Input value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} placeholder="Ex: 12 transformadores" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("pipe.value")}><Input type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" /></Field>
            <Field label={t("common.status")}>
              <Select value={stage} onChange={(e) => setStage(e.target.value)}>
                {stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={t("pipe.next")}><Input value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Ex: Enviar proposta" /></Field>
          <Field label="Responsável"><Input value={owner} onChange={(e) => setOwner(e.target.value)} /></Field>
          <Field label={t("pipe.tags")} hint={t("pipe.tags.hint")}>
            <TagInput value={tags} onChange={setTags} placeholder={t("pipe.tags.placeholder")} />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}><Plus className="h-4 w-4" /> {t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- Modal criar/editar coluna do funil ---------------- */
function StageModal({ stage, onClose, onSave }: {
  stage: PipelineStage | null;
  onClose: () => void;
  onSave: (data: Omit<PipelineStage, "id" | "order">) => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [label, setLabel] = useState(stage?.label ?? "");
  const [color, setColor] = useState(stage?.color ?? stageColors[1]);
  const [kind, setKind] = useState<PipelineStage["kind"]>(stage?.kind ?? "aberto");
  const [prob, setProb] = useState(String(Math.round((stage?.prob ?? 0.3) * 100)));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return toast("Dê um nome pra coluna", "error");
    // Ganho/perdido têm probabilidade fixa — só o estágio aberto entra no forecast com peso próprio.
    const p = kind === "ganho" ? 1 : kind === "perdido" ? 0 : Math.min(100, Math.max(0, Number(prob) || 0)) / 100;
    onSave({ label: label.trim(), color, kind, prob: p });
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{stage ? "Editar coluna" : "Nova coluna"}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nome da coluna">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex: Visita técnica agendada" autoFocus />
          </Field>

          <Field label="Cor">
            <div className="flex flex-wrap gap-2">
              {stageColors.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn("h-8 w-8 rounded-lg transition-transform", color === c ? "scale-110 ring-2 ring-offset-2 ring-offset-surface" : "hover:scale-105")}
                  style={{ background: c, ...(color === c ? { boxShadow: `0 0 0 2px ${c}` } : {}) }}
                  title={c}
                />
              ))}
            </div>
          </Field>

          <Field label="Tipo de estágio" hint="Define como a coluna entra nas estatísticas do funil.">
            <Select value={kind} onChange={(e) => setKind(e.target.value as PipelineStage["kind"])}>
              <option value="aberto">Em aberto (negócio ainda rolando)</option>
              <option value="ganho">Ganho (negócio fechado)</option>
              <option value="perdido">Perdido</option>
            </Select>
          </Field>

          {kind === "aberto" && (
            <Field label="Chance de fechar (%)" hint="Peso desse estágio no forecast — quanto mais adiantado no funil, maior.">
              <Input type="number" min={0} max={100} value={prob} onChange={(e) => setProb(e.target.value)} />
            </Field>
          )}

          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function Stat({ icon, label, value, info, accent }: { icon: React.ReactNode; label: string; value: string; info?: string; accent: "lime" | "sky" | "violet" | "amber" }) {
  const cls = { lime: "text-lime-soft bg-lime/10", sky: "text-sky-300 bg-sky-500/10", violet: "text-violet-300 bg-violet-500/10", amber: "text-amber-300 bg-amber-500/10" }[accent];
  return (
    <div className="card-surface spot p-3.5">
      <div className="flex items-start justify-between">
        <span className={cn("grid h-8 w-8 place-items-center rounded-lg", cls)}>{icon}</span>
        {info && <InfoTip text={info} />}
      </div>
      <div className="mt-2.5 display text-lg leading-none text-text">{value}</div>
      <div className="mt-1 text-[0.72rem] text-muted">{label}</div>
    </div>
  );
}
