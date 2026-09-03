"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Hash,
  Copy,
  GripVertical,
  Pencil,
  Trash2,
  ArrowRight,
  Circle,
  PauseCircle,
  CheckCircle2,
  X,
  Clock,
  Users,
  FileText,
  Image as ImageIcon,
  GitBranch,
  Building2,
  CalendarClock,
  UploadCloud,
  Star,
  Sparkles,
  ShieldCheck,
  ShieldOff,
  Fingerprint,
  Video,
  Search,
  FileEdit,
  Bot,
  Boxes,
} from "lucide-react";
import { PageHeader, PipelineBadge, Timestamps, EmptyState } from "@/components/common";
import { Card, SectionTitle, Field, Input, Select, Textarea, Button, Badge, Progress, ConfirmDialog, buttonCls } from "@/components/ui";
import { AssetBoard } from "@/components/projetos/asset-board";
import { AdminClientFolders } from "@/components/projetos/admin-client-folders";
import { FamilyIcon } from "@/components/family-icon";
import { InfoTip } from "@/components/info-tip";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { useNotifications } from "@/lib/notifications";
import { familyList, familyMeta } from "@/lib/meta";
import { rankBuyers } from "@/lib/matching";
import { money, formatDateTime, timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { AssetDraft, MaterialFamily, Project, ProjectFile } from "@/lib/types";

const statusMeta = {
  ativo: { icon: Circle, cls: "text-lime-soft bg-lime/10 ring-lime/30" },
  pausado: { icon: PauseCircle, cls: "text-amber-300 bg-amber-500/10 ring-amber-500/30" },
  encerrado: { icon: CheckCircle2, cls: "text-dim bg-surface-3 ring-line-2" },
} as const;

/** Move um item de uma lista (por id) para a posição de outro — usado no drag & drop nativo. */
function moveItem<T extends { id: string }>(list: T[], fromId: string, toId: string): T[] {
  const from = list.findIndex((x) => x.id === fromId);
  const to = list.findIndex((x) => x.id === toId);
  if (from === -1 || to === -1 || from === to) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export default function ProjectsPage() {
  const { t } = useI18n();
  const toast = useToast();
  const { user } = useAuth();
  const { projects, reorderProjects, deleteProject, restoreTrashItem } = useData();
  const isAdmin = user?.role === "admin";

  const [editing, setEditing] = useState<Project | "new" | null>(null);
  const [viewing, setViewing] = useState<Project | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const filtered = useMemo(
    () =>
      projects.filter(
        (p) => p.id.toLowerCase().includes(q.toLowerCase()) || p.name.toLowerCase().includes(q.toLowerCase()),
      ),
    [projects, q],
  );

  function copyId(id: string) {
    navigator.clipboard?.writeText(id);
    toast(`${t("proj.id")} ${id}`, "info");
  }

  function onDrop(targetId: string) {
    if (dragId && dragId !== targetId) {
      reorderProjects(moveItem(projects, dragId, targetId));
    }
    setDragId(null);
    setOverId(null);
  }

  // Usuário comum: Projetos é o quadro dos ativos DELE — pastas, etiquetas e desempenho.
  // A lista de projetos (MOX-2026-xxxx) some daqui: era estrutura interna da operação e
  // mostrava o que era dos outros.
  if (!isAdmin) {
    return (
      <div>
        <PageHeader
          title={t("proj.title")}
          subtitle="Seus ativos, do jeito que você organizar, e como cada um está indo."
          actions={
            <Link href="/oportunidade" className={buttonCls("lime", "md")}>
              <Plus className="h-4 w-4" /> Novo ativo
            </Link>
          }
        />
        <AssetBoard />
        <DraftsSection />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("proj.title")}
        subtitle="Seus ativos e a carteira de cada cliente da rede."
        actions={
          <Link href="/oportunidade" className={buttonCls("lime", "md")}>
            <Plus className="h-4 w-4" /> Novo ativo
          </Link>
        }
      />

      {/* Mesmo sendo ADM, o quadro de cima é o dos ativos DELE — com pastas e etiquetas
          próprias, igual a qualquer conta. */}
      <AssetBoard />

      {/* E abaixo, a carteira da operação: uma pasta por cliente. */}
      <AdminClientFolders />

      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[0.76rem] text-dim">
          <GripVertical className="h-3.5 w-3.5" /> {t("proj.reorder")}
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 sm:w-72">
          <Search className="h-4 w-4 text-dim" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("proj.search")}
            className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState label={q ? t("proj.searchEmpty") : t("proj.empty")} />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              dragging={dragId === p.id}
              over={overId === p.id}
              onDragStart={() => setDragId(p.id)}
              onDragEnd={() => { setDragId(null); setOverId(null); }}
              onDragOver={() => setOverId(p.id)}
              onDrop={() => onDrop(p.id)}
              onCopy={() => copyId(p.id)}
              onOpen={() => setViewing(p)}
              onEdit={() => setEditing(p)}
              onDelete={() => { const trashId = deleteProject(p.id); toast(t("proj.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } }); }}
            />
          ))}
        </div>
      )}

      {/* Rascunhos: cadastro de ativo que ficou pela metade. Fica aqui até a pessoa
          terminar ou decidir excluir — nada se perde por sair no meio do caminho. */}
      <DraftsSection />

      <AnimatePresence>
        {editing && <ProjectModal project={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
        {viewing && <ProjectDrawer project={projects.find((x) => x.id === viewing.id) ?? viewing} onClose={() => setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} />}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Card quadrado (arrastável) ---------------- */
function ProjectCard({
  project: p,
  dragging,
  over,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onCopy,
  onOpen,
  onEdit,
  onDelete,
}: {
  project: Project;
  dragging: boolean;
  over: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onCopy: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, lang } = useI18n();
  const meta = familyMeta[p.family];
  const St = statusMeta[p.status];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: dragging ? 0.4 : 1, y: 0 }}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={(e) => { e.preventDefault(); onDragOver(); }}
      onDrop={(e) => { e.preventDefault(); onDrop(); }}
      className={cn(
        "card-surface spot flex cursor-grab flex-col p-4 transition-colors active:cursor-grabbing",
        over && !dragging && "border-lime/50 bg-lime/[0.04]",
      )}
    >
      {/* topo: família + status */}
      <div className="flex items-start justify-between">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
          <FamilyIcon family={p.family} className="h-5 w-5" />
        </span>
        <Badge className={cn("ring-1", St.cls)}><St.icon className="h-3 w-3" /> {t(`proj.status.${p.status}` as DictKey)}</Badge>
      </div>

      {/* ID + nome */}
      <button onClick={onCopy} className="group mt-3 inline-flex w-fit items-center gap-1 rounded-md border border-line-2 bg-surface-2 px-2 py-1 font-mono text-[0.68rem] text-lime-soft transition-colors hover:border-lime/40" title={t("proj.id")}>
        <Hash className="h-3 w-3" />{p.id}
        <Copy className="h-2.5 w-2.5 opacity-0 transition-opacity group-hover:opacity-100" />
      </button>
      <h3 className="mt-2 line-clamp-2 text-[0.95rem] font-medium leading-snug text-text">{p.name}</h3>
      <p className="mt-1 line-clamp-1 text-[0.76rem] text-dim">{p.company || t(meta.key as DictKey)}</p>

      {/* stats */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
          <div className="text-[0.8rem] font-medium text-text">{p.totalVolumeTon}t</div>
          <div className="text-[0.6rem] text-dim">{t("common.volume")}</div>
        </div>
        <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
          <div className="truncate px-1 text-[0.8rem] font-medium text-text">{money(p.estValue, lang)}</div>
          <div className="text-[0.6rem] text-dim">{t("common.value")}</div>
        </div>
      </div>

      {/* progresso */}
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[0.66rem]">
          <span className="inline-flex items-center gap-1 text-dim">{t("proj.progress")} <InfoTip text={t("tip.proj.progress")} /></span>
          <span className="text-dim">{p.progress}%</span>
        </div>
        <Progress value={p.progress} />
      </div>

      {/* rodapé: timestamp + ações */}
      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
        <Timestamps createdAt={p.createdAt} updatedAt={p.updatedAt} compact />
      </div>
      <div className="mt-2.5 flex items-center gap-1.5">
        <IconBtn onClick={onOpen} title={t("proj.open")} className="flex-1"><ArrowRight className="h-4 w-4" /></IconBtn>
        <IconBtn onClick={onEdit} title={t("proj.edit")} className="flex-1"><Pencil className="h-4 w-4" /></IconBtn>
        <IconBtn onClick={onDelete} title={t("proj.delete")} danger className="flex-1"><Trash2 className="h-4 w-4" /></IconBtn>
      </div>
    </motion.div>
  );
}

/* ---------------- Rascunhos ---------------- */
function DraftsSection() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { drafts, deleteDraft, restoreTrashItem } = useData();
  const [deleting, setDeleting] = useState<AssetDraft | null>(null);

  const mine = useMemo(
    () => (user?.role === "admin" ? drafts : drafts.filter((d) => d.ownerId === user?.id)),
    [drafts, user],
  );

  if (mine.length === 0) return null;

  return (
    <Card className="mt-5">
      <SectionTitle
        title="Rascunhos"
        hint="Ativos que você começou a cadastrar e não terminou. Continue de onde parou ou exclua."
      />
      <div className="space-y-2">
        {mine.map((d) => {
          const meta = familyMeta[d.family];
          return (
            <div key={d.id} className="flex items-center gap-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
                <FamilyIcon family={d.family} className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.86rem] font-medium text-text">{d.title || "Sem título"}</p>
                <p className="truncate text-[0.72rem] text-dim">
                  {d.company || t("common.noInfo")} · editado {timeAgo(d.updatedAt, lang)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={() => router.push(`/oportunidade?rascunho=${d.id}`)}
                  className={buttonCls("dark", "sm")}
                >
                  <FileEdit className="h-3.5 w-3.5" /> Continuar
                </button>
                <IconBtn onClick={() => setDeleting(d)} title={t("common.delete")} danger>
                  <Trash2 className="h-4 w-4" />
                </IconBtn>
              </div>
            </div>
          );
        })}
      </div>

      {deleting && (
        <ConfirmDialog
          title={t("common.delete")}
          description={deleting.title || "Rascunho sem título"}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          danger
          onConfirm={() => {
            const trashId = deleteDraft(deleting.id);
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
            setDeleting(null);
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </Card>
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
function ProjectModal({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { addProject, updateProject } = useData();
  const isEdit = !!project;

  const [name, setName] = useState(project?.name ?? "");
  const [family, setFamily] = useState<MaterialFamily>(project?.family ?? "solar");
  const [status, setStatus] = useState<Project["status"]>(project?.status ?? "ativo");
  const [company, setCompany] = useState(project?.company ?? "");
  const [contact, setContact] = useState(project?.contact ?? "");
  const [deadline, setDeadline] = useState(project?.deadline?.slice(0, 10) ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [progress, setProgress] = useState(project?.progress ?? 5);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast(t("proj.title"), "error");
    // Descrição vazia é gravada vazia: guardar um texto de placeholder no banco faria
    // o projeto "ter" uma descrição que ninguém escreveu.
    const patch = { name: name.trim(), family, status, company, contact, deadline: deadline || undefined, description: description.trim(), progress };
    if (isEdit && project) {
      updateProject(project.id, patch);
      toast(`${t("proj.edit")} ✓`, "success");
    } else {
      const p = addProject({ ...patch });
      toast(`${t("proj.new")}: ${p.id}`, "success");
    }
    onClose();
  }

  return (
    <Overlay onClose={onClose}>
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{isEdit ? t("proj.edit") : t("proj.new")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("proj.title")}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Repotenciação Solar Nordeste" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("opp.field.assetType")}>
              <Select value={family} onChange={(e) => setFamily(e.target.value as MaterialFamily)}>
                {familyList.map((f) => <option key={f} value={f}>{t(familyMeta[f].key as DictKey)}</option>)}
              </Select>
            </Field>
            <Field label={t("common.status")}>
              <Select value={status} onChange={(e) => setStatus(e.target.value as Project["status"])}>
                <option value="ativo">{t("proj.status.ativo")}</option>
                <option value="pausado">{t("proj.status.pausado")}</option>
                <option value="encerrado">{t("proj.status.encerrado")}</option>
              </Select>
            </Field>
            <Field label={t("proj.company")}><Input value={company} onChange={(e) => setCompany(e.target.value)} /></Field>
            <Field label={t("opp.field.contact")}><Input value={contact} onChange={(e) => setContact(e.target.value)} /></Field>
          </div>
          <Field label={t("opp.field.deadline")}><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
          <Field label={t("common.details")}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
          <Field label={`${t("proj.progress")}: ${progress}%`}>
            <input type="range" min={0} max={100} value={progress} onChange={(e) => setProgress(Number(e.target.value))} className="w-full accent-lime" />
          </Field>
          <div className="flex gap-2">
            <Button type="submit"><Plus className="h-4 w-4" /> {t("common.save")}</Button>
            <Button type="button" variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          </div>
        </form>
      </motion.div>
    </Overlay>
  );
}

/* ---------------- Drawer de detalhe (Resumo/Timeline/Negociações/Compradores/Passaporte) ---------------- */
function ProjectDrawer({ project: p, onClose, onEdit }: { project: Project; onClose: () => void; onEdit: () => void }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const push = useNotifications().push;
  const { deals, companies, closures, projects, opportunities, addDeal, addProjectFile, removeProjectFile, moveOpportunityToProject } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const meta = familyMeta[p.family];
  const linked = deals.filter((d) => d.projectId === p.id);
  const myAssets = opportunities.filter((o) => p.opportunityIds.includes(o.id));
  const otherProjects = projects.filter((op) => op.id !== p.id);
  const timeline = [...(p.timeline ?? [])].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  const suggested = rankBuyers(companies, p.family, 3).filter(
    (c) => !linked.some((d) => d.companyId === c.id),
  );
  const destination = closures.find((c) => c.companyName === p.company);

  function onFiles(list: FileList | null) {
    if (!list?.length) return;
    Array.from(list).forEach((f) => {
      const kind: ProjectFile["kind"] = f.type.startsWith("image/") ? "foto" : f.type.startsWith("video/") ? "video" : "documento";
      addProjectFile(p.id, { name: f.name, kind, addedBy: user?.name ?? "Você" });
    });
    toast(t("proj.files.add") + " ✓", "success");
  }

  function addToPipeline(companyId: string, companyName: string) {
    addDeal({
      companyId,
      companyName,
      value: p.estValue,
      owner: user?.name ?? "Você",
      nextAction: "Primeiro contato",
      stage: "nao_contatada",
      opportunityTitle: p.name,
      projectId: p.id,
    });
    push(`${t("match.added")}: ${companyName}`, "create");
    toast(t("match.added"), "success");
  }

  return (
    <Overlay onClose={onClose} align="right">
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-md flex-col border-l border-line-2 bg-surface">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <span className="font-mono text-[0.8rem] text-lime-soft">{p.id}</span>
          <div className="flex items-center gap-1">
            <IconBtn onClick={onEdit} title={t("proj.edit")}><Pencil className="h-4 w-4" /></IconBtn>
            <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-dim hover:text-text"><X className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Resumo */}
          <div>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}><FamilyIcon family={p.family} className="h-5 w-5" /></span>
              <div>
                <h3 className="display text-lg text-text">{p.name}</h3>
                <p className="text-[0.78rem] text-dim">{t(meta.key as DictKey)}</p>
              </div>
            </div>
            <p className="mt-3 text-[0.85rem] leading-relaxed text-muted">{p.description}</p>
          </div>

          {/* Métricas */}
          <div className="grid grid-cols-2 gap-2.5">
            <DrawerStat icon={<Building2 className="h-4 w-4" />} label={t("proj.company")} value={p.company ?? t("common.noInfo")} />
            <DrawerStat icon={<CalendarClock className="h-4 w-4" />} label={t("proj.deadline")} value={p.deadline ? formatDateTime(p.deadline, lang).split(" ").slice(0, 3).join(" ") : t("common.noInfo")} />
            <DrawerStat icon={<FileText className="h-4 w-4" />} label={t("proj.files")} value={String(p.filesCount ?? 0)} />
            <DrawerStat icon={<ImageIcon className="h-4 w-4" />} label={t("proj.photos")} value={String(p.photosCount ?? 0)} />
          </div>

          {/* Progresso */}
          <div>
            <div className="mb-1.5 flex justify-between text-[0.78rem]">
              <span className="inline-flex items-center gap-1.5 text-muted">{t("proj.progress")} <InfoTip text={t("tip.proj.progress")} /></span>
              <span className="font-medium text-lime-soft">{p.progress}%</span>
            </div>
            <Progress value={p.progress} />
          </div>

          {/* Ativos deste projeto — dá pra mudar o destino de cada um pra outro projeto,
              é a organização manual até a IA de organização automática existir (nota abaixo). */}
          <div>
            <p className="mb-2 flex items-center gap-2 text-[0.78rem] font-medium text-muted">
              <Boxes className="h-4 w-4 text-lime-soft" /> Ativos deste projeto ({myAssets.length})
            </p>
            {myAssets.length === 0 ? (
              <p className="text-[0.78rem] text-dim">Nenhum ativo vinculado ainda.</p>
            ) : (
              <div className="space-y-2">
                {myAssets.map((o) => (
                  <div key={o.id} className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `${familyMeta[o.family].accent}1a`, color: familyMeta[o.family].accent }}>
                      <FamilyIcon family={o.family} className="h-3.5 w-3.5" />
                    </span>
                    <p className="min-w-0 flex-1 truncate text-[0.8rem] text-text">{o.title}</p>
                    {otherProjects.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          moveOpportunityToProject(o.id, e.target.value);
                          toast(`${o.title} movido de projeto`, "success");
                          e.target.value = "";
                        }}
                        className="w-32 shrink-0 rounded-lg border border-line-2 bg-surface px-2 py-1.5 text-[0.7rem] text-muted outline-none"
                        title="Mover para outro projeto"
                      >
                        <option value="">Mover p/...</option>
                        {otherProjects.map((op) => (
                          <option key={op.id} value={op.id}>{op.id} · {op.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>
            )}
            <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-dashed border-line-2 bg-surface-2 px-3 py-2.5 text-[0.72rem] text-dim">
              <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-soft" />
              Em breve uma IA vai sugerir automaticamente o projeto certo para cada ativo novo — por enquanto, a organização é manual, aqui e no cadastro.
            </p>
          </div>

          {/* Equipe */}
          {p.team && p.team.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-[0.78rem] font-medium text-muted"><Users className="h-4 w-4 text-lime-soft" /> {t("proj.team")}</p>
              <div className="flex flex-wrap gap-1.5">
                {p.team.map((m) => <Badge key={m} className="bg-surface-3 text-muted ring-line-2">{m}</Badge>)}
              </div>
            </div>
          )}

          {/* Documentos e mídia (V2 — upload de documentos) */}
          <div>
            <p className="mb-2 flex items-center gap-2 text-[0.78rem] font-medium text-muted"><FileText className="h-4 w-4 text-lime-soft" /> {t("proj.files.title")}</p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-2 bg-surface-2 px-3 py-3 text-[0.8rem] text-dim transition-colors hover:border-lime/40 hover:text-muted"
            >
              <UploadCloud className="h-4 w-4 text-lime-soft" /> {t("proj.files.add")}
            </button>
            <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
            <div className="mt-2 space-y-1.5">
              {(p.files ?? []).length === 0 && <p className="text-[0.74rem] text-dim">{t("proj.files.empty")}</p>}
              {(p.files ?? []).map((f) => (
                <div key={f.id} className="flex items-center gap-2 rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1.5">
                  {f.kind === "foto" ? <ImageIcon className="h-3.5 w-3.5 shrink-0 text-lime-soft" /> : f.kind === "video" ? <Video className="h-3.5 w-3.5 shrink-0 text-lime-soft" /> : <FileText className="h-3.5 w-3.5 shrink-0 text-lime-soft" />}
                  <span className="min-w-0 flex-1 truncate text-[0.76rem] text-muted">{f.name}</span>
                  <button onClick={() => removeProjectFile(p.id, f.id)} className="text-dim hover:text-rose-300"><X className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </div>

          {/* Compradores sugeridos (V3 — matching automático) */}
          {suggested.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-[0.78rem] font-medium text-muted"><Sparkles className="h-4 w-4 text-lime-soft" /> {t("match.title")}</p>
              <p className="mb-2 text-[0.72rem] text-dim">{t("match.subtitle")}</p>
              <div className="space-y-2">
                {suggested.map((c) => (
                  <div key={c.id} className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.82rem] text-text">{c.name}</p>
                      <p className="flex items-center gap-1 text-[0.7rem] text-dim">
                        <Star className="h-3 w-3 fill-amber-300 text-amber-300" />{c.rating} · {c.country}
                      </p>
                    </div>
                    <button
                      onClick={() => addToPipeline(c.id, c.name)}
                      className="shrink-0 rounded-lg border border-line-2 bg-surface-3 px-2.5 py-1.5 text-[0.72rem] text-lime-soft transition-colors hover:border-lime/40"
                    >
                      {t("match.add")}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Negociações */}
          {linked.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-[0.78rem] font-medium text-muted"><GitBranch className="h-4 w-4 text-lime-soft" /> {t("proj.negotiations")}</p>
              <div className="space-y-2">
                {linked.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5">
                    <div className="min-w-0"><p className="truncate text-[0.82rem] text-text">{d.companyName}</p><p className="text-[0.72rem] text-dim">{money(d.value, lang)}</p></div>
                    <PipelineBadge status={d.stage} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Passaporte digital do ativo (V3) */}
          <div className={cn(
            "rounded-2xl border p-4",
            destination?.destinationVerified ? "border-lime/30 bg-lime/[0.05]" : "border-line-2 bg-surface-2",
          )}>
            <p className="mb-3 flex items-center gap-2 text-[0.78rem] font-medium text-muted"><Fingerprint className="h-4 w-4 text-lime-soft" /> {t("passport.title")}</p>
            <div className="grid grid-cols-2 gap-2.5 text-[0.78rem]">
              <div>
                <div className="text-[0.62rem] uppercase tracking-wide text-dim">{t("passport.material")}</div>
                <div className="mt-0.5 text-text">{t(meta.key as DictKey)}</div>
              </div>
              <div>
                <div className="text-[0.62rem] uppercase tracking-wide text-dim">{t("common.volume")}</div>
                <div className="mt-0.5 text-text">{p.totalVolumeTon} t</div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-line-2 bg-surface px-3 py-2.5">
              <span className="flex items-center gap-1.5 text-[0.76rem] text-muted">
                {destination?.destinationVerified ? <ShieldCheck className="h-3.5 w-3.5 text-lime-soft" /> : <ShieldOff className="h-3.5 w-3.5 text-dim" />}
                {t("passport.destination")}
              </span>
              <span className={cn("text-[0.76rem] font-medium", destination?.destinationVerified ? "text-lime-soft" : "text-dim")}>
                {destination?.destinationVerified ? t("passport.destination.verified") : t("passport.destination.pending")}
              </span>
            </div>
            <p className="mt-2.5 font-mono text-[0.68rem] text-dim">{t("passport.code")}: {p.id}·{p.seq.toString(36).toUpperCase()}</p>
          </div>

          {/* Timeline */}
          <div>
            <p className="mb-3 flex items-center gap-2 text-[0.78rem] font-medium text-muted"><Clock className="h-4 w-4 text-lime-soft" /> {t("proj.timeline")}</p>
            <div className="relative space-y-4 pl-5">
              <span className="absolute left-[5px] top-1 bottom-1 w-px bg-line-2" aria-hidden />
              {timeline.map((ev) => (
                <div key={ev.id} className="relative">
                  <span className="absolute -left-5 top-1 h-2.5 w-2.5 rounded-full bg-lime ring-2 ring-surface" />
                  <p className="text-[0.83rem] text-text">{ev.label}</p>
                  <p className="text-[0.72rem] text-dim">{formatDateTime(ev.at, lang)}</p>
                </div>
              ))}
              {timeline.length === 0 && <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>}
            </div>
          </div>
        </div>
      </motion.div>
    </Overlay>
  );
}

function DrawerStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
      <div className="flex items-center gap-1.5 text-dim">{icon}<span className="text-[0.66rem] uppercase tracking-wide">{label}</span></div>
      <div className="mt-1 truncate text-[0.85rem] font-medium text-text">{value}</div>
    </div>
  );
}

/* ---------------- Overlay ---------------- */
function Overlay({ children, onClose, align = "center" }: { children: React.ReactNode; onClose: () => void; align?: "center" | "right" }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className={cn("fixed inset-0 z-[150] flex bg-black/60 backdrop-blur-sm", align === "right" ? "justify-end" : "items-center justify-center p-4")}>
      {children}
    </motion.div>
  );
}
