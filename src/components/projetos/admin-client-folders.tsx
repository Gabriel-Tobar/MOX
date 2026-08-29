"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Eye,
  Folder,
  FolderOpen,
  Heart,
  MessageCircle,
  Search,
  User as UserIcon,
} from "lucide-react";
import { Card, SectionTitle, buttonCls } from "@/components/ui";
import { EmptyState } from "@/components/common";
import { FamilyIcon } from "@/components/family-icon";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { familyCover, productKindMeta, productKindOf } from "@/lib/meta";
import { money, timeAgo, cn } from "@/lib/utils";
import type { Opportunity } from "@/lib/types";

/** Ativos sem dono identificado caem nesta gaveta, em vez de sumirem da tela. */
const UNASSIGNED = "__sem_dono__";

/**
 * Visão do ADM em Projetos: a carteira inteira do sistema organizada em uma pasta por
 * cliente. Quando alguém cadastra um ativo, ele já cai na pasta do próprio dono; o que
 * ficou fora (importado, dono removido) pode ser arrastado pra dentro da pasta certa.
 */
export function AdminClientFolders() {
  const { lang } = useI18n();
  const { opportunities, updateOpportunity } = useData();
  const toast = useToast();

  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overOwner, setOverOwner] = useState<string | null>(null);

  /** Uma pasta por dono — o nome de quem cadastrou é o rótulo da pasta. */
  const clients = useMemo(() => {
    const byOwner = new Map<string, { id: string; name: string; assets: Opportunity[] }>();
    for (const o of opportunities) {
      const id = o.ownerId || UNASSIGNED;
      const name = o.ownerName || "Sem dono identificado";
      const entry = byOwner.get(id) ?? { id, name, assets: [] };
      entry.assets.push(o);
      byOwner.set(id, entry);
    }
    return Array.from(byOwner.values()).sort((a, b) => b.assets.length - a.assets.length);
  }, [opportunities]);

  const term = q.trim().toLowerCase();
  const current = clients.find((c) => c.id === open) ?? null;

  const visibleClients = useMemo(
    () => (term ? clients.filter((c) => c.name.toLowerCase().includes(term)) : clients),
    [clients, term],
  );

  const visibleAssets = useMemo(() => {
    if (!current) return [];
    return term
      ? current.assets.filter((o) => o.title.toLowerCase().includes(term))
      : current.assets;
  }, [current, term]);

  /** Arrastar um ativo pra outra pasta = transferir a titularidade dele pra aquele cliente. */
  function dropOn(ownerId: string, ownerName: string) {
    if (!dragId) return;
    if (ownerId === UNASSIGNED) {
      setDragId(null);
      setOverOwner(null);
      return;
    }
    updateOpportunity(dragId, { ownerId, ownerName });
    toast(`Ativo movido para a pasta de ${ownerName}.`, "success");
    setDragId(null);
    setOverOwner(null);
  }

  return (
    <Card className="mt-3.5" spotlight={false}>
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <SectionTitle
          title={current ? `Ativos de ${current.name}` : "Carteira por cliente"}
          hint={
            current
              ? "Arraste um ativo para outra pasta para transferir a titularidade."
              : "Cada pasta é um cliente. O ativo cai automaticamente na pasta de quem cadastrou."
          }
        />
        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 sm:w-64">
          <Search className="h-4 w-4 shrink-0 text-dim" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={current ? "Buscar ativo…" : "Buscar cliente…"}
            className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
          />
        </div>
      </div>

      {current ? (
        <>
          <div className="mb-3.5 flex flex-wrap items-center gap-2">
            <button
              onClick={() => { setOpen(null); setQ(""); }}
              className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Todos os clientes
            </button>
            <span className="text-[0.78rem] text-dim">
              {current.assets.length} {current.assets.length === 1 ? "ativo" : "ativos"}
            </span>
          </div>

          {/* Outras pastas ficam à mão como alvo de arraste, sem precisar voltar. */}
          <div className="mb-3.5 flex flex-wrap gap-1.5">
            {clients
              .filter((c) => c.id !== current.id && c.id !== UNASSIGNED)
              .map((c) => (
                <div
                  key={c.id}
                  onDragOver={(e) => { e.preventDefault(); setOverOwner(c.id); }}
                  onDragLeave={() => setOverOwner((v) => (v === c.id ? null : v))}
                  onDrop={(e) => { e.preventDefault(); dropOn(c.id, c.name); }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-[0.74rem] transition-colors",
                    overOwner === c.id ? "border-lime bg-lime/10 text-lime-soft" : "border-line-2 bg-surface-2 text-muted",
                  )}
                >
                  <Folder className="h-3.5 w-3.5" /> {c.name}
                </div>
              ))}
          </div>

          {visibleAssets.length === 0 ? (
            <EmptyState label="Nenhum ativo nesta pasta." />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleAssets.map((o) => (
                <AdminAssetTile
                  key={o.id}
                  opportunity={o}
                  lang={lang}
                  dragging={dragId === o.id}
                  onDragStart={() => setDragId(o.id)}
                  onDragEnd={() => { setDragId(null); setOverOwner(null); }}
                />
              ))}
            </div>
          )}
        </>
      ) : visibleClients.length === 0 ? (
        <EmptyState label="Nenhum cliente encontrado." />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {visibleClients.map((c, i) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              onDragOver={(e) => { e.preventDefault(); setOverOwner(c.id); }}
              onDragLeave={() => setOverOwner((v) => (v === c.id ? null : v))}
              onDrop={(e) => { e.preventDefault(); dropOn(c.id, c.name); }}
              className={cn(
                "rounded-xl border transition-colors",
                overOwner === c.id ? "border-lime bg-lime/10" : "border-line-2 bg-surface-2 hover:bg-surface-3",
              )}
            >
              <button onClick={() => setOpen(c.id)} className="flex w-full items-center gap-2.5 p-3 text-left">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime-soft">
                  {c.id === UNASSIGNED ? <Folder className="h-4 w-4" /> : <UserIcon className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.84rem] font-medium text-text">{c.name}</span>
                  <span className="block text-[0.72rem] text-dim">
                    {c.assets.length} {c.assets.length === 1 ? "ativo" : "ativos"}
                  </span>
                </span>
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ============================================================ */

function AdminAssetTile({
  opportunity: o,
  lang,
  dragging,
  onDragStart,
  onDragEnd,
}: {
  opportunity: Opportunity;
  lang: "pt" | "en" | "es";
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const approval = o.approval ?? "aprovado";
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group cursor-grab overflow-hidden rounded-2xl border border-line-2 bg-surface-2 transition-shadow active:cursor-grabbing hover:shadow-card",
        dragging && "opacity-40",
      )}
    >
      <div className="relative h-24 overflow-hidden">
        <img src={o.imageUrl || familyCover(o.family)} alt="" aria-hidden className="pointer-events-none h-full w-full object-cover" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-pill bg-black/55 px-2 py-0.5 text-[0.66rem] text-white/90 backdrop-blur">
          <FamilyIcon family={o.family} className="h-3 w-3" /> {productKindMeta[productKindOf(o)].label}
        </span>
      </div>
      <div className="p-3">
        <p className="truncate text-[0.86rem] font-medium text-text">{o.title}</p>
        <p className="mt-0.5 text-[0.72rem] text-dim">
          {o.estValue > 0 ? money(o.estValue, lang) : "Sem valor"} · {timeAgo(o.updatedAt)}
        </p>
        <div className="mt-2 flex items-center gap-2.5 text-[0.7rem] text-dim">
          <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" /> {o.viewsCount ?? 0}</span>
          <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" /> {o.favoritesCount ?? 0}</span>
          <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" /> {o.contactsCount ?? 0}</span>
          <span
            className={cn(
              "ml-auto rounded-pill px-1.5 py-0.5 text-[0.64rem]",
              approval === "aprovado" ? "bg-lime/12 text-lime-soft" : approval === "pendente" ? "bg-amber-500/12 text-amber-300" : "bg-rose-500/12 text-rose-300",
            )}
          >
            {approval === "aprovado" ? "No mercado" : approval === "pendente" ? "Revisão" : "Recusado"}
          </span>
        </div>
        <Link href={`/mercado/${o.id}`} className={cn(buttonCls("ghost", "sm"), "mt-2.5 w-full justify-center")}>
          <FolderOpen className="h-3.5 w-3.5" /> Abrir ativo
        </Link>
      </div>
    </div>
  );
}
