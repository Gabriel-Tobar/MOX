"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ImagePlus, X } from "lucide-react";
import { Field, Input, Textarea, Select, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { familyList, familyMeta } from "@/lib/meta";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { LeadStage, MaterialFamily, Opportunity } from "@/lib/types";

const leadStages: LeadStage[] = ["novo", "caracterizacao", "qualificado", "conectado", "negociacao", "fechado", "perdido"];

/** Modal de edição do ativo (admin) — usado no Mercado e na página de detalhe da oportunidade. */
export function AssetEditModal({ opportunity: o, onClose }: { opportunity: Opportunity; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { updateOpportunity } = useData();
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(o.title);
  const [family, setFamily] = useState<MaterialFamily>(o.family);
  const [stage, setStage] = useState<LeadStage>(o.stage);
  const [volumeTon, setVolumeTon] = useState(String(o.volumeTon));
  const [estValue, setEstValue] = useState(String(o.estValue));
  const [location, setLocation] = useState(o.location);
  const [country, setCountry] = useState(o.country);
  const [notes, setNotes] = useState(o.notes ?? "");
  const [contactPhone, setContactPhone] = useState(o.contactPhone ?? "");
  const [imageUrl, setImageUrl] = useState(o.imageUrl ?? "");

  function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast(t("banner.field.image.err.type"), "error");
    if (file.size > 5 * 1024 * 1024) return toast(t("banner.field.image.err.size"), "error");
    const reader = new FileReader();
    reader.onload = () => setImageUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    updateOpportunity(o.id, {
      title: title.trim(),
      family,
      stage,
      volumeTon: Number(volumeTon) || 0,
      estValue: Number(estValue) || 0,
      location: location.trim(),
      country: country.trim(),
      notes: notes.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      imageUrl: imageUrl || undefined,
    });
    toast(t("common.save"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[160] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{t("common.edit")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label="Foto de capa">
            <input ref={fileRef} type="file" accept="image/*" onChange={onPickImage} className="hidden" />
            {imageUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-line-2">
                <img src={imageUrl} alt="" className="h-32 w-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2">
                  <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-text hover:bg-surface">
                    {t("banner.field.image.change")}
                  </button>
                  <button type="button" onClick={() => setImageUrl("")} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-rose-300 hover:bg-surface">
                    {t("common.delete")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-2 bg-surface-2 py-8 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft"
              >
                <ImagePlus className="h-5 w-5" />
                <span className="text-[0.78rem]">{t("banner.field.image.pick")}</span>
              </button>
            )}
          </Field>
          <Field label="Título"><Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Família">
              <Select value={family} onChange={(e) => setFamily(e.target.value as MaterialFamily)}>
                {familyList.map((f) => <option key={f} value={f}>{t(familyMeta[f].key as DictKey)}</option>)}
              </Select>
            </Field>
            <Field label="Estágio">
              <Select value={stage} onChange={(e) => setStage(e.target.value as LeadStage)}>
                {leadStages.map((s) => <option key={s} value={s}>{t(`stage.${s}` as DictKey)}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Volume (t)"><Input type="number" value={volumeTon} onChange={(e) => setVolumeTon(e.target.value)} /></Field>
            <Field label="Valor estimado"><Input type="number" value={estValue} onChange={(e) => setEstValue(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Localização"><Input value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
            <Field label="País"><Input value={country} onChange={(e) => setCountry(e.target.value)} /></Field>
          </div>
          <Field label={t("opp.field.contactPhone")}><Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Ex: 5511987654321" /></Field>
          <Field label="Notas"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>

          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
