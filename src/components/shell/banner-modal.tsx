"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ImagePlus, Megaphone, X } from "lucide-react";
import { Field, Input, Textarea, Select, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Role, SystemBanner } from "@/lib/types";
import { cn } from "@/lib/utils";

const accents: NonNullable<SystemBanner["accent"]>[] = ["lime", "sky", "violet", "amber"];
const roleOptions: Role[] = ["buyer", "seller", "admin"];

/** Modal de criar/editar banner — usado em Início e Mercado (só ADM). */
export function BannerFormModal({
  placement,
  banner,
  onClose,
  onSave,
}: {
  placement: SystemBanner["placement"];
  banner?: SystemBanner | null;
  onClose: () => void;
  onSave: (input: Omit<SystemBanner, "id" | "createdAt" | "updatedAt">) => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(banner?.title ?? "");
  const [description, setDescription] = useState(banner?.description ?? "");
  const [imageUrl, setImageUrl] = useState(banner?.imageUrl ?? "");
  const [ctaLabel, setCtaLabel] = useState(banner?.ctaLabel ?? "");
  const [ctaHref, setCtaHref] = useState(banner?.ctaHref ?? "");
  const [accent, setAccent] = useState<NonNullable<SystemBanner["accent"]>>(banner?.accent ?? "lime");
  const [roles, setRoles] = useState<Role[]>(banner?.roles ?? []);

  function toggleRole(r: Role) {
    setRoles((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]));
  }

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
    if (!title.trim() || !description.trim()) return;
    onSave({
      title: title.trim(),
      description: description.trim(),
      imageUrl: imageUrl || undefined,
      ctaLabel: ctaLabel.trim() || undefined,
      ctaHref: ctaHref.trim() || undefined,
      accent,
      roles: roles.length ? roles : undefined,
      placement,
    });
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[170] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <Megaphone className="h-5 w-5 text-lime-soft" /> {banner ? t("common.edit") : t("banner.new")}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("banner.field.image")}>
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
                className={cn(
                  "flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-2 bg-surface-2 py-8 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft",
                )}
              >
                <ImagePlus className="h-5 w-5" />
                <span className="text-[0.78rem]">{t("banner.field.image.pick")}</span>
              </button>
            )}
          </Field>
          <Field label={t("banner.field.title")}><Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus /></Field>
          <Field label={t("banner.field.description")}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} required /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("banner.field.ctaLabel")}><Input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} /></Field>
            <Field label={t("banner.field.ctaHref")}><Input value={ctaHref} onChange={(e) => setCtaHref(e.target.value)} placeholder="/mercado" /></Field>
          </div>
          <Field label={t("banner.field.accent")}>
            <Select value={accent} onChange={(e) => setAccent(e.target.value as NonNullable<SystemBanner["accent"]>)}>
              {accents.map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
          </Field>
          <Field label={t("banner.field.roles")}>
            <div className="flex flex-wrap gap-2">
              {roleOptions.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => toggleRole(r)}
                  className={
                    roles.includes(r)
                      ? "rounded-lg border border-lime/40 bg-lime/10 px-2.5 py-1.5 text-[0.76rem] font-medium text-lime-soft"
                      : "rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1.5 text-[0.76rem] text-dim"
                  }
                >
                  {t(`role.${r}` as DictKey)}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[0.7rem] text-dim">{t("banner.field.rolesHint")}</p>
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
