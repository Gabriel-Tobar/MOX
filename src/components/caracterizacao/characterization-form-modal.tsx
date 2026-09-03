"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Microscope, Plus, Trash2, X } from "lucide-react";
import { Button, Field, Input, Select, Textarea, TagInput } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { familyList, familyMeta } from "@/lib/meta";
import { cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Characterization, MaterialFamily, Project } from "@/lib/types";

type Row = { label: string; pct: number };

/**
 * Modal de criar/editar uma caracterização técnica.
 *
 * Até aqui a caracterização só nascia de carona no cadastro de um ativo — e só se a
 * pessoa tivesse preenchido a etapa técnica. Quem quisesse corrigir um número depois,
 * ou lançar a análise de um material que ainda não virou anúncio, não tinha por onde.
 * Esta é essa porta.
 */
export function CharacterizationFormModal({
  characterization,
  projects,
  onClose,
  onSave,
}: {
  characterization?: Characterization | null;
  projects: Project[];
  onClose: () => void;
  onSave: (input: Omit<Characterization, "id" | "createdAt" | "updatedAt">) => void;
}) {
  const { t } = useI18n();
  const toast = useToast();

  const [material, setMaterial] = useState(characterization?.material ?? "");
  const [family, setFamily] = useState<MaterialFamily>(characterization?.family ?? "solar");
  const [projectId, setProjectId] = useState(characterization?.projectId ?? "");
  const [subcomponents, setSubcomponents] = useState(characterization?.subcomponents ?? "");
  const [purityPct, setPurityPct] = useState(
    characterization ? String(characterization.purityPct) : "",
  );
  const [contamination, setContamination] = useState(characterization?.contamination ?? "");
  const [weightTon, setWeightTon] = useState(
    characterization ? String(characterization.weightTon) : "",
  );
  const [estValue, setEstValue] = useState(
    characterization ? String(characterization.estValue) : "",
  );
  const [markets, setMarkets] = useState<string[]>(characterization?.markets ?? []);
  const [comments, setComments] = useState(characterization?.comments ?? "");
  const [composition, setComposition] = useState<Row[]>(
    characterization?.composition?.length ? characterization.composition : [{ label: "", pct: 0 }],
  );

  const compTotal = composition.reduce((a, r) => a + (Number(r.pct) || 0), 0);

  function setRow(i: number, patch: Partial<Row>) {
    setComposition((rows) => rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setComposition((rows) => [...rows, { label: "", pct: 0 }]);
  }
  function removeRow(i: number) {
    setComposition((rows) => (rows.length === 1 ? rows : rows.filter((_, n) => n !== i)));
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!material.trim()) return toast("Informe o material caracterizado.", "error");

    const rows = composition
      .filter((r) => r.label.trim())
      .map((r) => ({ label: r.label.trim(), pct: Number(r.pct) || 0 }));

    // A composição é uma divisão do material: passar de 100% é erro de digitação, não
    // uma opinião — vale barrar antes de virar um gráfico sem sentido na tela.
    if (rows.reduce((a, r) => a + r.pct, 0) > 100) {
      return toast("A composição soma mais de 100%.", "error");
    }

    onSave({
      projectId: projectId || undefined,
      material: material.trim(),
      family,
      subcomponents: subcomponents.trim(),
      purityPct: Number(purityPct) || 0,
      contamination: contamination.trim(),
      weightTon: Number(weightTon) || 0,
      estValue: Number(estValue) || 0,
      markets,
      comments: comments.trim(),
      composition: rows,
    });
    onClose();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[170] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <Microscope className="h-5 w-5 text-lime-soft" />
            {characterization ? "Editar caracterização" : "Nova caracterização"}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text" aria-label={t("common.cancel")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={save} className="space-y-4">
          <Field label="Material caracterizado">
            <Input
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              required
              autoFocus
              placeholder="Ex: Módulo fotovoltaico (Si cristalino)"
            />
          </Field>

          <Field label="Família de material">
            <div className="flex flex-wrap gap-2">
              {familyList.map((f) => {
                const meta = familyMeta[f];
                const active = family === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFamily(f)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-pill border px-3 py-1.5 text-[0.78rem] transition-colors",
                      active
                        ? "border-lime/50 bg-lime/[0.09] text-lime-soft"
                        : "border-line-2 bg-surface-2 text-muted hover:border-line-2 hover:text-text",
                    )}
                  >
                    <FamilyIcon family={f} className="h-3.5 w-3.5" />
                    {t(meta.key as DictKey)}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Projeto vinculado" hint="Opcional — liga esta análise a um projeto já existente.">
            <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Sem projeto vinculado</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.name}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Pureza / recuperável (%)">
              <Input
                type="number"
                min={0}
                max={100}
                value={purityPct}
                onChange={(e) => setPurityPct(e.target.value)}
                placeholder="Ex: 88"
              />
            </Field>
            <Field label="Peso analisado (t)">
              <Input
                type="number"
                min={0}
                value={weightTon}
                onChange={(e) => setWeightTon(e.target.value)}
                placeholder="Ex: 62"
              />
            </Field>
            <Field label="Valor estimado (US$)">
              <Input
                type="number"
                min={0}
                value={estValue}
                onChange={(e) => setEstValue(e.target.value)}
                placeholder="Ex: 148000"
              />
            </Field>
            <Field label="Contaminação">
              <Input
                value={contamination}
                onChange={(e) => setContamination(e.target.value)}
                placeholder="Ex: EVA laminado"
              />
            </Field>
          </div>

          <Field label="Subcomponentes">
            <Textarea
              value={subcomponents}
              onChange={(e) => setSubcomponents(e.target.value)}
              placeholder="Ex: Vidro temperado, moldura de alumínio, células de silício…"
            />
          </Field>

          <Field label="Mercados de destino" hint="Enter ou vírgula para adicionar.">
            <TagInput value={markets} onChange={setMarkets} placeholder="Ex: Alumínio secundário" />
          </Field>

          {/* Composição */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[0.78rem] font-medium text-muted">Composição do material</span>
              <span
                className={cn(
                  "text-[0.74rem]",
                  compTotal > 100 ? "text-rose-300" : compTotal === 100 ? "text-lime-soft" : "text-dim",
                )}
              >
                {compTotal}% de 100%
              </span>
            </div>
            <div className="space-y-2">
              {composition.map((row, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={row.label}
                    onChange={(e) => setRow(i, { label: e.target.value })}
                    placeholder="Ex: Vidro"
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={row.pct || ""}
                    onChange={(e) => setRow(i, { pct: Number(e.target.value) })}
                    placeholder="%"
                    className="w-24"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(i)}
                    disabled={composition.length === 1}
                    className="shrink-0 rounded-lg p-2 text-dim transition-colors hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={t("common.delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addRow}
              className="mt-2 inline-flex items-center gap-1.5 text-[0.78rem] text-lime-soft transition-colors hover:text-lime"
            >
              <Plus className="h-3.5 w-3.5" /> Adicionar componente
            </button>
          </div>

          <Field label="Comentários técnicos">
            <Textarea
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Observações da análise, rotas de recuperação, ressalvas…"
            />
          </Field>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <Button type="button" variant="dark" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit">{t("common.save")}</Button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
