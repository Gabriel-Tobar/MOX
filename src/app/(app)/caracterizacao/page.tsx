"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp,
  Recycle,
  Users,
  Boxes,
  FlaskConical,
  BarChart3,
  Microscope,
  Hash,
  ChevronDown,
  Plus,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader, KpiCard, Timestamps } from "@/components/common";
import { Badge, Field, Input, Select, Textarea, ConfirmDialog, buttonCls } from "@/components/ui";
import { Donut } from "@/components/charts";
import { FamilyIcon } from "@/components/family-icon";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { insights } from "@/lib/data/seed";
import { familyList, familyMeta } from "@/lib/meta";
import { compact, money, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Characterization, MaterialFamily } from "@/lib/types";

const palette = ["rgb(var(--accent))", "#232A3D", "#7FD1E8", "#B79CF0"];

export default function CharacterizationPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === "admin";
  const { characterizations, deleteCharacterization, restoreTrashItem } = useData();
  const [tab, setTab] = useState<"market" | "knowledge">("market");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Characterization | "new" | null>(null);
  const [deleting, setDeleting] = useState<Characterization | null>(null);

  function remove(ch: Characterization) {
    const trashId = deleteCharacterization(ch.id);
    toast(t("char.deleted"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId); toast(t("common.restored"), "success"); } });
    setDeleting(null);
  }

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  const avgRecover = Math.round(insights.reduce((a, i) => a + i.recoverablePct, 0) / insights.length);
  const totalBuyers = insights.reduce((a, i) => a + i.buyersMapped, 0);
  const totalVol = insights.reduce((a, i) => a + i.volumeAnalyzedTon, 0);

  return (
    <div>
      <PageHeader title={t("char.title")} subtitle={t("char.subtitle")} />

      {/* Alternância mercado / conhecimento */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line-2 bg-surface-2 p-1">
          <Tab active={tab === "market"} onClick={() => setTab("market")} icon={<BarChart3 className="h-4 w-4" />} label={t("char.market")} />
          <Tab active={tab === "knowledge"} onClick={() => setTab("knowledge")} icon={<Microscope className="h-4 w-4" />} label={t("char.knowledge")} />
        </div>
        {isAdmin && tab === "knowledge" && (
          <button onClick={() => setEditing("new")} className={buttonCls("lime", "sm")}>
            <Plus className="h-4 w-4" /> {t("char.newRecord")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <KpiCard label={t("nav.characterization")} value={String(insights.length)} icon={<Recycle className="h-[18px] w-[18px]" />} accent="lime" info={t("tip.char.total")} />
        <KpiCard label={t("char.recoverable")} value={`${avgRecover}%`} icon={<TrendingUp className="h-[18px] w-[18px]" />} accent="sky" info={t("tip.char.recoverable")} />
        <KpiCard label={t("char.buyers")} value={String(totalBuyers)} icon={<Users className="h-[18px] w-[18px]" />} accent="violet" info={t("tip.char.buyers")} />
        <KpiCard label={t("char.analyzed")} value={`${compact(totalVol, lang)} t`} icon={<Boxes className="h-[18px] w-[18px]" />} accent="amber" info={t("tip.char.analyzed")} />
      </div>

      {tab === "market" ? (
        <motion.div key="market" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3.5 space-y-2.5">
          {insights.map((ins) => {
            const meta = familyMeta[ins.family];
            const isOpen = open.has(ins.family);
            return (
              <div key={ins.family} className="card-surface overflow-hidden">
                <button onClick={() => toggle(ins.family)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3.5 text-left sm:flex-nowrap">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
                    <FamilyIcon family={ins.family} className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-[9rem] flex-1">
                    <span className="block truncate text-[0.92rem] font-medium text-text">{t(meta.key as DictKey)}</span>
                    <span className="block text-[0.72rem] text-dim">US$ {ins.refPriceUsdTon}/t</span>
                  </span>
                  <span className="hidden shrink-0 items-center gap-5 text-[0.78rem] text-muted md:flex">
                    <InlineStat label={t("char.recoverable")} value={`${ins.recoverablePct}%`} />
                    <InlineStat label={t("char.buyers")} value={String(ins.buyersMapped)} />
                    <InlineStat label={t("char.analyzed")} value={`${compact(ins.volumeAnalyzedTon, lang)}t`} />
                  </span>
                  <Badge className={cn("shrink-0 ring-1", ins.trendPct >= 0 ? "text-lime-soft bg-lime/10 ring-lime/30" : "text-rose-300 bg-rose-500/10 ring-rose-500/30")}>
                    <TrendingUp className="h-3 w-3" /> {ins.trendPct >= 0 ? "+" : ""}{ins.trendPct}%
                  </Badge>
                  <ChevronDown className={cn("h-4 w-4 shrink-0 text-dim transition-transform", isOpen && "rotate-180")} />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                      <div className="flex flex-wrap items-center gap-5 border-t border-line px-4 py-4 md:flex-nowrap">
                        <Donut segments={ins.composition.map((c) => ({ value: c.pct }))} size={116} centerLabel={`${ins.recoverablePct}%`} centerSub={t("char.recoverable")} />
                        <div className="flex-1 space-y-2">
                          {ins.composition.map((c, i) => (
                            <div key={c.label} className="flex items-center gap-2 text-[0.8rem]">
                              <i className="h-2.5 w-2.5 rounded-full" style={{ background: palette[i % palette.length] }} />
                              <span className="flex-1 text-muted">{c.label}</span>
                              <span className="font-medium text-text">{c.pct}%</span>
                            </div>
                          ))}
                          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 pt-1 md:hidden">
                            <InlineStat label={t("char.buyers")} value={String(ins.buyersMapped)} />
                            <InlineStat label={t("char.analyzed")} value={`${compact(ins.volumeAnalyzedTon, lang)}t`} />
                          </div>
                          <div className="pt-1"><Timestamps createdAt={ins.updatedAt} updatedAt={ins.updatedAt} compact /></div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </motion.div>
      ) : (
        <motion.div key="knowledge" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3.5 space-y-2.5">
          {characterizations.map((ch) => {
            const meta = familyMeta[ch.family];
            const isOpen = open.has(ch.id);
            return (
              <div key={ch.id} className="card-surface overflow-hidden">
                <div onClick={() => toggle(ch.id)} className="flex w-full cursor-pointer flex-wrap items-center gap-3 px-4 py-3.5 text-left sm:flex-nowrap">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
                    <FamilyIcon family={ch.family} className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-[9rem] flex-1">
                    <span className="block truncate text-[0.92rem] font-medium text-text">{ch.material}</span>
                    <span className="block text-[0.72rem] text-dim">{ch.weightTon} t · {money(ch.estValue, lang)}</span>
                  </span>
                  {ch.projectId && <Badge className="hidden shrink-0 bg-surface-3 text-lime-soft ring-line-2 sm:inline-flex"><Hash className="h-3 w-3" />{ch.projectId}</Badge>}
                  <span className="hidden shrink-0 items-center gap-5 text-[0.78rem] text-muted md:flex">
                    <InlineStat label={t("char.purity")} value={`${ch.purityPct}%`} />
                  </span>
                  {isAdmin && (
                    <span className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditing(ch); }}
                        className="grid h-7 w-7 place-items-center rounded-md text-dim hover:text-lime-soft"
                        title={t("common.edit")}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setDeleting(ch); }}
                        className="grid h-7 w-7 place-items-center rounded-md text-dim hover:text-rose-300"
                        title={t("common.delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                  <ChevronDown className={cn("h-4 w-4 shrink-0 text-dim transition-transform", isOpen && "rotate-180")} />
                </div>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                      <div className="grid grid-cols-1 gap-5 border-t border-line px-4 py-4 lg:grid-cols-[auto_1fr]">
                        <div className="flex flex-col items-center gap-2">
                          <Donut segments={ch.composition.map((c) => ({ value: c.pct }))} size={112} centerLabel={`${ch.purityPct}%`} centerSub={t("char.purity")} />
                        </div>
                        <div>
                          <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                            <Row icon={<FlaskConical className="h-3.5 w-3.5" />} label={t("char.subcomponents")} value={ch.subcomponents} />
                            <Row label={t("char.contamination")} value={ch.contamination} />
                            <div className="sm:col-span-2">
                              <Row label={t("char.markets")} value={ch.markets.join(" · ")} />
                            </div>
                          </div>
                          <div className="mt-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5">
                            <p className="text-[0.68rem] uppercase tracking-wide text-dim">{t("char.comments")}</p>
                            <p className="mt-1 text-[0.83rem] leading-relaxed text-muted">{ch.comments}</p>
                          </div>
                          <div className="mt-3"><Timestamps createdAt={ch.createdAt} updatedAt={ch.updatedAt} compact /></div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </motion.div>
      )}

      <AnimatePresence>
        {editing && <CharacterizationModal characterization={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {deleting && (
          <ConfirmDialog
            title={t("common.delete")}
            description={t("char.delete.confirm").replace("{name}", deleting.material)}
            confirmLabel={t("common.delete")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => remove(deleting)}
            onCancel={() => setDeleting(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Tab({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} className={cn("inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[0.85rem] font-medium transition-colors", active ? "bg-lime text-lime-ink" : "text-muted hover:text-text")}>
      {icon}{label}
    </button>
  );
}

function InlineStat({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col leading-tight">
      <span className="font-medium text-text">{value}</span>
      <span className="text-[0.64rem] text-dim">{label}</span>
    </span>
  );
}

function Row({ icon, label, value, accent }: { icon?: React.ReactNode; label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[0.66rem] uppercase tracking-wide text-dim">{icon}{label}</div>
      <div className={cn("mt-0.5 text-[0.83rem]", accent ? "font-medium text-lime-soft" : "text-text")}>{value}</div>
    </div>
  );
}

/* ---------------- Modal criar/editar material ---------------- */
function CharacterizationModal({ characterization: ch, onClose }: { characterization: Characterization | null; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { addCharacterization, updateCharacterization } = useData();

  const [material, setMaterial] = useState(ch?.material ?? "");
  const [family, setFamily] = useState<MaterialFamily>(ch?.family ?? "solar");
  const [subcomponents, setSubcomponents] = useState(ch?.subcomponents ?? "");
  const [purityPct, setPurityPct] = useState(String(ch?.purityPct ?? ""));
  const [contamination, setContamination] = useState(ch?.contamination ?? "");
  const [weightTon, setWeightTon] = useState(String(ch?.weightTon ?? ""));
  const [estValue, setEstValue] = useState(String(ch?.estValue ?? ""));
  const [markets, setMarkets] = useState(ch?.markets.join(", ") ?? "");
  const [comments, setComments] = useState(ch?.comments ?? "");
  const [composition, setComposition] = useState<{ label: string; pct: number }[]>(
    ch?.composition ?? [{ label: "", pct: 0 }],
  );

  function updateCompRow(i: number, patch: Partial<{ label: string; pct: number }>) {
    setComposition((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function addCompRow() {
    setComposition((rows) => [...rows, { label: "", pct: 0 }]);
  }
  function removeCompRow(i: number) {
    setComposition((rows) => rows.filter((_, idx) => idx !== i));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!material.trim()) return toast(t("char.material"), "error");
    const patch = {
      material: material.trim(),
      family,
      subcomponents: subcomponents.trim(),
      purityPct: Number(purityPct) || 0,
      contamination: contamination.trim(),
      weightTon: Number(weightTon) || 0,
      estValue: Number(estValue) || 0,
      markets: markets.split(",").map((m) => m.trim()).filter(Boolean),
      comments: comments.trim(),
      composition: composition.filter((r) => r.label.trim()),
    };
    if (ch) updateCharacterization(ch.id, patch);
    else addCharacterization(patch);
    toast(t("char.saved"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{ch ? t("common.edit") : t("char.newRecord")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("char.material")}><Input value={material} onChange={(e) => setMaterial(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("opp.field.assetType")}>
              <Select value={family} onChange={(e) => setFamily(e.target.value as MaterialFamily)}>
                {familyList.map((f) => <option key={f} value={f}>{t(familyMeta[f].key as DictKey)}</option>)}
              </Select>
            </Field>
            <Field label={t("char.purity")}><Input type="number" min={0} max={100} value={purityPct} onChange={(e) => setPurityPct(e.target.value)} /></Field>
            <Field label={t("char.weight")}><Input type="number" min={0} value={weightTon} onChange={(e) => setWeightTon(e.target.value)} /></Field>
            <Field label={t("opp.field.value")}><Input type="number" min={0} value={estValue} onChange={(e) => setEstValue(e.target.value)} /></Field>
          </div>
          <Field label={t("char.subcomponents")}><Input value={subcomponents} onChange={(e) => setSubcomponents(e.target.value)} /></Field>
          <Field label={t("char.contamination")}><Input value={contamination} onChange={(e) => setContamination(e.target.value)} /></Field>
          <Field label={t("char.markets")} hint={t("char.markets.hint")}><Input value={markets} onChange={(e) => setMarkets(e.target.value)} placeholder="Ex: Refino de cobre, Aço secundário" /></Field>
          <Field label={t("char.comments")}><Textarea value={comments} onChange={(e) => setComments(e.target.value)} /></Field>

          <div>
            <span className="mb-2 block text-[0.78rem] font-medium text-muted">{t("char.composition")}</span>
            <div className="space-y-2">
              {composition.map((row, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input value={row.label} onChange={(e) => updateCompRow(i, { label: e.target.value })} placeholder={t("char.composition.label")} className="flex-1" />
                  <Input type="number" min={0} max={100} value={row.pct || ""} onChange={(e) => updateCompRow(i, { pct: Number(e.target.value) || 0 })} placeholder="%" className="w-20" />
                  <button type="button" onClick={() => removeCompRow(i)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-dim hover:text-rose-300"><X className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
            {composition.length < 5 && (
              <button type="button" onClick={addCompRow} className="mt-2 inline-flex items-center gap-1.5 text-[0.78rem] text-muted hover:text-lime-soft">
                <Plus className="h-3.5 w-3.5" /> {t("char.composition.add")}
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}><Plus className="h-4 w-4" /> {t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
