"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Circle, Clock, GripVertical, ListTodo, Pencil, Plus, Timer, Trash2, User, X } from "lucide-react";
import { PageHeader, KpiCard } from "@/components/common";
import { Card, Field, Input, Textarea, Select, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { cn, localeOf } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { AdminTask, TaskStatus } from "@/lib/types";

const STATUSES: TaskStatus[] = ["aberta", "em_andamento", "concluida"];

const statusMeta: Record<TaskStatus, { icon: typeof Circle; dot: string; cls: string }> = {
  aberta: { icon: Circle, dot: "bg-sky-400", cls: "text-sky-300 bg-sky-500/10 ring-sky-500/30" },
  em_andamento: { icon: Timer, dot: "bg-amber-400", cls: "text-amber-300 bg-amber-500/10 ring-amber-500/30" },
  concluida: { icon: CheckCircle2, dot: "bg-lime-soft", cls: "text-lime-soft bg-lime/10 ring-lime/30" },
};

export default function TasksPage() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { tasks, addTask, updateTask, deleteTask, restoreTrashItem } = useData();
  const [editing, setEditing] = useState<AdminTask | "new" | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null);

  const byStatus = useMemo(() => {
    const map: Record<TaskStatus, AdminTask[]> = { aberta: [], em_andamento: [], concluida: [] };
    tasks.forEach((tk) => map[tk.status].push(tk));
    return map;
  }, [tasks]);

  const open = byStatus.aberta.length;
  const inProgress = byStatus.em_andamento.length;
  const done = byStatus.concluida.length;
  const overdue = tasks.filter((tk) => tk.status !== "concluida" && tk.dueAt && new Date(tk.dueAt).getTime() < Date.now()).length;

  function remove(tk: AdminTask) {
    const trashId = deleteTask(tk.id);
    toast(t("task.deleted"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId); toast(t("common.restored"), "success"); } });
  }

  function onDrop(status: TaskStatus) {
    if (dragId) {
      const tk = tasks.find((x) => x.id === dragId);
      if (tk && tk.status !== status) updateTask(tk.id, { status });
    }
    setDragId(null);
    setOverStatus(null);
  }

  return (
    <div>
      <PageHeader
        title={t("task.title")}
        subtitle={t("task.subtitle")}
        actions={
          <button onClick={() => setEditing("new")} className={buttonCls("lime", "md")}>
            <Plus className="h-4 w-4" /> {t("task.new")}
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <KpiCard label={t("task.kpi.open")} value={String(open)} icon={<Circle className="h-[18px] w-[18px]" />} accent="sky" />
        <KpiCard label={t("task.kpi.inProgress")} value={String(inProgress)} icon={<Timer className="h-[18px] w-[18px]" />} accent="amber" />
        <KpiCard label={t("task.kpi.done")} value={String(done)} icon={<CheckCircle2 className="h-[18px] w-[18px]" />} accent="lime" />
        <KpiCard label={t("task.kpi.overdue")} value={String(overdue)} icon={<Clock className="h-[18px] w-[18px]" />} accent="violet" />
      </div>

      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {STATUSES.map((status) => {
          const col = byStatus[status];
          const meta = statusMeta[status];
          const isOver = overStatus === status;
          return (
            <div
              key={status}
              onDragOver={(e) => { e.preventDefault(); setOverStatus(status); }}
              onDragLeave={() => setOverStatus((cur) => (cur === status ? null : cur))}
              onDrop={() => onDrop(status)}
              className={cn(
                "flex w-[300px] shrink-0 flex-col rounded-2xl border bg-surface/60 p-3 transition-colors",
                isOver ? "border-lime/50 bg-lime/[0.05]" : "border-line-2",
              )}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", meta.dot)} />
                  <span className="truncate text-[0.9rem] font-medium text-text">{t(`task.status.${status}` as DictKey)}</span>
                  <span className="shrink-0 rounded-pill bg-surface-3 px-2 py-0.5 text-[0.7rem] text-dim">{col.length}</span>
                </div>
                <button
                  onClick={() => setEditing("new")}
                  className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft"
                  title={t("task.new")}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-2.5">
                {col.length === 0 ? (
                  <div className={cn("grid place-items-center rounded-xl border border-dashed py-8 text-[0.74rem] transition-colors", isOver ? "border-lime/40 text-lime-soft" : "border-line-2 text-dim")}>
                    {t("task.empty")}
                  </div>
                ) : (
                  <AnimatePresence>
                    {col.map((tk) => (
                      <TaskCard
                        key={tk.id}
                        task={tk}
                        dragging={dragId === tk.id}
                        onDragStart={() => setDragId(tk.id)}
                        onDragEnd={() => { setDragId(null); setOverStatus(null); }}
                        onEdit={() => setEditing(tk)}
                        onDelete={() => remove(tk)}
                      />
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {editing && <TaskModal task={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Card (Kanban) ---------------- */
function TaskCard({ task: tk, dragging, onDragStart, onDragEnd, onEdit, onDelete }: {
  task: AdminTask; dragging: boolean; onDragStart: () => void; onDragEnd: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const { t, lang } = useI18n();
  const late = tk.status !== "concluida" && tk.dueAt && new Date(tk.dueAt).getTime() < Date.now();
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
          <p className="text-[0.92rem] font-medium text-text">{tk.title}</p>
          {tk.description && <p className="mt-0.5 line-clamp-2 text-[0.76rem] text-dim">{tk.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.72rem] text-dim">
            <span className="inline-flex items-center gap-1"><User className="h-3 w-3" /> {tk.assignee}</span>
            {tk.dueAt && (
              <span className={late ? "text-rose-300" : ""}>
                {new Date(tk.dueAt).toLocaleDateString(localeOf(lang))}
                {late && ` · ${t("task.overdue")}`}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button onClick={onEdit} className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface text-muted hover:text-lime-soft" title={t("common.edit")}>
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button onClick={onDelete} className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface text-dim hover:text-rose-300" title={t("comp.expel")}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function TaskModal({ task, onClose }: { task: AdminTask | null; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { addTask, updateTask } = useData();

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [assignee, setAssignee] = useState(task?.assignee ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "aberta");
  const [dueAt, setDueAt] = useState(task?.dueAt ? task.dueAt.slice(0, 10) : "");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !assignee.trim()) return;
    const patch = {
      title: title.trim(),
      description: description.trim() || undefined,
      assignee: assignee.trim(),
      status,
      dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
    };
    if (task) updateTask(task.id, patch);
    else addTask(patch);
    toast(t("task.saved"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <ListTodo className="h-5 w-5 text-lime-soft" /> {task ? t("common.edit") : t("task.new")}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("task.field.title")}><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
          <Field label={t("task.field.description")}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("task.field.assignee")}><Input value={assignee} onChange={(e) => setAssignee(e.target.value)} required /></Field>
            <Field label={t("task.field.status")}>
              <Select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                <option value="aberta">{t("task.status.aberta")}</option>
                <option value="em_andamento">{t("task.status.em_andamento")}</option>
                <option value="concluida">{t("task.status.concluida")}</option>
              </Select>
            </Field>
          </div>
          <Field label={t("task.field.dueAt")}><Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} /></Field>

          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
