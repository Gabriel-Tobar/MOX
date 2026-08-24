"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  Eye,
  Flame,
  Heart,
  MessageCircle,
  Pencil,
  RefreshCw,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { Card, SectionTitle, ConfirmDialog, buttonCls } from "@/components/ui";
import { EmptyState } from "@/components/common";
import { FamilyIcon } from "@/components/family-icon";
import { AssetEditModal } from "@/components/mercado/asset-edit-modal";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import {
  assetInterestRate,
  assetPerformance,
  familyCover,
  familyMeta,
  isGoodAsset,
  isNewAsset,
} from "@/lib/meta";
import { compact, money, timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Opportunity } from "@/lib/types";

type Filter = "todos" | "pendente" | "aprovado" | "recusado";

/**
 * Insights dos ativos de quem está logado, dentro de Projetos. É aqui que a pessoa
 * acompanha o que aconteceu com o que ela cadastrou: se o ADM já aprovou, quanta gente
 * viu, quantos favoritaram e quantos chamaram pra conversar.
 */
export function MyAssetsInsights() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { opportunities, companies, updateOpportunity, deleteOpportunity, restoreTrashItem } = useData();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("todos");
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const [deleting, setDeleting] = useState<Opportunity | null>(null);

  const myCompany = companies.find((c) => c.id === user?.companyId);

  /** "Meus ativos" = os que eu criei ou os da minha empresa — ADM vê tudo. */
  const mine = useMemo(() => {
    if (user?.role === "admin") return opportunities;
    return opportunities.filter(
      (o) => o.ownerId === user?.id || (myCompany && o.company === myCompany.name),
    );
  }, [opportunities, user, myCompany]);

  const stats = useMemo(() => {
    const approved = mine.filter((o) => (o.approval ?? "aprovado") === "aprovado");
    return {
      total: mine.length,
      pendente: mine.filter((o) => o.approval === "pendente").length,
      recusado: mine.filter((o) => o.approval === "recusado").length,
      views: mine.reduce((a, o) => a + (o.viewsCount ?? 0), 0),
      favorites: mine.reduce((a, o) => a + (o.favoritesCount ?? 0), 0),
      contacts: mine.reduce((a, o) => a + (o.contactsCount ?? 0), 0),
      noMercado: approved.length,
    };
  }, [mine]);

  const list = useMemo(() => {
    const filtered =
      filter === "todos" ? mine : mine.filter((o) => (o.approval ?? "aprovado") === filter);
    // Melhor desempenho primeiro: o ativo que está funcionando merece a primeira linha.
    return [...filtered].sort((a, b) => assetPerformance(b) - assetPerformance(a));
  }, [mine, filter]);

  if (mine.length === 0) {
    return (
      <Card className="mt-5">
        <SectionTitle title="Insights dos meus ativos" hint="Como o mercado está reagindo ao que você publicou." />
        <EmptyState label="Você ainda não cadastrou nenhum ativo. Crie um em Nova Oportunidade." />
      </Card>
    );
  }

  return (
    <Card className="mt-5">
      <SectionTitle
        title="Insights dos meus ativos"
        hint="Quem viu, quem favoritou e quem chamou pra conversar — ativo por ativo."
      />

      <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <InsightStat icon={<Eye className="h-4 w-4" />} value={String(stats.views)} label="Visualizações" accent="sky" />
        <InsightStat icon={<Heart className="h-4 w-4" />} value={String(stats.favorites)} label="Favoritaram" accent="rose" />
        <InsightStat icon={<MessageCircle className="h-4 w-4" />} value={String(stats.contacts)} label="Contatos" accent="lime" />
        <InsightStat icon={<Store className="h-4 w-4" />} value={String(stats.noMercado)} label="No mercado" accent="violet" />
      </div>

      <div className="mb-3.5 flex flex-wrap gap-1.5">
        <FilterChip active={filter === "todos"} onClick={() => setFilter("todos")} label={`Todos (${stats.total})`} />
        <FilterChip active={filter === "aprovado"} onClick={() => setFilter("aprovado")} label={`No mercado (${stats.noMercado})`} />
        <FilterChip active={filter === "pendente"} onClick={() => setFilter("pendente")} label={`Pendentes (${stats.pendente})`} />
        {stats.recusado > 0 && (
          <FilterChip active={filter === "recusado"} onClick={() => setFilter("recusado")} label={`Recusados (${stats.recusado})`} />
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState label="Nenhum ativo nesse filtro." />
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {list.map((o) => (
              <AssetInsightRow
                key={o.id}
                opportunity={o}
                lang={lang}
                t={t}
                onEdit={() => setEditing(o)}
                onDelete={() => setDeleting(o)}
                onResend={() => {
                  updateOpportunity(o.id, { approval: "pendente", reviewNote: undefined });
                  toast("Ativo reenviado para aprovação do ADM", "success");
                }}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {editing && <AssetEditModal opportunity={editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>

      {deleting && (
        <ConfirmDialog
          title={t("common.delete")}
          description={deleting.title}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          danger
          onConfirm={() => {
            const trashId = deleteOpportunity(deleting.id);
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
            setDeleting(null);
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </Card>
  );
}

function AssetInsightRow({
  opportunity: o,
  lang,
  t,
  onEdit,
  onDelete,
  onResend,
}: {
  opportunity: Opportunity;
  lang: ReturnType<typeof useI18n>["lang"];
  t: ReturnType<typeof useI18n>["t"];
  onEdit: () => void;
  onDelete: () => void;
  onResend: () => void;
}) {
  const approval = o.approval ?? "aprovado";
  const perf = assetPerformance(o);
  const interest = assetInterestRate(o);
  const published = approval === "aprovado";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
      className="flex flex-col gap-3 rounded-xl border border-line-2 bg-surface-2 p-3 sm:flex-row sm:items-center"
    >
      <div className="relative h-16 w-full shrink-0 overflow-hidden rounded-lg sm:h-14 sm:w-20">
        <img src={o.imageUrl ?? familyCover(o.family)} alt="" className="h-full w-full object-cover" />
        <span
          className="absolute left-1 top-1 grid h-6 w-6 place-items-center rounded-md bg-black/50 backdrop-blur"
          style={{ color: familyMeta[o.family].accent }}
        >
          <FamilyIcon family={o.family} className="h-3 w-3" />
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <ApprovalBadge approval={approval} />
          {published && isGoodAsset(o.favoritesCount) && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-lime/12 px-2 py-0.5 text-[0.68rem] font-medium text-lime-soft">
              <Flame className="h-3 w-3" /> Ativo bom
            </span>
          )}
          {published && isNewAsset(o) && !isGoodAsset(o.favoritesCount) && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-sky-500/12 px-2 py-0.5 text-[0.68rem] font-medium text-sky-300">
              <Sparkles className="h-3 w-3" /> Novo
            </span>
          )}
        </div>

        <Link href={`/mercado/${o.id}`} className="mt-1 block">
          <p className="truncate text-[0.9rem] font-medium text-text transition-colors hover:text-lime-soft">
            {o.title}
          </p>
        </Link>
        <p className="truncate text-[0.72rem] text-dim">
          {t(familyMeta[o.family].key as DictKey)} · {compact(o.volumeTon, lang)} t · {money(o.estValue, lang)}
        </p>

        {approval === "recusado" && (
          <>
            {o.reviewNote && (
              <p className="mt-1.5 rounded-lg border border-rose-500/25 bg-rose-500/[0.07] px-2.5 py-1.5 text-[0.74rem] text-rose-200">
                Motivo: {o.reviewNote}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button onClick={onEdit} className={buttonCls("dark", "sm")}>
                <Pencil className="h-3.5 w-3.5" /> Editar
              </button>
              <button onClick={onResend} className={buttonCls("lime", "sm")}>
                <RefreshCw className="h-3.5 w-3.5" /> Reenviar p/ aprovação
              </button>
              <button onClick={onDelete} className={buttonCls("ghost", "sm", "border-rose-500/40 text-rose-300")}>
                <Trash2 className="h-3.5 w-3.5" /> Excluir
              </button>
            </div>
          </>
        )}
        {approval === "pendente" && (
          <p className="mt-1.5 text-[0.72rem] text-amber-300">
            Aguardando aprovação do ADM — assim que liberar, ele entra no Mercado.
          </p>
        )}
      </div>

      {/* Números só fazem sentido depois que o ativo está no ar. */}
      {published ? (
        <div className="flex shrink-0 items-center gap-2.5">
          <MiniMetric icon={<Eye className="h-3.5 w-3.5" />} value={o.viewsCount ?? 0} label="views" />
          <MiniMetric icon={<Heart className="h-3.5 w-3.5" />} value={o.favoritesCount ?? 0} label="favs" />
          <MiniMetric icon={<MessageCircle className="h-3.5 w-3.5" />} value={o.contactsCount ?? 0} label="contatos" />

          <div className="w-[104px] shrink-0 rounded-lg border border-line-2 bg-surface px-2.5 py-2">
            <div className="flex items-center justify-between text-[0.64rem] text-dim">
              <span className="inline-flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> Desempenho
              </span>
              <span className="font-medium text-text">{perf}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${perf}%` }}
                transition={{ duration: 0.7, ease: [0.16, 0.8, 0.3, 1] }}
                className={cn(
                  "h-full rounded-full",
                  perf >= 60 ? "bg-lime" : perf >= 25 ? "bg-sky-400" : "bg-amber-400",
                )}
              />
            </div>
            <p className="mt-1 text-[0.6rem] text-dim">{interest}% de interesse</p>
          </div>
        </div>
      ) : (
        <span className="shrink-0 text-[0.72rem] text-dim">{timeAgo(o.createdAt, lang)}</span>
      )}
    </motion.div>
  );
}

function ApprovalBadge({ approval }: { approval: string }) {
  const map = {
    pendente: { label: "Pendente", cls: "bg-amber-500/12 text-amber-300", icon: <Clock className="h-3 w-3" /> },
    aprovado: { label: "No mercado", cls: "bg-lime/12 text-lime-soft", icon: <Store className="h-3 w-3" /> },
    recusado: { label: "Recusado", cls: "bg-rose-500/12 text-rose-300", icon: <XCircle className="h-3 w-3" /> },
  } as const;
  const m = map[approval as keyof typeof map] ?? map.aprovado;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[0.68rem] font-medium", m.cls)}>
      {m.icon} {m.label}
    </span>
  );
}

function MiniMetric({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="w-[58px] shrink-0 rounded-lg border border-line-2 bg-surface px-2 py-2 text-center">
      <span className="grid place-items-center text-dim">{icon}</span>
      <div className="mt-0.5 text-[0.86rem] font-medium text-text">{value}</div>
      <div className="text-[0.58rem] text-dim">{label}</div>
    </div>
  );
}

const insightAccent = {
  sky: "bg-sky-500/10 text-sky-300",
  rose: "bg-rose-500/10 text-rose-300",
  lime: "bg-lime/10 text-lime-soft",
  violet: "bg-violet-500/10 text-violet-300",
} as const;

function InsightStat({
  icon,
  value,
  label,
  accent,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  accent: keyof typeof insightAccent;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 p-3">
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", insightAccent[accent])}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[1.05rem] font-medium leading-none text-text">{value}</div>
        <p className="mt-1 truncate text-[0.7rem] text-dim">{label}</p>
      </div>
    </div>
  );
}

function FilterChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-pill border px-3 py-1.5 text-[0.76rem] font-medium transition-colors",
        active
          ? "border-lime/40 bg-lime/10 text-lime-soft"
          : "border-line-2 bg-surface-2 text-muted hover:text-text",
      )}
    >
      {label}
    </button>
  );
}
