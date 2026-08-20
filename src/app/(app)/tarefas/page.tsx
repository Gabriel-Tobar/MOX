"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AtSign, CheckCircle2, Circle, Clock, GripVertical, ListTodo, Pencil, Plus, Timer, Trash2, User, X } from "lucide-react";
import { PageHeader, KpiCard } from "@/components/common";
import { Card, Field, Input, Textarea, Select, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { cn, localeOf } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { AdminTask, InternalStaffMember, TaskStatus } from "@/lib/types";

const STATUSES: TaskStatus[] = ["aberta", "em_andamento", "concluida"];

const statusMeta: Record<TaskStatus, { icon: typeof Circle; dot: string; cls: string }> = {
  aberta: { icon: Circle, dot: "bg-sky-400", cls: "text-sky-300 bg-sky-500/10 ring-sky-500/30" },
  em_andamento: { icon: Timer, dot: "bg-amber-400", cls: "text-amber-300 bg-amber-500/10 ring-amber-500/30" },
  concluida: { icon: CheckCircle2, dot: "bg-lime-soft", cls: "text-lime-soft bg-lime/10 ring-lime/30" },
};

export default function TasksPage() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { tasks, updateTask, deleteTask, restoreTrashItem, internalStaff } = useData();
  const [editing, setEditing] = useState<{ task: AdminTask | null; status?: TaskStatus } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null);
  /** Quadro de uma pessoa: mostra o que ela é responsável + tudo em que foi citada com "@". */
  const [person, setPerson] = useState<string | null>(null);

  const visible = useMemo(
    () => (person ? tasks.filter((tk) => tk.assignee === person || (tk.mentions ?? []).includes(person)) : tasks),
    [tasks, person],
  );

  const byStatus = useMemo(() => {
    const map: Record<TaskStatus, AdminTask[]> = { aberta: [], em_andamento: [], concluida: [] };
    visible.forEach((tk) => map[tk.status].push(tk));
    return map;
  }, [visible]);

  const open = byStatus.aberta.length;
  const inProgress = byStatus.em_andamento.length;
  const done = byStatus.concluida.length;
  const overdue = visible.filter((tk) => tk.status !== "concluida" && tk.dueAt && new Date(tk.dueAt).getTime() < Date.now()).length;

  function remove(tk: AdminTask) {
    const trashId = deleteTask(tk.id);
    toast(t("task.deleted"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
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
          <button onClick={() => setEditing({ task: null })} className={buttonCls("lime", "md")}>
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

      {internalStaff.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[0.72rem] uppercase tracking-wide text-dim">Quadro de</span>
          <button
            onClick={() => setPerson(null)}
            className={cn(
              "rounded-pill px-3 py-1.5 text-[0.78rem] transition-colors",
              person === null ? "bg-text font-medium text-bg" : "border border-line-2 bg-surface-2 text-muted hover:text-text",
            )}
          >
            {t("common.all")}
          </button>
          {internalStaff.map((m) => {
            const count = tasks.filter((tk) => tk.assignee === m.name || (tk.mentions ?? []).includes(m.name)).length;
            return (
              <button
                key={m.id}
                onClick={() => setPerson((cur) => (cur === m.name ? null : m.name))}
                title={m.cargo}
                className={cn(
                  "rounded-pill px-3 py-1.5 text-[0.78rem] transition-colors",
                  person === m.name ? "bg-text font-medium text-bg" : "border border-line-2 bg-surface-2 text-muted hover:text-text",
                )}
              >
                {m.name} <span className="opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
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
                "flex min-h-[180px] flex-col rounded-2xl border bg-surface/60 p-3 transition-colors",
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
                  onClick={() => setEditing({ task: null, status })}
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
                        onEdit={() => setEditing({ task: tk })}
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
        {editing && <TaskModal task={editing.task} initialStatus={editing.status} onClose={() => setEditing(null)} />}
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
          {tk.mentions && tk.mentions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {tk.mentions.map((n) => (
                <span key={n} className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[0.68rem] text-violet-300">
                  <AtSign className="h-2.5 w-2.5" />{n}
                </span>
              ))}
            </div>
          )}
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

/**
 * Descrição com citação por "@": ao digitar @ aparece a lista da Equipe interna e a escolha
 * entra no texto como "@Nome". Quem é citado passa a ver a tarefa no quadro dele.
 */
function MentionTextarea({
  value,
  onChange,
  staff,
}: {
  value: string;
  onChange: (v: string) => void;
  staff: InternalStaffMember[];
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [token, setToken] = useState<{ start: number; term: string } | null>(null);

  const matches = token
    ? staff.filter((m) => m.name.toLowerCase().includes(token.term.toLowerCase())).slice(0, 6)
    : [];

  function handle(v: string, caret: number) {
    onChange(v);
    const before = v.slice(0, caret);
    // "@" seguido de até 24 caracteres sem quebra de linha, e colado no início ou depois de espaço.
    const m = /(^|\s)@([^\n@]{0,24})$/.exec(before);
    setToken(m ? { start: caret - m[2].length - 1, term: m[2] } : null);
  }

  function pick(name: string) {
    if (!token) return;
    const next = `${value.slice(0, token.start)}@${name} ${value.slice(token.start + token.term.length + 1)}`;
    onChange(next);
    setToken(null);
    requestAnimationFrame(() => {
      const pos = token.start + name.length + 2;
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  }

  return (
    <div className="relative">
      <Textarea
        ref={ref}
        value={value}
        onChange={(e) => handle(e.target.value, e.target.selectionStart ?? e.target.value.length)}
        onBlur={() => setTimeout(() => setToken(null), 120)}
        placeholder="Ex: revisar contas com @"
      />
      {matches.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-line-2 bg-surface-2 p-1.5 shadow-card">
          {matches.map((m) => (
            <button
              key={m.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(m.name)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[0.84rem] text-muted transition-colors hover:bg-surface-3 hover:text-text"
            >
              <AtSign className="h-3.5 w-3.5 shrink-0 text-violet-300" />
              <span className="truncate">{m.name}</span>
              <span className="ml-auto shrink-0 truncate text-[0.72rem] text-dim">{m.cargo}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TaskModal({ task, initialStatus, onClose }: { task: AdminTask | null; initialStatus?: TaskStatus; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { addTask, updateTask, internalStaff } = useData();

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [assignee, setAssignee] = useState(task?.assignee ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? initialStatus ?? "aberta");
  const [dueAt, setDueAt] = useState(task?.dueAt ? task.dueAt.slice(0, 10) : "");

  /** Citação é o que está escrito: quem some do texto some da lista, sem precisar de outro controle. */
  const mentioned = internalStaff.filter((m) => `${title} ${description}`.includes(`@${m.name}`)).map((m) => m.name);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (!assignee.trim()) return toast("Escolha um responsável da Equipe interna", "error");
    const patch = {
      title: title.trim(),
      description: description.trim() || undefined,
      assignee: assignee.trim(),
      mentions: mentioned.length ? mentioned : undefined,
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
          <Field
            label={t("task.field.description")}
            hint="Escreva @ pra citar alguém da equipe: a tarefa passa a aparecer no quadro dessa pessoa também."
          >
            <MentionTextarea value={description} onChange={setDescription} staff={internalStaff} />
          </Field>

          {mentioned.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5">
              <span className="text-[0.72rem] text-dim">Também vai aparecer pra:</span>
              {mentioned.map((n) => (
                <span key={n} className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-0.5 text-[0.72rem] text-violet-300">
                  <AtSign className="h-2.5 w-2.5" />{n}
                </span>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("task.field.assignee")} hint="Só gente da Equipe interna (cadastro em Administração).">
              <Select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                {!assignee && <option value="">Selecione uma pessoa</option>}
                {/* Tarefa antiga com responsável fora do cadastro continua aparecendo, pra não trocar o nome sozinho. */}
                {!!assignee && !internalStaff.some((m) => m.name === assignee) && <option value={assignee}>{assignee}</option>}
                {internalStaff.map((m) => <option key={m.id} value={m.name}>{m.name} · {m.cargo}</option>)}
              </Select>
            </Field>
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
