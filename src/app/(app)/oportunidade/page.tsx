"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  User,
  Phone,
  FolderPlus,
  Boxes,
  MapPin,
  CalendarClock,
  FileText,
  UploadCloud,
  Sparkles,
  PlusCircle,
  ArrowRight,
  X,
  Wand2,
  ScanSearch,
} from "lucide-react";
import { PageHeader } from "@/components/common";
import { Card, SectionTitle, Field, Input, Select, Textarea, Button } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { InfoTip } from "@/components/info-tip";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { detectFamily } from "@/lib/classify";
import { insights } from "@/lib/data/seed";
import { familyList, familyMeta } from "@/lib/meta";
import { money, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { MaterialFamily } from "@/lib/types";

/** Câmbio aproximado só para a estimativa de preço em tela — não é cotação ao vivo. */
const USD_BRL = 5.1;

export default function OpportunityPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const { projects, addOpportunityWithProject } = useData();
  const fileRef = useRef<HTMLInputElement>(null);

  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [projectMode, setProjectMode] = useState<"new" | string>("new");
  const [title, setTitle] = useState("");
  const [family, setFamily] = useState<MaterialFamily>("solar");
  const [volume, setVolume] = useState("");
  const [location, setLocation] = useState("");
  const [country, setCountry] = useState("Brasil");
  const [deadline, setDeadline] = useState("");
  const [value, setValue] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [created, setCreated] = useState<{ oppId: string; projId: string } | null>(null);
  const [familyTouched, setFamilyTouched] = useState(false);
  const [autoClassified, setAutoClassified] = useState(false);

  // Classificação automática de materiais (blueprint V3) — detecta a família
  // pelo texto do título/descrição, sem sobrepor uma escolha manual do usuário.
  useEffect(() => {
    if (familyTouched) return;
    const detected = detectFamily(`${title} ${description}`);
    if (detected && detected !== family) {
      setFamily(detected);
      setAutoClassified(true);
    } else if (!detected) {
      setAutoClassified(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, familyTouched]);

  const priceSuggestion = useMemo(() => {
    const ins = insights.find((i) => i.family === family);
    const vol = Number(volume);
    if (!ins || !vol) return null;
    return Math.round(ins.refPriceUsdTon * vol * USD_BRL);
  }, [family, volume]);

  const score = useMemo(() => {
    let s = 8;
    if (title.trim().length > 6) s += 15;
    if (company.trim()) s += 12;
    if (contact.trim()) s += 5;
    if (Number(volume) > 0) s += 15;
    if (location.trim()) s += 10;
    if (Number(value) > 0) s += 15;
    if (description.trim().length > 12) s += 15;
    if (files.length > 0) s += 15;
    return Math.min(100, s);
  }, [title, company, contact, volume, location, value, description, files]);

  function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const names = Array.from(e.target.files ?? []).map((f) => f.name);
    if (names.length) setFiles((prev) => [...prev, ...names]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return toast(t("opp.field.title"), "error");
    if (!company.trim()) return toast(t("opp.field.company"), "error");

    const { opportunity, project } = addOpportunityWithProject({
      title: title.trim(),
      family,
      company: company.trim(),
      contact: contact.trim(),
      contactPhone: contactPhone.trim() || undefined,
      volumeTon: Number(volume) || 0,
      location: location.trim(),
      country,
      deadline: deadline || undefined,
      estValue: Number(value) || 0,
      description: description.trim(),
      notes: notes.trim(),
      mediaCount: files.length,
      ownerId: user?.id ?? "me",
      ownerName: user?.name ?? "Você",
      qualityScore: score,
      linkProjectId: projectMode === "new" ? undefined : projectMode,
    });

    setCreated({ oppId: opportunity.id, projId: project.id });
    toast(`${t("opp.created.project")}: ${project.id}`, "success");
    // limpa
    setCompany(""); setContact(""); setContactPhone(""); setTitle(""); setVolume(""); setLocation("");
    setDeadline(""); setValue(""); setDescription(""); setNotes(""); setFiles([]);
    setProjectMode("new"); setFamilyTouched(false); setAutoClassified(false);
  }

  return (
    <div>
      <PageHeader title={t("opp.title")} subtitle={t("opp.subtitle")} />

      {/* Sucesso — nasce um projeto */}
      <AnimatePresence>
        {created && (
          <motion.div initial={{ opacity: 0, y: -8, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-4 overflow-hidden">
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-lime/30 bg-lime/[0.07] px-4 py-3.5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime text-lime-ink"><FolderPlus className="h-5 w-5" /></span>
                <div>
                  <p className="text-[0.9rem] font-medium text-text">{t("opp.created.project")}</p>
                  <p className="font-mono text-[0.8rem] text-lime-soft">{created.projId} · {created.oppId}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link href="/projetos" className="inline-flex items-center gap-1.5 rounded-pill bg-lime px-4 py-2 text-[0.84rem] font-semibold text-lime-ink">{t("proj.open")} <ArrowRight className="h-4 w-4" /></Link>
                <button onClick={() => setCreated(null)} className="grid h-8 w-8 place-items-center rounded-lg text-dim hover:text-text"><X className="h-4 w-4" /></button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-5">
        {/* Formulário */}
        <div className="lg:col-span-3">
          <form onSubmit={submit} className="space-y-3.5">
            {/* Identificação */}
            <Card spotlight={false}>
              <SectionTitle title={t("opp.section.identify")} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("opp.field.company")}>
                  <IconInput icon={<Building2 className="h-[18px] w-[18px]" />} value={company} onChange={setCompany} placeholder="Ex: Usina Sol do Vale" />
                </Field>
                <Field label={t("opp.field.contact")}>
                  <IconInput icon={<User className="h-[18px] w-[18px]" />} value={contact} onChange={setContact} placeholder="Ex: Marcos Vinícius" />
                </Field>
              </div>
              <div className="mt-4">
                <Field label={t("opp.field.contactPhone")}>
                  <IconInput icon={<Phone className="h-[18px] w-[18px]" />} value={contactPhone} onChange={setContactPhone} placeholder="Ex: 5511987654321" />
                </Field>
              </div>
              <div className="mt-4">
                <Field label={t("opp.field.project")}>
                  <Select value={projectMode} onChange={(e) => setProjectMode(e.target.value)}>
                    <option value="new">➕ {t("opp.newProject")}</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.id} — {p.name}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            </Card>

            {/* Ativo */}
            <Card spotlight={false}>
              <SectionTitle title={t("opp.section.asset")} />
              <Field label={t("opp.field.title")}>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: 12 transformadores 34,5kV desativados" />
              </Field>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("opp.field.assetType")}>
                  <div className="relative">
                    <Select
                      value={family}
                      onChange={(e) => { setFamily(e.target.value as MaterialFamily); setFamilyTouched(true); setAutoClassified(false); }}
                      className={autoClassified ? "border-lime/40" : undefined}
                    >
                      {familyList.map((f) => <option key={f} value={f}>{t(familyMeta[f].key as DictKey)}</option>)}
                    </Select>
                    {autoClassified && (
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-lime-soft" title={t("opp.autoClassified")}>
                        <ScanSearch className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                  {autoClassified && <p className="mt-1.5 text-[0.7rem] text-lime-soft">{t("opp.autoClassified")}</p>}
                </Field>
                <Field label={t("opp.field.volume")}>
                  <Input type="number" min={0} value={volume} onChange={(e) => setVolume(e.target.value)} placeholder="0" />
                </Field>
                <Field label={t("opp.field.location")}>
                  <IconInput icon={<MapPin className="h-[18px] w-[18px]" />} value={location} onChange={setLocation} placeholder="Cidade, UF" />
                </Field>
                <Field label={t("opp.field.country")}>
                  <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                    {["Brasil", "Chile", "Peru", "Argentina", "México", "Emirados Árabes", "Alemanha", "Portugal"].map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
                <Field label={t("opp.field.deadline")}>
                  <IconInput icon={<CalendarClock className="h-[18px] w-[18px]" />} type="date" value={deadline} onChange={setDeadline} />
                </Field>
                <Field label={t("opp.field.value")}>
                  <div className="flex gap-2">
                    <Input type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" />
                    {priceSuggestion != null && (
                      <button
                        type="button"
                        onClick={() => setValue(String(priceSuggestion))}
                        title={t("opp.suggestPrice.note")}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-lime/30 bg-lime/[0.07] px-3 text-[0.78rem] text-lime-soft transition-colors hover:bg-lime/[0.12]"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> {t("opp.suggestPrice")}
                      </button>
                    )}
                  </div>
                  {priceSuggestion != null && (
                    <p className="mt-1.5 text-[0.7rem] text-dim">{t("opp.suggestPrice.note")}</p>
                  )}
                </Field>
              </div>
              <div className="mt-4">
                <Field label={t("opp.field.description")}>
                  <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição do ativo, condição e contexto…" />
                </Field>
              </div>
              <div className="mt-4">
                <Field label={t("opp.field.notes")}>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Composição, laudos existentes, restrições de transporte…" />
                </Field>
              </div>
            </Card>

            {/* Mídia */}
            <Card spotlight={false}>
              <SectionTitle title={t("opp.section.media")} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-2 bg-surface-2 px-4 py-8 text-center transition-colors hover:border-lime/40"
              >
                <UploadCloud className="h-7 w-7 text-lime-soft" />
                <span className="text-[0.86rem] text-text">{t("opp.field.media")}</span>
                <span className="text-[0.74rem] text-dim">{t("opp.field.mediaHint")}</span>
              </button>
              <input ref={fileRef} type="file" multiple accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" onChange={onFiles} />
              {files.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {files.map((f, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 rounded-lg border border-line-2 bg-surface-3 px-2.5 py-1.5 text-[0.74rem] text-muted">
                      <FileText className="h-3.5 w-3.5 text-lime-soft" />
                      <span className="max-w-[160px] truncate">{f}</span>
                      <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-dim hover:text-rose-300"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              )}
            </Card>

            <Button type="submit" size="lg" className="w-full sm:w-auto">
              <PlusCircle className="h-4 w-4" /> {t("opp.create")}
            </Button>
          </form>
        </div>

        {/* Prontidão ao vivo */}
        <div className="lg:col-span-2">
          <Card className="lg:sticky lg:top-20">
            <div className="mb-3 flex items-center gap-2 text-[0.8rem] text-muted">
              <Sparkles className="h-4 w-4 text-lime-soft" /> {t("opp.readiness")}
              <InfoTip text={t("tip.opp.readiness")} />
            </div>
            <div className="grid place-items-center py-2">
              <ScoreRing value={score} />
            </div>
            <div className="mt-4 space-y-2.5">
              <PreviewLine icon={<FamilyIcon family={family} className="h-4 w-4" />} label={t(familyMeta[family].key as DictKey)} />
              <PreviewLine icon={<Boxes className="h-4 w-4" />} label={`${volume || 0} t · ${value ? money(Number(value), lang) : "—"}`} />
              <PreviewLine icon={<Building2 className="h-4 w-4" />} label={company || "—"} />
              <PreviewLine icon={<MapPin className="h-4 w-4" />} label={location ? `${location}, ${country}` : country} />
            </div>
            <div className="mt-4 rounded-xl border border-line-2 bg-surface-2 p-3.5 text-[0.78rem] leading-relaxed text-dim">
              <span className="flex items-center gap-1.5 font-medium text-lime-soft"><FolderPlus className="h-3.5 w-3.5" /> {t("opp.createResult")}</span>
              <p className="mt-1.5">{score >= 60 ? "Pronto para caracterização — o MOX já pode cruzar com a rede de compradores." : "Complete os campos para acelerar a qualificação e ir a mercado mais rápido."}</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function PreviewLine({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2.5 text-[0.82rem] text-muted">
      <span className="text-lime-soft">{icon}</span>
      <span className="truncate">{label}</span>
    </div>
  );
}

function IconInput({ icon, value, onChange, placeholder, type = "text" }: { icon: React.ReactNode; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim">{icon}</span>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-11" />
    </div>
  );
}

function ScoreRing({ value }: { value: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const off = c * (1 - value / 100);
  return (
    <div className="relative grid h-32 w-32 place-items-center">
      <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
        <circle cx="65" cy="65" r={r} fill="none" stroke="rgb(var(--surface-3))" strokeWidth="12" />
        <circle cx="65" cy="65" r={r} fill="none" stroke="rgb(var(--accent))" strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <div className="absolute text-center">
        <div className={cn("display text-3xl", value >= 60 ? "text-lime-soft" : "text-text")}>{value}</div>
        <div className="text-[0.62rem] uppercase tracking-wider text-dim">/ 100</div>
      </div>
    </div>
  );
}
