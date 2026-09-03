"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3,
  Check,
  ChevronLeft,
  Eye,
  Flame,
  Folder,
  FolderOpen,
  FolderPlus,
  Heart,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { Card, SectionTitle, Input, ConfirmDialog, buttonCls } from "@/components/ui";
import { EmptyState } from "@/components/common";
import { FamilyIcon } from "@/components/family-icon";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import {
  assetInterestRate,
  assetPerformance,
  familyCover,
  folderColors,
  isGoodAsset,
  isNewAsset,
  productKindMeta,
  productKindOf,
} from "@/lib/meta";
import { money, timeAgo, cn } from "@/lib/utils";
import type { AssetFolder, Lang, Opportunity } from "@/lib/types";

/**
 * Quadro dos ativos de quem está logado, dentro de Projetos. Aqui a pessoa organiza o que
 * cadastrou — etiquetas livres, pastas (arrastando o card pra dentro) e, no hover de cada
 * card, o botão que abre as estatísticas de desempenho daquele ativo.
 *
 * Ninguém vê ativo dos outros: a lista já nasce filtrada pelo dono. O ADM é a exceção
 * deliberada — pra ele o quadro vira uma pasta por cliente, que é como a operação organiza
 * a carteira (ver `AdminClientFolders`).
 */
export function AssetBoard() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const { opportunities, companies, folders, addFolder, updateFolder, deleteFolder, moveAssetToFolder, setAssetTags } =
    useData();
  const toast = useToast();

  const [q, setQ] = useState("");
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [statsFor, setStatsFor] = useState<Opportunity | null>(null);
  const [tagsFor, setTagsFor] = useState<Opportunity | null>(null);
  const [newFolder, setNewFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [renaming, setRenaming] = useState<AssetFolder | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<AssetFolder | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overFolder, setOverFolder] = useState<string | null>(null);

  const myCompany = companies.find((c) => c.id === user?.companyId);

  /** Só os meus ativos: o que eu criei, ou o que saiu da minha empresa. */
  const mine = useMemo(
    () =>
      opportunities.filter(
        (o) => o.ownerId === user?.id || (myCompany && o.company === myCompany.name),
      ),
    [opportunities, user?.id, myCompany],
  );

  const myFolders = useMemo(
    () => folders.filter((f) => f.ownerId === user?.id),
    [folders, user?.id],
  );

  /** Todas as etiquetas já usadas nos meus ativos — viram os filtros rápidos do topo. */
  const allTags = useMemo(
    () => Array.from(new Set(mine.flatMap((o) => o.tags ?? []))).sort(),
    [mine],
  );

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return mine.filter(
      (o) =>
        (openFolder ? o.folderId === openFolder : true) &&
        (tagFilter ? (o.tags ?? []).includes(tagFilter) : true) &&
        (!term ||
          o.title.toLowerCase().includes(term) ||
          (o.tags ?? []).some((tg) => tg.toLowerCase().includes(term))),
    );
  }, [mine, q, openFolder, tagFilter]);

  /** Na raiz, os cards soltos ficam abaixo das pastas — dentro de uma pasta, mostra tudo dela. */
  const loose = openFolder ? visible : visible.filter((o) => !o.folderId);

  function createFolder() {
    const name = folderName.trim();
    if (!name || !user) return;
    addFolder({ ownerId: user.id, name, color: folderColors[myFolders.length % folderColors.length] });
    setFolderName("");
    setNewFolder(false);
    toast(`Pasta "${name}" criada.`, "success");
  }

  function dropOn(folderId: string | null) {
    if (!dragId) return;
    moveAssetToFolder(dragId, folderId);
    const name = folderId ? myFolders.find((f) => f.id === folderId)?.name : null;
    toast(name ? `Movido para "${name}".` : "Movido para fora das pastas.", "success");
    setDragId(null);
    setOverFolder(null);
  }

  const current = myFolders.find((f) => f.id === openFolder) ?? null;

  return (
    <Card className="mt-3.5" spotlight={false}>
      <SectionTitle
        title="Meus ativos"
        hint="Organize o que você cadastrou: arraste os cards para as pastas, use etiquetas e veja o desempenho de cada um."
      />

      {/* ---- barra de ações ---- */}
      <div className="mb-3.5 mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {current ? (
            <button
              onClick={() => setOpenFolder(null)}
              className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Todas as pastas
            </button>
          ) : (
            <button
              onClick={() => setNewFolder((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
            >
              <FolderPlus className="h-3.5 w-3.5" /> Nova pasta
            </button>
          )}
          {current && (
            <span className="inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-text">
              <FolderOpen className="h-4 w-4" style={{ color: current.color }} />
              {current.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 sm:w-72">
          <Search className="h-4 w-4 shrink-0 text-dim" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou etiqueta…"
            className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
          />
        </div>
      </div>

      {newFolder && !current && (
        <div className="mb-3.5 flex flex-col gap-2 rounded-xl border border-line-2 bg-surface-2 p-3 sm:flex-row">
          <Input
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createFolder()}
            placeholder="Nome da pasta (ex: Metais, Urgentes…)"
            autoFocus
          />
          <div className="flex gap-2">
            <button onClick={createFolder} className={cn(buttonCls("lime", "md"), "shrink-0")}>
              <Check className="h-4 w-4" /> Criar
            </button>
            <button onClick={() => { setNewFolder(false); setFolderName(""); }} className={cn(buttonCls("ghost", "md"), "shrink-0")}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* ---- filtros por etiqueta ---- */}
      {allTags.length > 0 && (
        <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
          <Tag className="h-3.5 w-3.5 text-dim" />
          {allTags.map((tg) => (
            <button
              key={tg}
              onClick={() => setTagFilter(tagFilter === tg ? null : tg)}
              className={cn(
                "rounded-pill border px-2.5 py-1 text-[0.74rem] transition-colors",
                tagFilter === tg
                  ? "border-lime/45 bg-lime/10 text-lime-soft"
                  : "border-line-2 bg-surface-2 text-muted hover:text-text",
              )}
            >
              {tg}
            </button>
          ))}
        </div>
      )}

      {/* ---- pastas (só na raiz) ---- */}
      {!current && myFolders.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {myFolders.map((f) => {
            const count = mine.filter((o) => o.folderId === f.id).length;
            return (
              <div
                key={f.id}
                onDragOver={(e) => { e.preventDefault(); setOverFolder(f.id); }}
                onDragLeave={() => setOverFolder((v) => (v === f.id ? null : v))}
                onDrop={(e) => { e.preventDefault(); dropOn(f.id); }}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-xl border p-3 transition-colors",
                  overFolder === f.id
                    ? "border-lime bg-lime/10"
                    : "border-line-2 bg-surface-2 hover:border-line-2 hover:bg-surface-3",
                )}
              >
                <button onClick={() => setOpenFolder(f.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                  <Folder className="h-5 w-5 shrink-0" style={{ color: f.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.84rem] font-medium text-text">{f.name}</span>
                    <span className="block text-[0.72rem] text-dim">{count} {count === 1 ? "ativo" : "ativos"}</span>
                  </span>
                </button>
                <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                  <button onClick={() => { setRenaming(f); setFolderName(f.name); }} className="grid h-7 w-7 place-items-center rounded-lg text-dim hover:text-lime-soft" title="Renomear">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setDeletingFolder(f)} className="grid h-7 w-7 place-items-center rounded-lg text-dim hover:text-rose-300" title="Excluir pasta">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* ---- área da raiz: soltar aqui tira o ativo da pasta ---- */}
      {current && (
        <div
          onDragOver={(e) => { e.preventDefault(); setOverFolder("__root__"); }}
          onDragLeave={() => setOverFolder(null)}
          onDrop={(e) => { e.preventDefault(); dropOn(null); }}
          className={cn(
            "mb-3.5 rounded-xl border border-dashed p-2.5 text-center text-[0.76rem] transition-colors",
            overFolder === "__root__" ? "border-lime bg-lime/10 text-lime-soft" : "border-line-2 text-dim",
          )}
        >
          Arraste aqui para tirar da pasta
        </div>
      )}

      {/* ---- cards ---- */}
      {loose.length === 0 ? (
        <EmptyState
          label={
            q || tagFilter
              ? "Nenhum ativo encontrado com esse filtro."
              : current
                ? "Pasta vazia. Arraste ativos para cá."
                : "Você ainda não cadastrou nenhum ativo."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {loose.map((o) => (
            <AssetTile
              key={o.id}
              opportunity={o}
              lang={lang}
              dragging={dragId === o.id}
              onDragStart={() => setDragId(o.id)}
              onDragEnd={() => { setDragId(null); setOverFolder(null); }}
              onStats={() => setStatsFor(o)}
              onTags={() => setTagsFor(o)}
            />
          ))}
        </div>
      )}

      {/* ---- modais ---- */}
      <AnimatePresence>
        {statsFor && <StatsModal opportunity={statsFor} onClose={() => setStatsFor(null)} />}
        {tagsFor && (
          <TagsModal
            opportunity={tagsFor}
            onClose={() => setTagsFor(null)}
            onSave={(tags) => { setAssetTags(tagsFor.id, tags); setTagsFor(null); toast("Etiquetas salvas.", "success"); }}
          />
        )}
      </AnimatePresence>

      {renaming && (
        <div className="fixed inset-0 z-[200] grid place-items-center bg-black/60 p-4" onClick={() => setRenaming(null)}>
          <div className="card-surface w-full max-w-sm p-5" onClick={(e) => e.stopPropagation()}>
            <SectionTitle title="Renomear pasta" />
            <Input value={folderName} onChange={(e) => setFolderName(e.target.value)} autoFocus className="mt-3" />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {folderColors.map((c) => (
                <button
                  key={c}
                  onClick={() => updateFolder(renaming.id, { color: c })}
                  className={cn("h-7 w-7 rounded-lg ring-2 transition-transform hover:scale-110", renaming.color === c ? "ring-white/70" : "ring-transparent")}
                  style={{ background: c }}
                  aria-label={`Cor ${c}`}
                />
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setRenaming(null)} className={buttonCls("ghost", "md")}>Cancelar</button>
              <button
                onClick={() => { if (folderName.trim()) updateFolder(renaming.id, { name: folderName.trim() }); setRenaming(null); }}
                className={buttonCls("lime", "md")}
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingFolder && (
        <ConfirmDialog
          title="Excluir pasta?"
          description={`${deletingFolder.name}: os ativos dentro dela voltam para fora das pastas, nada é apagado.`}
          confirmLabel="Excluir"
          cancelLabel="Cancelar"
          onConfirm={() => { deleteFolder(deletingFolder.id); setOpenFolder(null); setDeletingFolder(null); toast("Pasta excluída.", "info"); }}
          onCancel={() => setDeletingFolder(null)}
        />
      )}
    </Card>
  );
}

/* ============================================================ */

/** Card de um ativo: arrastável para as pastas, com as ações aparecendo no hover. */
function AssetTile({
  opportunity: o,
  lang,
  dragging,
  onDragStart,
  onDragEnd,
  onStats,
  onTags,
}: {
  opportunity: Opportunity;
  lang: Lang;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onStats: () => void;
  onTags: () => void;
}) {
  const kind = productKindOf(o);
  const approval = o.approval ?? "aprovado";
  const cover = o.imageUrl || familyCover(o.family);

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group relative cursor-grab overflow-hidden rounded-2xl border border-line-2 bg-surface-2 transition-shadow active:cursor-grabbing hover:shadow-card",
        dragging && "opacity-40",
      )}
    >
      <div className="relative h-28 overflow-hidden">
        <img src={cover} alt="" aria-hidden className="pointer-events-none h-full w-full object-cover" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />

        {/* Ações do hover — estatísticas é a principal, é o que responde "foi bem ou não?". */}
        <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={onStats}
            className="inline-flex items-center gap-1 rounded-lg bg-lime px-2.5 py-1.5 text-[0.72rem] font-semibold text-lime-ink shadow-card"
            title="Ver estatísticas"
          >
            <BarChart3 className="h-3.5 w-3.5" /> Estatísticas
          </button>
          <button
            onClick={onTags}
            className="grid h-[26px] w-[26px] place-items-center rounded-lg bg-black/55 text-white/85 backdrop-blur hover:text-lime-soft"
            title="Etiquetas"
          >
            <Tag className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-pill bg-black/55 px-2 py-0.5 text-[0.68rem] text-white/90 backdrop-blur">
          <FamilyIcon family={o.family} className="h-3 w-3" /> {productKindMeta[kind].label}
        </span>
      </div>

      <div className="p-3.5">
        <p className="truncate text-[0.9rem] font-medium text-text">{o.title}</p>
        <p className="mt-0.5 text-[0.74rem] text-dim">
          {o.volumeTon > 0 ? `${o.volumeTon} t · ` : ""}
          {o.estValue > 0 ? money(o.estValue, lang) : "Sem valor"}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "rounded-pill px-2 py-0.5 text-[0.68rem] font-medium",
              approval === "aprovado"
                ? "bg-lime/12 text-lime-soft"
                : approval === "pendente"
                  ? "bg-amber-500/12 text-amber-300"
                  : "bg-rose-500/12 text-rose-300",
            )}
          >
            {approval === "aprovado" ? "No mercado" : approval === "pendente" ? "Em revisão" : "Recusado"}
          </span>
          {isNewAsset(o) && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-sky-500/12 px-2 py-0.5 text-[0.68rem] text-sky-300">
              <Sparkles className="h-3 w-3" /> Novo
            </span>
          )}
          {isGoodAsset(o.favoritesCount) && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-lime/12 px-2 py-0.5 text-[0.68rem] text-lime-soft">
              <Flame className="h-3 w-3" /> Bom
            </span>
          )}
        </div>

        {(o.tags ?? []).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {(o.tags ?? []).map((tg) => (
              <span key={tg} className="rounded-pill border border-line-2 px-2 py-0.5 text-[0.68rem] text-muted">
                {tg}
              </span>
            ))}
          </div>
        )}

        <div className="mt-2.5 flex items-center gap-3 border-t border-line pt-2.5 text-[0.72rem] text-dim">
          <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" /> {o.viewsCount ?? 0}</span>
          <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" /> {o.favoritesCount ?? 0}</span>
          <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" /> {o.contactsCount ?? 0}</span>
          <span className="ml-auto">{timeAgo(o.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================ */

/** Painel de desempenho de um ativo — o que o botão do hover abre. */
function StatsModal({ opportunity: o, onClose }: { opportunity: Opportunity; onClose: () => void }) {
  const { lang } = useI18n();
  const score = assetPerformance(o);
  const interest = assetInterestRate(o);
  const views = o.viewsCount ?? 0;
  const favs = o.favoritesCount ?? 0;
  const contacts = o.contactsCount ?? 0;

  const verdict =
    score >= 60
      ? { label: "Indo bem", tone: "text-lime-soft", note: "A rede está reagindo. Vale manter o anúncio como está." }
      : score >= 30
        ? { label: "Morno", tone: "text-amber-300", note: "Tem visita, mas pouca intenção. Fotos e preço costumam ser o que trava." }
        : { label: "Parado", tone: "text-rose-300", note: "Quase ninguém viu ainda. Revise título, foto e valor para ganhar alcance." };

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
        className="card-surface w-full max-w-lg p-5"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.72rem] uppercase tracking-wide text-dim">Desempenho do ativo</p>
            <h3 className="display truncate text-lg text-text">{o.title}</h3>
          </div>
          <button onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-dim hover:text-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-line-2 bg-surface-2 p-4">
          <div className="relative grid h-20 w-20 shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="rgb(var(--surface-3))" strokeWidth="10" />
              <circle
                cx="50" cy="50" r="42" fill="none" stroke="rgb(var(--accent))" strokeWidth="10" strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 42}
                strokeDashoffset={2 * Math.PI * 42 * (1 - score / 100)}
              />
            </svg>
            <span className="absolute display text-xl text-text">{score}</span>
          </div>
          <div className="min-w-0">
            <p className={cn("text-[0.95rem] font-medium", verdict.tone)}>{verdict.label}</p>
            <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">{verdict.note}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2.5">
          <StatBox icon={<Eye className="h-4 w-4" />} label="Visualizações" value={views} />
          <StatBox icon={<Heart className="h-4 w-4" />} label="Favoritos" value={favs} />
          <StatBox icon={<MessageCircle className="h-4 w-4" />} label="Contatos" value={contacts} />
        </div>

        <div className="mt-3 space-y-2 rounded-xl border border-line-2 bg-surface-2 p-3.5 text-[0.82rem]">
          <Row label="Taxa de interesse" value={`${interest}%`} hint="De quem viu, quantos favoritaram ou chamaram." />
          <Row label="Valor anunciado" value={o.estValue > 0 ? money(o.estValue, lang) : "Sem informação"} />
          <Row label="Volume" value={o.volumeTon > 0 ? `${o.volumeTon} t` : "Sem informação"} />
          <Row label="Situação" value={(o.approval ?? "aprovado") === "aprovado" ? "No mercado" : o.approval === "pendente" ? "Em revisão pelo ADM" : "Recusado"} />
          <Row label="Última atualização" value={timeAgo(o.updatedAt)} />
        </div>

        {(o.approval ?? "aprovado") === "aprovado" && (
          <Link href={`/mercado/${o.id}`} className={cn(buttonCls("lime", "md"), "mt-4 w-full justify-center")}>
            <TrendingUp className="h-4 w-4" /> Ver como aparece no Mercado
          </Link>
        )}
      </motion.div>
    </motion.div>
  );
}

function StatBox({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line-2 bg-surface-2 p-3 text-center">
      <span className="mx-auto mb-1 grid h-8 w-8 place-items-center rounded-lg bg-lime/10 text-lime-soft">{icon}</span>
      <p className="display text-lg text-text">{value}</p>
      <p className="text-[0.68rem] text-dim">{label}</p>
    </div>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0">
      <span className="shrink-0 text-dim">
        {label}
        {hint && <span className="block text-[0.68rem] text-dim/70">{hint}</span>}
      </span>
      <span className="text-right text-text">{value}</span>
    </div>
  );
}

/* ============================================================ */

/** Editor de etiquetas de um ativo — lista livre, criada por quem usa. */
function TagsModal({
  opportunity: o,
  onClose,
  onSave,
}: {
  opportunity: Opportunity;
  onClose: () => void;
  onSave: (tags: string[]) => void;
}) {
  const [tags, setTags] = useState<string[]>(o.tags ?? []);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function add() {
    const v = draft.trim();
    if (!v || tags.includes(v)) { setDraft(""); return; }
    setTags([...tags, v]);
    setDraft("");
    inputRef.current?.focus();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[200] grid place-items-center bg-black/60 p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        onClick={(e) => e.stopPropagation()}
        className="card-surface w-full max-w-md p-5"
      >
        <SectionTitle title="Etiquetas" hint={o.title} />

        <div className="mt-3 flex gap-2">
          <Input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
            placeholder="Ex: urgente, lote 2, exportação…"
            autoFocus
          />
          <button onClick={add} className={cn(buttonCls("ghost", "md"), "shrink-0")}>
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tg) => (
              <span key={tg} className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-2.5 py-1 text-[0.76rem] text-text">
                {tg}
                <button onClick={() => setTags(tags.filter((x) => x !== tg))} className="text-dim hover:text-rose-300" aria-label={`Remover ${tg}`}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[0.78rem] text-dim">Nenhuma etiqueta ainda. Elas ajudam a filtrar seus ativos aqui em Projetos.</p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className={buttonCls("ghost", "md")}>Cancelar</button>
          <button onClick={() => onSave(tags)} className={buttonCls("lime", "md")}>Salvar</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
