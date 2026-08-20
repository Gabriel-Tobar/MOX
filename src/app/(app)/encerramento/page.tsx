"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Archive,
  Trophy,
  XCircle,
  ShieldCheck,
  ShieldOff,
  CheckCircle2,
  User,
  Plus,
  Pencil,
  Trash2,
  X,
  GripVertical,
} from "lucide-react";
import { PageHeader, KpiCard, Timestamps } from "@/components/common";
import { Field, Input, Select, Textarea, Button, Badge } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { money, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Closure } from "@/lib/types";

const outcomeMeta: Record<Closure["outcome"], { cls: string; key: DictKey; icon: typeof Trophy }> = {
  ganha: { cls: "text-lime-soft bg-lime/10 ring-lime/30", key: "close.outcome.ganha", icon: Trophy },
  perdida: { cls: "text-rose-300 bg-rose-500/10 ring-rose-500/30", key: "close.outcome.perdida", icon: XCircle },
  arquivada: { cls: "text-dim bg-surface-3 ring-line-2", key: "close.outcome.arquivada", icon: Archive },
};

const reasons: Closure["reason"][] = ["operacao-concluida", "sem-fit", "inatividade", "compliance", "solicitacao"];

function moveItem<T extends { id: string }>(list: T[], fromId: string, toId: string): T[] {
  const from = list.findIndex((x) => x.id === fromId);
  const to = list.findIndex((x) => x.id === toId);
  if (from === -1 || to === -1 || from === to) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export default function ClosurePage() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { closures, reorderClosures, deleteClosure, restoreTrashItem } = useData();

  const [editing, setEditing] = useState<Closure | "new" | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const won = closures.filter((c) => c.outcome === "ganha").length;
  const recovered = closures.reduce((a, c) => a + (c.finalValue ?? 0), 0);
  const verified = closures.filter((c) => c.destinationVerified).length;

  function onDrop(targetId: string) {
    if (dragId && dragId !== targetId) reorderClosures(moveItem(closures, dragId, targetId));
    setDragId(null);
    setOverId(null);
  }

  return (
    <div>
      <PageHeader
        title={t("close.title")}
        subtitle={t("close.subtitle")}
        actions={<Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> {t("close.new")}</Button>}
      />

      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <KpiCard label={t("close.title")} value={String(closures.length)} icon={<Archive className="h-[18px] w-[18px]" />} info={t("tip.close.total")} />
        <KpiCard label={t("close.outcome.ganha")} value={String(won)} icon={<Trophy className="h-[18px] w-[18px]" />} accent="lime" info={t("tip.close.won")} />
        <KpiCard label="Valor recuperado" value={money(recovered, lang)} icon={<CheckCircle2 className="h-[18px] w-[18px]" />} accent="sky" info={t("tip.close.recovered")} />
        <KpiCard label={t("close.destination")} value={`${verified}/${closures.length}`} icon={<ShieldCheck className="h-[18px] w-[18px]" />} accent="violet" info={t("tip.close.verified")} />
      </div>

      <div className="mb-3 mt-4 flex items-center gap-2 text-[0.76rem] text-dim">
        <GripVertical className="h-3.5 w-3.5" /> {t("proj.reorder")}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {closures.map((c) => {
          const O = outcomeMeta[c.outcome];
          return (
            <motion.div
              key={c.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: dragId === c.id ? 0.4 : 1, y: 0 }}
              draggable
              onDragStart={() => setDragId(c.id)}
              onDragEnd={() => { setDragId(null); setOverId(null); }}
              onDragOver={(e) => { e.preventDefault(); setOverId(c.id); }}
              onDrop={(e) => { e.preventDefault(); onDrop(c.id); }}
              className={cn(
                "card-surface spot cursor-grab p-4 transition-colors active:cursor-grabbing",
                overId === c.id && dragId !== c.id && "border-lime/50 bg-lime/[0.04]",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset", O.cls)}>
                  <O.icon className="h-4 w-4" />
                </span>
                <Badge className={cn("ring-1", O.cls)}>{t(O.key)}</Badge>
              </div>

              <p className="mt-2.5 truncate font-medium text-text">{c.companyName}</p>
              <p className="mt-1 line-clamp-2 text-[0.78rem] leading-relaxed text-muted">{c.summary}</p>

              <div className="mt-3 flex items-center justify-between text-[0.76rem]">
                <span className="text-dim">{t(`close.reason.${c.reason}` as DictKey)}</span>
                {c.finalValue != null && <span className="font-medium text-lime-soft">{money(c.finalValue, lang)}</span>}
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                <Badge className={c.destinationVerified ? "text-lime-soft bg-lime/10 ring-lime/30" : "text-dim bg-surface-3 ring-line-2"}>
                  {c.destinationVerified ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
                  {t("close.destination")}
                </Badge>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                <span className="inline-flex items-center gap-1 text-[0.68rem] text-dim">
                  <User className="h-3 w-3" /> {c.closedBy}
                </span>
                <Timestamps createdAt={c.createdAt} compact />
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                <IconBtn onClick={() => setEditing(c)} title={t("common.edit")} className="flex-1"><Pencil className="h-4 w-4" /></IconBtn>
                <IconBtn onClick={() => { const trashId = deleteClosure(c.id); toast(`${t("common.delete")} ✓`, "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } }); }} title={t("common.delete")} danger className="flex-1"><Trash2 className="h-4 w-4" /></IconBtn>
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {editing && <ClosureModal closure={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>
    </div>
  );
}

function IconBtn({ children, onClick, title, danger, className }: { children: React.ReactNode; onClick: () => void; title: string; danger?: boolean; className?: string }) {
  return (
    <button onClick={onClick} title={title} className={cn("grid h-8 place-items-center rounded-lg border border-line-2 bg-surface-2 transition-colors", danger ? "text-dim hover:text-rose-300 hover:border-rose-500/40" : "text-muted hover:text-lime-soft hover:border-lime/40", className)}>
      {children}
    </button>
  );
}

/* ---------------- Modal criar/editar ---------------- */
function ClosureModal({ closure, onClose }: { closure: Closure | null; onClose: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const { addClosure, updateClosure } = useData();
  const isEdit = !!closure;

  const [companyName, setCompanyName] = useState(closure?.companyName ?? "");
  const [reason, setReason] = useState<Closure["reason"]>(closure?.reason ?? "operacao-concluida");
  const [outcome, setOutcome] = useState<Closure["outcome"]>(closure?.outcome ?? "ganha");
  const [finalValue, setFinalValue] = useState(String(closure?.finalValue ?? ""));
  const [materialTon, setMaterialTon] = useState(String(closure?.materialTon ?? ""));
  const [destinationVerified, setDestinationVerified] = useState(closure?.destinationVerified ?? false);
  const [summary, setSummary] = useState(closure?.summary ?? "");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) return toast(t("close.title"), "error");
    const patch = {
      companyName: companyName.trim(),
      reason,
      outcome,
      finalValue: finalValue ? Number(finalValue) : undefined,
      materialTon: materialTon ? Number(materialTon) : undefined,
      destinationVerified,
      summary: summary.trim(),
    };
    if (isEdit && closure) {
      updateClosure(closure.id, patch);
      toast(`${t("common.edit")} ✓`, "success");
    } else {
      addClosure({ ...patch, closedBy: user?.name ?? "Você" });
      toast(`${t("close.new")} ✓`, "success");
    }
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{isEdit ? t("common.edit") : t("close.new")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("pipe.company")}><Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("close.reason")}>
              <Select value={reason} onChange={(e) => setReason(e.target.value as Closure["reason"])}>
                {reasons.map((r) => <option key={r} value={r}>{t(`close.reason.${r}` as DictKey)}</option>)}
              </Select>
            </Field>
            <Field label={t("close.outcome")}>
              <Select value={outcome} onChange={(e) => setOutcome(e.target.value as Closure["outcome"])}>
                <option value="ganha">{t("close.outcome.ganha")}</option>
                <option value="perdida">{t("close.outcome.perdida")}</option>
                <option value="arquivada">{t("close.outcome.arquivada")}</option>
              </Select>
            </Field>
            <Field label={t("close.final")}><Input type="number" min={0} value={finalValue} onChange={(e) => setFinalValue(e.target.value)} placeholder="0" /></Field>
            <Field label={t("close.materialTon")}><Input type="number" min={0} value={materialTon} onChange={(e) => setMaterialTon(e.target.value)} placeholder="0" /></Field>
          </div>
          <Field label={t("proj.summary")}><Textarea value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
          <label className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3">
            <input type="checkbox" checked={destinationVerified} onChange={(e) => setDestinationVerified(e.target.checked)} className="h-4 w-4 accent-lime" />
            <span className="text-[0.86rem] text-text">{t("close.destination")}</span>
          </label>
          <div className="flex gap-2">
            <Button type="submit"><Plus className="h-4 w-4" /> {t("common.save")}</Button>
            <Button type="button" variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
