"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FlaskConical,
  Microscope,
  Pencil,
  Plus,
  TrendingDown,
  TrendingUp,
  Trash2,
  Recycle,
  Users,
  Boxes,
} from "lucide-react";
import { PageHeader, KpiCard, Timestamps } from "@/components/common";
import { Badge, Button, Card, ConfirmDialog, SectionTitle } from "@/components/ui";
import { Donut } from "@/components/charts";
import { FamilyIcon } from "@/components/family-icon";
import { CharacterizationFormModal } from "@/components/caracterizacao/characterization-form-modal";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { insights } from "@/lib/data/seed";
import { familyMeta } from "@/lib/meta";
import { compact, cn, money } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Characterization } from "@/lib/types";

const palette = ["rgb(var(--accent))", "#232A3D", "#7FD1E8", "#B79CF0"];

export default function CharacterizationPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  // A base de conhecimento é laudo técnico da MOX: usuário comum lê, só o ADM escreve.
  // Quem anuncia continua descrevendo o material dele no próprio cadastro do ativo.
  const isAdmin = user?.role === "admin";
  const {
    characterizations,
    projects,
    addCharacterization,
    updateCharacterization,
    deleteCharacterization,
    restoreTrashItem,
  } = useData();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Characterization | null>(null);
  const [confirming, setConfirming] = useState<Characterization | null>(null);

  /* Os KPIs de topo somam as caracterizações reais do sistema — antes vinham do bloco de
     inteligência de mercado, que é dado fixo de referência e não mexia quando alguém
     cadastrava algo. Ver "0 caracterizações" num sistema vazio é o comportamento certo. */
  const avgPurity = characterizations.length
    ? Math.round(characterizations.reduce((a, c) => a + c.purityPct, 0) / characterizations.length)
    : 0;
  const totalWeight = characterizations.reduce((a, c) => a + c.weightTon, 0);
  const totalValue = characterizations.reduce((a, c) => a + c.estValue, 0);

  // Esconder o botão resolve a tela, mas quem chegar por outro caminho (um estado antigo,
  // um atalho) ainda cairia no formulário. As portas de escrita conferem o papel também.
  function openNew() {
    if (!isAdmin) return;
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(c: Characterization) {
    if (!isAdmin) return;
    setEditing(c);
    setFormOpen(true);
  }

  function handleSave(input: Omit<Characterization, "id" | "createdAt" | "updatedAt">) {
    if (!isAdmin) return;
    if (editing) {
      updateCharacterization(editing.id, input);
      toast("Caracterização atualizada.", "success");
    } else {
      const created = addCharacterization(input);
      toast(`Caracterização ${created.id} criada.`, "success");
    }
    setEditing(null);
  }

  function handleDelete(c: Characterization) {
    if (!isAdmin) return;
    const trashId = deleteCharacterization(c.id);
    setConfirming(null);
    toast("Caracterização excluída.", "error", {
      label: t("common.undo"),
      onClick: () => {
        restoreTrashItem(trashId)
          ? toast(t("common.restored"), "success")
          : toast("Não foi possível restaurar este item.", "error");
      },
    });
  }

  return (
    <div>
      <PageHeader
        title={t("char.title")}
        subtitle={t("char.subtitle")}
        actions={
          isAdmin ? (
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> {t("char.newRecord")}
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <KpiCard
          label={t("char.record")}
          value={String(characterizations.length)}
          icon={<Microscope className="h-[18px] w-[18px]" />}
          accent="lime"
          info={t("tip.char.total")}
        />
        <KpiCard
          label={t("char.purity")}
          value={characterizations.length ? `${avgPurity}%` : "0%"}
          icon={<TrendingUp className="h-[18px] w-[18px]" />}
          accent="sky"
          info={t("tip.char.recoverable")}
        />
        <KpiCard
          label={t("char.weight")}
          value={`${compact(totalWeight, lang)} t`}
          icon={<Boxes className="h-[18px] w-[18px]" />}
          accent="violet"
          info={t("tip.char.analyzed")}
        />
        <KpiCard
          label={t("char.estValue")}
          value={money(totalValue, lang)}
          icon={<FlaskConical className="h-[18px] w-[18px]" />}
          accent="amber"
        />
      </div>

      {/* ---------- Caracterizações cadastradas ---------- */}
      <Card spotlight={false} className="mt-3.5">
        <SectionTitle
          title={t("char.knowledge")}
          hint="As análises técnicas registradas no sistema. Cadastrar um ativo com a etapa técnica preenchida também cria uma aqui."
        />

        {characterizations.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-surface-2 text-dim">
              <Microscope className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[0.9rem] text-text">Nenhuma caracterização cadastrada</p>
              <p className="mt-1 max-w-[46ch] text-[0.8rem] text-dim">
                {isAdmin
                  ? "Registre a análise técnica de um material para começar a base de conhecimento."
                  : "A MOX ainda não publicou análises técnicas aqui."}
              </p>
            </div>
            {isAdmin && (
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4" /> {t("char.newRecord")}
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {characterizations.map((c) => {
              const meta = familyMeta[c.family];
              const project = c.projectId ? projects.find((p) => p.id === c.projectId) : undefined;
              return (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-line-2 bg-surface-2 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                        style={{ background: `${meta.accent}1a`, color: meta.accent }}
                      >
                        <FamilyIcon family={c.family} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[0.92rem] font-medium text-text">{c.material}</p>
                        <p className="truncate text-[0.72rem] text-dim">
                          {c.id}
                          {project ? ` · ${project.name}` : ""}
                        </p>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => openEdit(c)}
                          className="rounded-lg p-2 text-dim transition-colors hover:bg-surface-3 hover:text-lime-soft"
                          aria-label={t("common.edit")}
                          title={t("common.edit")}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirming(c)}
                          className="rounded-lg p-2 text-dim transition-colors hover:bg-surface-3 hover:text-rose-300"
                          aria-label={t("common.delete")}
                          title={t("common.delete")}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                    <MiniStat label={t("char.purity")} value={`${c.purityPct}%`} />
                    <MiniStat label={t("char.weight")} value={`${compact(c.weightTon, lang)}t`} />
                    <MiniStat label={t("char.estValue")} value={money(c.estValue, lang)} />
                  </div>

                  {c.composition.length > 0 && (
                    <div className="mt-3.5 flex flex-wrap items-center gap-4 border-t border-line pt-3.5">
                      <Donut
                        segments={c.composition.map((x) => ({ value: x.pct }))}
                        size={92}
                        centerLabel={`${c.purityPct}%`}
                        centerSub={t("char.purity")}
                      />
                      <div className="min-w-[140px] flex-1 space-y-1.5">
                        {c.composition.map((x, i) => (
                          <div key={x.label} className="flex items-center gap-2 text-[0.76rem]">
                            <i
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ background: palette[i % palette.length] }}
                            />
                            <span className="flex-1 truncate text-muted">{x.label}</span>
                            <span className="font-medium text-text">{x.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(c.subcomponents || c.contamination) && (
                    <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-[0.76rem]">
                      {c.subcomponents && (
                        <DetailLine label={t("char.subcomponents")} value={c.subcomponents} />
                      )}
                      {c.contamination && (
                        <DetailLine label={t("char.contamination")} value={c.contamination} />
                      )}
                    </dl>
                  )}

                  {c.markets.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {c.markets.map((m) => (
                        <span
                          key={m}
                          className="rounded-pill border border-line-2 bg-surface-3 px-2.5 py-1 text-[0.72rem] text-muted"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  )}

                  {c.comments && (
                    <p className="mt-3 rounded-lg border border-line-2 bg-surface-3 px-3 py-2 text-[0.76rem] leading-relaxed text-muted">
                      {c.comments}
                    </p>
                  )}

                  <div className="mt-3">
                    <Timestamps createdAt={c.createdAt} updatedAt={c.updatedAt} compact />
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ---------- Inteligência de mercado (referência MOX) ---------- */}
      <div className="mt-3.5">
        <SectionTitle
          title={t("char.market")}
          hint="Referência de mercado por família de material, mantida pela MOX. Não muda com o que é cadastrado no sistema."
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 xl:grid-cols-3"
      >
        {insights.map((ins) => {
          const meta = familyMeta[ins.family];
          return (
            <div key={ins.family} className="card-surface spot p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                    style={{ background: `${meta.accent}1a`, color: meta.accent }}
                  >
                    <FamilyIcon family={ins.family} className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[0.95rem] font-medium text-text">{t(meta.key as DictKey)}</p>
                    <p className="text-[0.76rem] text-dim">US$ {ins.refPriceUsdTon}/t</p>
                  </div>
                </div>
                <Badge
                  className={cn(
                    "shrink-0 ring-1",
                    ins.trendPct >= 0
                      ? "text-lime-soft bg-lime/10 ring-lime/30"
                      : "text-rose-300 bg-rose-500/10 ring-rose-500/30",
                  )}
                >
                  {ins.trendPct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{" "}
                  {ins.trendPct >= 0 ? "+" : ""}
                  {ins.trendPct}%
                </Badge>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <MiniStat label={t("char.recoverable")} value={`${ins.recoverablePct}%`} />
                <MiniStat label={t("char.buyers")} value={String(ins.buyersMapped)} />
                <MiniStat label={t("char.analyzed")} value={`${compact(ins.volumeAnalyzedTon, lang)}t`} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-line pt-4">
                <Donut
                  segments={ins.composition.map((c) => ({ value: c.pct }))}
                  size={104}
                  centerLabel={`${ins.recoverablePct}%`}
                  centerSub={t("char.recoverable")}
                />
                <div className="flex-1 space-y-1.5">
                  {ins.composition.map((c, i) => (
                    <div key={c.label} className="flex items-center gap-2 text-[0.78rem]">
                      <i
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: palette[i % palette.length] }}
                      />
                      <span className="flex-1 truncate text-muted">{c.label}</span>
                      <span className="font-medium text-text">{c.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3">
                <Timestamps createdAt={ins.updatedAt} updatedAt={ins.updatedAt} compact />
              </div>
            </div>
          );
        })}
      </motion.div>

      <AnimatePresence>
        {formOpen && (
          <CharacterizationFormModal
            characterization={editing}
            projects={projects}
            onClose={() => {
              setFormOpen(false);
              setEditing(null);
            }}
            onSave={handleSave}
          />
        )}
        {confirming && (
          <ConfirmDialog
            title="Excluir caracterização"
            description={`"${confirming.material}" será removida da base de conhecimento. Você poderá desfazer logo em seguida.`}
            confirmLabel={t("common.delete")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => handleDelete(confirming)}
            onCancel={() => setConfirming(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
      <div className="truncate px-1 text-[0.84rem] font-medium text-text">{value}</div>
      <div className="text-[0.6rem] text-dim">{label}</div>
    </div>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-dim">{label}:</dt>
      <dd className="min-w-0 flex-1 text-muted">{value}</dd>
    </div>
  );
}
