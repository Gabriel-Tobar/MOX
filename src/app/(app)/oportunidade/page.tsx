"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  ImagePlus,
  Sparkles,
  PlusCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Wand2,
  ScanSearch,
  FlaskConical,
  Plus,
  Video,
} from "lucide-react";
import { PageHeader } from "@/components/common";
import { Card, SectionTitle, Field, Input, Select, Textarea, Button, buttonCls } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { InfoTip } from "@/components/info-tip";
import { useToast } from "@/components/toast";
import { useNotifications } from "@/lib/notifications";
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

const STEPS = [
  { n: 1, label: "Básico" },
  { n: 2, label: "Caracterização" },
  { n: 3, label: "Documentos" },
  { n: 4, label: "Revisão" },
] as const;

export default function OpportunityPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const { push } = useNotifications();
  const { projects, addOpportunityWithProject, addCharacterization, drafts, saveDraft, deleteDraft } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const searchParams = useSearchParams();
  const resumeDraftId = searchParams.get("rascunho");
  const draftIdRef = useRef<string | null>(null);

  const [step, setStep] = useState(1);

  // Passo 1 — Básico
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
  const [familyTouched, setFamilyTouched] = useState(false);
  const [autoClassified, setAutoClassified] = useState(false);

  // Passo 2 — Caracterização (opcional)
  const [purityPct, setPurityPct] = useState("");
  const [contamination, setContamination] = useState("");
  const [subcomponents, setSubcomponents] = useState("");
  const [markets, setMarkets] = useState("");
  const [comments, setComments] = useState("");
  const [composition, setComposition] = useState<{ label: string; pct: number }[]>([{ label: "", pct: 0 }]);

  // Passo 3 — Documentos
  const [imageUrl, setImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoBusy, setVideoBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<string[]>([]);

  const [created, setCreated] = useState<{ oppId: string; projId: string } | null>(null);

  // Retomando um rascunho? Preenche o formulário uma vez, ao abrir a página.
  useEffect(() => {
    if (!resumeDraftId) return;
    const draft = drafts.find((d) => d.id === resumeDraftId);
    if (!draft) return;
    draftIdRef.current = draft.id;
    setTitle(draft.title);
    setFamily(draft.family);
    setFamilyTouched(true);
    setCompany(draft.company);
    setContact(draft.contact);
    if (draft.contactPhone) setContactPhone(draft.contactPhone);
    if (draft.volumeTon) setVolume(String(draft.volumeTon));
    if (draft.location) setLocation(draft.location);
    if (draft.country) setCountry(draft.country);
    if (draft.estValue) setValue(String(draft.estValue));
    if (draft.description) setDescription(draft.description);
    if (draft.notes) setNotes(draft.notes);
    if (draft.imageUrl) setImageUrl(draft.imageUrl);
    if (draft.projectId) setProjectMode(draft.projectId);
    setStep(Math.min(3, Math.max(1, draft.step)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeDraftId]);

  // Auto-rascunho: assim que há um título, o que foi preenchido fica salvo em Projetos —
  // se a pessoa sair no meio do cadastro, não perde o que já fez.
  useEffect(() => {
    if (!title.trim() || created) return;
    const timer = setTimeout(() => {
      const saved = saveDraft({
        id: draftIdRef.current ?? undefined,
        ownerId: user?.id ?? "me",
        title: title.trim(),
        family,
        company: company.trim(),
        contact: contact.trim(),
        contactPhone: contactPhone.trim() || undefined,
        volumeTon: Number(volume) || undefined,
        location: location.trim() || undefined,
        country: country || undefined,
        estValue: Number(value) || undefined,
        description: description.trim() || undefined,
        notes: notes.trim() || undefined,
        imageUrl: imageUrl || undefined,
        projectId: projectMode === "new" ? undefined : projectMode,
        step,
      });
      draftIdRef.current = saved.id;
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, family, company, contact, contactPhone, volume, location, country, value, description, notes, imageUrl, projectMode, step, created]);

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

  const VIDEO_MAX_MB = 25;
  const VIDEO_MAX_SECONDS = 60;

  function onPickVideo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("video/")) return toast("Envie um arquivo de vídeo.", "error");
    if (file.size > VIDEO_MAX_MB * 1024 * 1024) {
      return toast(`O vídeo precisa ter no máximo ${VIDEO_MAX_MB}MB.`, "error");
    }

    setVideoBusy(true);
    const probeUrl = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      URL.revokeObjectURL(probeUrl);
      if (probe.duration > VIDEO_MAX_SECONDS) {
        setVideoBusy(false);
        return toast(`O vídeo precisa ter no máximo ${VIDEO_MAX_SECONDS}s (1 min).`, "error");
      }
      const reader = new FileReader();
      reader.onload = () => {
        setVideoUrl(String(reader.result));
        setVideoBusy(false);
      };
      reader.onerror = () => {
        setVideoBusy(false);
        toast("Não foi possível ler o vídeo.", "error");
      };
      reader.readAsDataURL(file);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(probeUrl);
      setVideoBusy(false);
      toast("Não foi possível ler este vídeo.", "error");
    };
    probe.src = probeUrl;
  }

  function updateCompRow(i: number, patch: Partial<{ label: string; pct: number }>) {
    setComposition((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function addCompRow() {
    setComposition((rows) => [...rows, { label: "", pct: 0 }]);
  }
  function removeCompRow(i: number) {
    setComposition((rows) => rows.filter((_, idx) => idx !== i));
  }

  function goNext() {
    if (step === 1) {
      if (!title.trim()) return toast(t("opp.field.title"), "error");
      if (!company.trim()) return toast(t("opp.field.company"), "error");
    }
    setStep((s) => Math.min(4, s + 1));
  }
  function goBack() {
    setStep((s) => Math.max(1, s - 1));
  }

  function submit() {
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
      imageUrl: imageUrl || undefined,
      videoUrl: videoUrl || undefined,
      ownerId: user?.id ?? "me",
      ownerName: user?.name ?? "Você",
      qualityScore: score,
      linkProjectId: projectMode === "new" ? undefined : projectMode,
    });

    const hasCharacterization =
      purityPct.trim() || contamination.trim() || subcomponents.trim() || comments.trim() || composition.some((r) => r.label.trim());
    if (hasCharacterization) {
      addCharacterization({
        projectId: project.id,
        material: title.trim(),
        family,
        subcomponents: subcomponents.trim(),
        purityPct: Number(purityPct) || 0,
        contamination: contamination.trim(),
        weightTon: Number(volume) || 0,
        estValue: Number(value) || 0,
        markets: markets.split(",").map((m) => m.trim()).filter(Boolean),
        comments: comments.trim(),
        composition: composition.filter((r) => r.label.trim()),
      });
    }

    // Terminou de verdade: o rascunho que vinha guardando o progresso não faz mais sentido.
    if (draftIdRef.current) { deleteDraft(draftIdRef.current); draftIdRef.current = null; }
    setCreated({ oppId: opportunity.id, projId: project.id });
    // Acende "Aprovações" na barra lateral do ADM — o ativo nasce na fila dele.
    push(`Novo ativo aguardando aprovação: ${opportunity.title}`, "admin", opportunity.id, "/aprovacoes");
    // E avisa quem cadastrou: o ativo está em revisão, o acompanhamento é em Projetos.
    push(`${opportunity.title} está em revisão pelo ADM`, "system", `${opportunity.id}-review`, "/projetos");
    toast("Ativo enviado para aprovação do ADM", "success");
    // limpa tudo
    setCompany(""); setContact(""); setContactPhone(""); setTitle(""); setVolume(""); setLocation("");
    setDeadline(""); setValue(""); setDescription(""); setNotes(""); setFiles([]); setImageUrl(""); setVideoUrl("");
    setProjectMode("new"); setFamilyTouched(false); setAutoClassified(false);
    setPurityPct(""); setContamination(""); setSubcomponents(""); setMarkets(""); setComments("");
    setComposition([{ label: "", pct: 0 }]);
    setStep(1);
  }

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -top-8 left-1/2 -z-10 h-[420px] w-[min(1000px,120vw)] -translate-x-1/2 rounded-full bg-lime/[0.05] blur-3xl" aria-hidden />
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
                  {/* Deixa claro que ainda não está no ar — evita a pessoa procurar o ativo no Mercado. */}
                  <p className="mt-1 text-[0.78rem] text-amber-300">
                    Enviado para aprovação do ADM. Ele entra no Mercado assim que for aprovado.
                  </p>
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

      <Stepper step={step} />

      {step < 4 ? (
        <div className="mx-auto max-w-2xl space-y-3.5">
          {step === 1 && (
            <>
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
              </Card>
            </>
          )}

          {step === 2 && (
            <Card spotlight={false}>
              <div className="mb-1 flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime-soft"><FlaskConical className="h-[18px] w-[18px]" /></span>
                <SectionTitle title="Caracterização" hint="Opcional — se preencher, vira um registro de caracterização vinculado ao projeto." />
              </div>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("char.purity")}><Input type="number" min={0} max={100} value={purityPct} onChange={(e) => setPurityPct(e.target.value)} /></Field>
                <Field label={t("char.contamination")}><Input value={contamination} onChange={(e) => setContamination(e.target.value)} /></Field>
              </div>
              <div className="mt-4">
                <Field label={t("char.subcomponents")}><Input value={subcomponents} onChange={(e) => setSubcomponents(e.target.value)} /></Field>
              </div>
              <div className="mt-4">
                <Field label={t("char.markets")} hint={t("char.markets.hint")}><Input value={markets} onChange={(e) => setMarkets(e.target.value)} placeholder="Ex: Refino de cobre, Aço secundário" /></Field>
              </div>
              <div className="mt-4">
                <Field label={t("char.comments")}><Textarea value={comments} onChange={(e) => setComments(e.target.value)} /></Field>
              </div>
              <div className="mt-4">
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
            </Card>
          )}

          {step === 3 && (
            <>
              <Card spotlight={false}>
                <SectionTitle title="Foto de capa" hint="Aparece nos cards do Mercado e no topo da página da oportunidade." />
                <input ref={photoRef} type="file" accept="image/*" onChange={onPickImage} className="hidden" />
                {imageUrl ? (
                  <div className="relative overflow-hidden rounded-xl border border-line-2">
                    <img src={imageUrl} alt="" className="h-40 w-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2">
                      <button type="button" onClick={() => photoRef.current?.click()} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-text hover:bg-surface">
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
                    onClick={() => photoRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-2 bg-surface-2 py-8 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft"
                  >
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-[0.78rem]">{t("banner.field.image.pick")}</span>
                  </button>
                )}
              </Card>

              <Card spotlight={false}>
                <SectionTitle title="Vídeo do ativo" hint={`Opcional — até ${VIDEO_MAX_MB}MB e ${VIDEO_MAX_SECONDS}s. Toca sozinho quando alguém abre o ativo.`} />
                <input ref={videoRef} type="file" accept="video/*" onChange={onPickVideo} className="hidden" />
                {videoUrl ? (
                  <div className="relative overflow-hidden rounded-xl border border-line-2">
                    <video src={videoUrl} className="h-40 w-full object-cover" muted playsInline controls />
                    <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2">
                      <button type="button" onClick={() => videoRef.current?.click()} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-text hover:bg-surface">
                        {t("banner.field.image.change")}
                      </button>
                      <button type="button" onClick={() => setVideoUrl("")} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-rose-300 hover:bg-surface">
                        {t("common.delete")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => videoRef.current?.click()}
                    disabled={videoBusy}
                    className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-2 bg-surface-2 py-8 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft disabled:opacity-60"
                  >
                    <Video className="h-5 w-5" />
                    <span className="text-[0.78rem]">{videoBusy ? "Verificando vídeo…" : "Escolher vídeo"}</span>
                  </button>
                )}
              </Card>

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
                <div className="mt-4">
                  <Field label={t("opp.field.notes")}>
                    <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Composição, laudos existentes, restrições de transporte…" />
                  </Field>
                </div>
              </Card>
            </>
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={goBack}
              disabled={step === 1}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-2 bg-surface-2 px-4 py-2.5 text-[0.84rem] font-medium text-muted transition-colors hover:text-text disabled:pointer-events-none disabled:opacity-0"
            >
              <ChevronLeft className="h-4 w-4" /> Voltar
            </button>
            <button
              type="button"
              onClick={goNext}
              className={cn(buttonCls("lime", "md"))}
            >
              Avançar <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-5">
          {/* Revisão */}
          <div className="space-y-3.5 lg:col-span-3">
            <Card spotlight={false}>
              <SectionTitle title="Resumo" />
              <div className="space-y-1.5 text-[0.84rem]">
                <ReviewRow label={t("opp.field.company")} value={company || "—"} />
                <ReviewRow label={t("opp.field.contact")} value={contact || "—"} />
                <ReviewRow label={t("opp.field.title")} value={title || "—"} />
                <ReviewRow label={t("opp.field.assetType")} value={t(familyMeta[family].key as DictKey)} />
                <ReviewRow label={t("opp.field.volume")} value={volume ? `${volume} t` : "—"} />
                <ReviewRow label={t("opp.field.location")} value={location ? `${location}, ${country}` : country} />
                <ReviewRow label={t("opp.field.value")} value={value ? money(Number(value), lang) : "—"} />
              </div>
            </Card>
            {(purityPct || contamination || subcomponents || comments.trim() || composition.some((r) => r.label.trim())) && (
              <Card spotlight={false}>
                <SectionTitle title="Caracterização" />
                <div className="space-y-1.5 text-[0.84rem]">
                  {purityPct && <ReviewRow label={t("char.purity")} value={`${purityPct}%`} />}
                  {contamination && <ReviewRow label={t("char.contamination")} value={contamination} />}
                  {subcomponents && <ReviewRow label={t("char.subcomponents")} value={subcomponents} />}
                </div>
              </Card>
            )}
            <Card spotlight={false}>
              <SectionTitle title={t("opp.section.media")} />
              {imageUrl && <img src={imageUrl} alt="" className="mb-3 h-28 w-full rounded-xl object-cover" />}
              {videoUrl && <video src={videoUrl} muted playsInline className="mb-3 h-28 w-full rounded-xl object-cover" />}
              {files.length === 0 ? (
                <p className="text-[0.8rem] text-dim">{t("common.empty")}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {files.map((f, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 rounded-lg border border-line-2 bg-surface-3 px-2.5 py-1.5 text-[0.74rem] text-muted">
                      <FileText className="h-3.5 w-3.5 text-lime-soft" /> {f}
                    </span>
                  ))}
                </div>
              )}
            </Card>
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-2 bg-surface-2 px-4 py-2.5 text-[0.84rem] font-medium text-muted transition-colors hover:text-text"
            >
              <ChevronLeft className="h-4 w-4" /> Voltar
            </button>
          </div>

          {/* Prontidão + publicar */}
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
              <Button onClick={submit} size="lg" className="mt-4 w-full">
                <PlusCircle className="h-4 w-4" /> {t("opp.create")}
              </Button>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <div className="mx-auto mb-5 flex max-w-2xl items-center">
      {STEPS.map((s, i) => (
        <div key={s.n} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                "grid h-8 w-8 shrink-0 place-items-center rounded-full border text-[0.8rem] font-semibold transition-colors",
                step === s.n
                  ? "border-lime bg-lime text-lime-ink"
                  : step > s.n
                    ? "border-lime/40 bg-lime/10 text-lime-soft"
                    : "border-line-2 bg-surface-2 text-dim",
              )}
            >
              {step > s.n ? <Check className="h-4 w-4" /> : s.n}
            </span>
            <span className={cn("whitespace-nowrap text-[0.68rem]", step === s.n ? "font-medium text-text" : "text-dim")}>{s.label}</span>
          </div>
          {i < STEPS.length - 1 && <span className={cn("mx-2 h-px flex-1 self-start mt-4", step > s.n ? "bg-lime/40" : "bg-line-2")} />}
        </div>
      ))}
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-1.5">
      <span className="shrink-0 text-dim">{label}</span>
      <span className="truncate text-right text-text">{value}</span>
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
