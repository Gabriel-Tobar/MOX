"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ImagePlus, LayoutGrid, X } from "lucide-react";
import { Field, Input, Textarea, buttonCls } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { familyList, familyMeta } from "@/lib/meta";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { MarketCategory, MaterialFamily } from "@/lib/types";
import { cn } from "@/lib/utils";

const accentOptions = ["#F5C542", "#F2B84B", "#66E0A3", "#F58AC0", "#E8A76B", "#9AA495", "#7FD1E8", "#B79CF0"];

/** Modal de criar/editar categoria do Mercado — só ADM. Capa é opcional; sem ela, usa o degradê de acento. */
export function CategoryFormModal({
  category,
  onClose,
  onSave,
}: {
  category?: MarketCategory | null;
  onClose: () => void;
  onSave: (input: Omit<MarketCategory, "id" | "createdAt" | "updatedAt">) => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState(category?.label ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [coverImage, setCoverImage] = useState(category?.coverImage ?? "");
  const [accent, setAccent] = useState(category?.accent ?? accentOptions[0]);
  const [families, setFamilies] = useState<MaterialFamily[]>(category?.families ?? []);

  function toggleFamily(f: MaterialFamily) {
    setFamilies((fs) => (fs.includes(f) ? fs.filter((x) => x !== f) : [...fs, f]));
  }

  function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast(t("banner.field.image.err.type"), "error");
    if (file.size > 5 * 1024 * 1024) return toast(t("banner.field.image.err.size"), "error");
    const reader = new FileReader();
    reader.onload = () => setCoverImage(String(reader.result));
    reader.readAsDataURL(file);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || !description.trim() || families.length === 0) return;
    onSave({
      label: label.trim(),
      description: description.trim(),
      coverImage: coverImage || undefined,
      accent,
      families,
    });
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[170] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <LayoutGrid className="h-5 w-5 text-lime-soft" /> {category ? t("common.edit") : "Nova categoria"}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label="Capa da categoria">
            <input ref={fileRef} type="file" accept="image/*" onChange={onPickImage} className="hidden" />
            {coverImage ? (
              <div className="relative overflow-hidden rounded-xl border border-line-2">
                <img src={coverImage} alt="" className="h-32 w-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2">
                  <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-text hover:bg-surface">
                    {t("banner.field.image.change")}
                  </button>
                  <button type="button" onClick={() => setCoverImage("")} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-rose-300 hover:bg-surface">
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
          <Field label="Nome da categoria"><Input value={label} onChange={(e) => setLabel(e.target.value)} required autoFocus placeholder="Ex: Geração de energia" /></Field>
          <Field label="Descrição"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="Ex: Painéis solares e equipamentos eólicos." /></Field>
          <Field label="Cor de destaque (sem capa)">
            <div className="flex flex-wrap gap-2">
              {accentOptions.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAccent(a)}
                  className={cn("h-8 w-8 rounded-full ring-2 ring-offset-2 ring-offset-surface transition-transform", accent === a ? "scale-110 ring-lime" : "ring-transparent")}
                  style={{ background: a }}
                  aria-label={a}
                />
              ))}
            </div>
          </Field>
          <Field label="Famílias de material nesta categoria">
            <div className="flex flex-wrap gap-2">
              {familyList.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleFamily(f)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[0.76rem] font-medium transition-colors",
                    families.includes(f)
                      ? "border-lime/40 bg-lime/10 text-lime-soft"
                      : "border-line-2 bg-surface-2 text-dim hover:text-muted",
                  )}
                >
                  <FamilyIcon family={f} className="h-3.5 w-3.5" />
                  {t(familyMeta[f].key as DictKey)}
                </button>
              ))}
            </div>
            {families.length === 0 && <p className="mt-1.5 text-[0.7rem] text-amber-300">Escolha ao menos uma família.</p>}
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
