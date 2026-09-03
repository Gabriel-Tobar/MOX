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
  Cog,
  Recycle,
  Mountain,
  Factory,
  Ruler,
  Weight,
  Truck,
  ScrollText,
  Tag,
} from "lucide-react";
import { PageHeader } from "@/components/common";
import { ProfileRequiredScreen } from "@/components/shell/profile-required";
import { canTradeAssets } from "@/lib/profile-gate";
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
import {
  bulkFormLabel,
  bulkFormList,
  familyList,
  familyMeta,
  industrySegments,
  oreAvailabilityLabel,
  oreAvailabilityList,
  oreConditionLabel,
  oreConditionList,
  oreDocumentTypes,
  oreInfrastructureLabel,
  oreInfrastructureList,
  oreOfferProfileLabel,
  oreOfferProfileList,
  oreOriginLabel,
  oreOriginList,
  oreTechnicalInfoOptions,
  oreTypes,
  priceAvailabilityLabel,
  priceAvailabilityList,
  priceUnits,
  productKindList,
  productKindMeta,
  quantityUnitLabel,
  quantityUnitList,
} from "@/lib/meta";
import { money, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type {
  AssetDetails,
  BulkForm,
  CompositionEntry,
  MaterialFamily,
  OreAvailability,
  OreCondition,
  OreInfrastructure,
  OreOfferProfile,
  OreOrigin,
  PriceAvailability,
  ProductKind,
  QuantityUnit,
  WasteGrade,
} from "@/lib/types";

/** Câmbio aproximado só para a estimativa de preço em tela — não é cotação ao vivo. */
const USD_BRL = 5.1;

const STEPS = [
  { n: 1, label: "Tipo" },
  { n: 2, label: "Básico" },
  { n: 3, label: "Detalhes" },
  { n: 4, label: "Documentos" },
  { n: 5, label: "Revisão" },
] as const;

const LAST_STEP = STEPS.length;

/** Ícone de cada tipo de produto — casa com `productKindMeta[kind].icon`. */
const kindIcons = { Cog, Recycle, Mountain } as const;

/** Linha vazia de caracterização (elemento / teor / unidade). */
function emptyEntry(unit = "%"): CompositionEntry {
  return { label: "", value: "", unit };
}

/** Faixa granulométrica vazia — o mesmo resíduo sai da planta em várias delas. */
function emptyGrade(): WasteGrade {
  return { id: Math.random().toString(36).slice(2), granulometry: "", concentration: "", weight: "" };
}

export default function OpportunityPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const { push } = useNotifications();
  const { projects, companies, addOpportunityWithProject, addCharacterization, drafts, saveDraft, deleteDraft } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const searchParams = useSearchParams();
  const resumeDraftId = searchParams.get("rascunho");
  const draftIdRef = useRef<string | null>(null);

  const [step, setStep] = useState(1);

  // Passo 1 — Tipo de produto: é ele que decide quais campos aparecem no passo 3.
  const [kind, setKind] = useState<ProductKind>("ativo");

  // Passo 2 — Básico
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

  // Passo 3 — Caracterização geral (opcional, vale pra qualquer tipo)
  const [purityPct, setPurityPct] = useState("");
  const [contamination, setContamination] = useState("");
  const [subcomponents, setSubcomponents] = useState("");
  const [markets, setMarkets] = useState("");
  const [comments, setComments] = useState("");
  const [composition, setComposition] = useState<{ label: string; pct: number }[]>([{ label: "", pct: 0 }]);
  /** Alguém editou a caracterização à mão? A partir daí o preenchimento automático sai de cena. */
  const [charTouched, setCharTouched] = useState(false);
  /** Família cuja referência está preenchida agora — serve pro aviso na tela. */
  const [prefilledFamily, setPrefilledFamily] = useState<MaterialFamily | null>(null);

  // Passo 3 — RESÍDUO
  const [wMaterialName, setWMaterialName] = useState("");
  const [wProcess, setWProcess] = useState("");
  const [wSegment, setWSegment] = useState("");
  const [wGenerator, setWGenerator] = useState("");
  const [wComposition, setWComposition] = useState<CompositionEntry[]>([emptyEntry()]);
  const [wGranulometry, setWGranulometry] = useState("");
  const [wGrades, setWGrades] = useState<WasteGrade[]>([emptyGrade()]);
  const [wSpotQty, setWSpotQty] = useState("");
  const [wMonthlyQty, setWMonthlyQty] = useState("");
  const [wQtyUnit, setWQtyUnit] = useState<QuantityUnit>("t");
  const [wCity, setWCity] = useState("");
  const [wState, setWState] = useState("");
  const [wTargetPrice, setWTargetPrice] = useState("");
  const [wBulkForm, setWBulkForm] = useState<BulkForm>("granel");

  // Passo 3 — ATIVO (equipamento)
  const [eName, setEName] = useState("");
  const [eNameplateUrl, setENameplateUrl] = useState("");
  const [eSpecs, setESpecs] = useState("");
  const [eLocation, setELocation] = useState("");
  const [eDimensions, setEDimensions] = useState("");
  const [eWeight, setEWeight] = useState("");
  const [eProcess, setEProcess] = useState("");
  const [eCompany, setECompany] = useState("");

  // Passo 3 — MINÉRIO
  const [oType, setOType] = useState(oreTypes[0]);
  const [oTypeOther, setOTypeOther] = useState("");
  const [oCondition, setOCondition] = useState<OreCondition>("beneficiado");
  const [oOrigin, setOOrigin] = useState<OreOrigin>("mina-operacao");
  const [oQuantity, setOQuantity] = useState("");
  const [oQtyUnit, setOQtyUnit] = useState<QuantityUnit>("t");
  const [oAvailability, setOAvailability] = useState<OreAvailability>("imediata");
  const [oOfferProfile, setOOfferProfile] = useState<OreOfferProfile>("lote-unico");
  const [oLocation, setOLocation] = useState("");
  const [oInfra, setOInfra] = useState<OreInfrastructure[]>([]);
  const [oHasAnalysis, setOHasAnalysis] = useState(false);
  const [oAnalysis, setOAnalysis] = useState<CompositionEntry[]>([emptyEntry()]);
  const [oTechInfo, setOTechInfo] = useState<string[]>([]);
  const [oDocs, setODocs] = useState<{ id: string; type: string; name: string }[]>([]);
  const [oPriceAvail, setOPriceAvail] = useState<PriceAvailability>("sob-consulta");
  const [oPrice, setOPrice] = useState("");
  const [oPriceUnit, setOPriceUnit] = useState(priceUnits[0]);

  // Passo 4 — Documentos
  const [imageUrl, setImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoBusy, setVideoBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<string[]>([]);

  const [created, setCreated] = useState<{ oppId: string; projId: string } | null>(null);

  /** Recoloca no formulário os campos específicos guardados num rascunho. */
  function restoreDetails(k: ProductKind, details?: AssetDetails) {
    if (!details) return;
    if (k === "residuo" && details.waste) {
      const w = details.waste;
      setWMaterialName(w.materialName ?? "");
      setWProcess(w.process ?? "");
      setWSegment(w.segment ?? "");
      setWGenerator(w.generatorCompany ?? "");
      setWComposition(w.composition?.length ? w.composition : [emptyEntry()]);
      setWGranulometry(w.granulometry ?? "");
      setWGrades(w.grades?.length ? w.grades : [emptyGrade()]);
      setWSpotQty(w.spotQuantity ?? "");
      setWMonthlyQty(w.monthlyQuantity ?? "");
      setWQtyUnit(w.quantityUnit ?? "t");
      setWCity(w.city ?? "");
      setWState(w.state ?? "");
      setWTargetPrice(w.targetPrice ?? "");
      setWBulkForm(w.bulkForm ?? "granel");
      return;
    }
    if (k === "minerio" && details.ore) {
      const o = details.ore;
      setOType(o.oreType ?? oreTypes[0]);
      setOTypeOther(o.oreTypeOther ?? "");
      setOCondition(o.condition ?? "beneficiado");
      setOOrigin(o.origin ?? "mina-operacao");
      setOQuantity(o.quantity ?? "");
      setOQtyUnit(o.quantityUnit ?? "t");
      setOAvailability(o.availability ?? "imediata");
      setOOfferProfile(o.offerProfile ?? "lote-unico");
      setOLocation(o.location ?? "");
      setOInfra(o.infrastructure ?? []);
      setOHasAnalysis(Boolean(o.hasChemicalAnalysis));
      setOAnalysis(o.analysis?.length ? o.analysis : [emptyEntry()]);
      setOTechInfo(o.technicalInfo ?? []);
      setODocs(o.documents ?? []);
      setOPriceAvail(o.priceAvailability ?? "sob-consulta");
      setOPrice(o.price ?? "");
      setOPriceUnit(o.priceUnit ?? priceUnits[0]);
      return;
    }
    if (details.equipment) {
      const e = details.equipment;
      setEName(e.equipmentName ?? "");
      setENameplateUrl(e.nameplateUrl ?? "");
      setESpecs(e.technicalSpecs ?? "");
      setELocation(e.currentLocation ?? "");
      setEDimensions(e.dimensions ?? "");
      setEWeight(e.weight ?? "");
      setEProcess(e.usedInProcess ?? "");
      setECompany(e.usedByCompany ?? "");
    }
  }

  // Retomando um rascunho? Preenche o formulário uma vez, ao abrir a página.
  useEffect(() => {
    if (!resumeDraftId) return;
    const draft = drafts.find((d) => d.id === resumeDraftId);
    if (!draft) return;
    draftIdRef.current = draft.id;
    setTitle(draft.title);
    if (draft.kind) setKind(draft.kind);
    restoreDetails(draft.kind ?? "ativo", draft.details);
    setFamily(draft.family);
    setFamilyTouched(true);
    // Rascunho retomado é escolha de quem cadastrou: a referência da família não entra
    // por cima do que já estava preenchido.
    setCharTouched(true);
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
    setStep(Math.min(LAST_STEP - 1, Math.max(1, draft.step)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeDraftId]);

  /**
   * Pré-preenche quem está anunciando: empresa, responsável, telefone e país saem do
   * perfil (e da ficha da empresa, quando a conta tem uma). São dados que a pessoa já
   * cadastrou uma vez — repetir a cada anúncio era digitação à toa.
   *
   * Só preenche campo vazio: retomar um rascunho ou corrigir algo à mão sempre vence.
   */
  useEffect(() => {
    if (!user || resumeDraftId) return;
    const linked = user.companyId ? companies.find((c) => c.id === user.companyId) : undefined;
    const companyName = linked?.name ?? user.company ?? "";
    if (companyName) setCompany((v) => v || companyName);
    setContact((v) => v || user.name);
    if (user.phone) setContactPhone((v) => v || user.phone!);
    const originCountry = linked?.country ?? user.country;
    if (originCountry) setCountry((v) => (v === "Brasil" ? originCountry : v));
    if (linked?.city) setLocation((v) => v || linked.city!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.companyId, companies, resumeDraftId]);

  // Auto-rascunho: assim que há um título, o que foi preenchido fica salvo em Projetos —
  // se a pessoa sair no meio do cadastro, não perde o que já fez.
  useEffect(() => {
    if (!title.trim() || created) return;
    const timer = setTimeout(() => {
      const saved = saveDraft({
        id: draftIdRef.current ?? undefined,
        ownerId: user?.id ?? "me",
        title: title.trim(),
        kind,
        details: buildDetails(),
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
  }, [title, kind, family, company, contact, contactPhone, volume, location, country, value, description, notes, imageUrl, projectMode, step, created]);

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

  /**
   * Caracterização já vem preenchida com a referência da família escolhida — teor
   * recuperável, composição típica e mercados de destino que a MOX mapeou.
   *
   * É ponto de partida, não veredito: são os números médios do material, e a pessoa
   * ajusta pro lote dela. Por isso só entra em campo que ninguém tocou (`charTouched`),
   * e trocar de família reaproveita o preenchimento enquanto seguir intocado.
   */
  useEffect(() => {
    if (charTouched) return;
    const ref = insights.find((i) => i.family === family);
    if (!ref) return;
    setPurityPct(String(ref.recoverablePct));
    setComposition(ref.composition.map((c) => ({ label: c.label, pct: c.pct })));
    setPrefilledFamily(family);
  }, [family, charTouched]);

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
    setCharTouched(true);
    setComposition((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function addCompRow() {
    setCharTouched(true);
    setComposition((rows) => [...rows, { label: "", pct: 0 }]);
  }
  function removeCompRow(i: number) {
    setCharTouched(true);
    setComposition((rows) => rows.filter((_, idx) => idx !== i));
  }

  /** Zera a caracterização deste anúncio e desliga o preenchimento automático. */
  function clearCharacterization() {
    setCharTouched(true);
    setPrefilledFamily(null);
    setPurityPct("");
    setContamination("");
    setSubcomponents("");
    setMarkets("");
    setComments("");
    setComposition([{ label: "", pct: 0 }]);
  }

  /** Monta o bloco de detalhes do tipo escolhido — só o que a pessoa realmente preencheu. */
  function buildDetails(): AssetDetails | undefined {
    if (kind === "residuo") {
      const rows = wComposition.filter((r) => r.label.trim());
      const grades = wGrades.filter((g) => g.granulometry.trim() || g.concentration.trim() || g.weight.trim());
      return {
        waste: {
          materialName: wMaterialName.trim() || undefined,
          process: wProcess.trim() || undefined,
          segment: wSegment || undefined,
          generatorCompany: wGenerator.trim() || undefined,
          composition: rows.length ? rows : undefined,
          granulometry: wGranulometry.trim() || undefined,
          grades: grades.length ? grades : undefined,
          spotQuantity: wSpotQty.trim() || undefined,
          monthlyQuantity: wMonthlyQty.trim() || undefined,
          quantityUnit: wQtyUnit,
          city: wCity.trim() || undefined,
          state: wState.trim() || undefined,
          targetPrice: wTargetPrice.trim() || undefined,
          bulkForm: wBulkForm,
        },
      };
    }
    if (kind === "minerio") {
      const rows = oHasAnalysis ? oAnalysis.filter((r) => r.label.trim()) : [];
      return {
        ore: {
          oreType: oType,
          oreTypeOther: oType === "Outros" ? oTypeOther.trim() || undefined : undefined,
          condition: oCondition,
          origin: oOrigin,
          quantity: oQuantity.trim() || undefined,
          quantityUnit: oQtyUnit,
          availability: oAvailability,
          offerProfile: oOfferProfile,
          location: oLocation.trim() || undefined,
          infrastructure: oInfra.length ? oInfra : undefined,
          hasChemicalAnalysis: oHasAnalysis,
          analysis: rows.length ? rows : undefined,
          technicalInfo: oTechInfo.length ? oTechInfo : undefined,
          documents: oDocs.length ? oDocs : undefined,
          priceAvailability: oPriceAvail,
          price: oPriceAvail === "sim" ? oPrice.trim() || undefined : undefined,
          priceUnit: oPriceAvail === "sim" ? oPriceUnit : undefined,
        },
      };
    }
    return {
      equipment: {
        equipmentName: eName.trim() || undefined,
        nameplateUrl: eNameplateUrl || undefined,
        technicalSpecs: eSpecs.trim() || undefined,
        currentLocation: eLocation.trim() || undefined,
        dimensions: eDimensions.trim() || undefined,
        weight: eWeight.trim() || undefined,
        usedInProcess: eProcess.trim() || undefined,
        usedByCompany: eCompany.trim() || undefined,
      },
    };
  }

  /** Liga/desliga um item de lista de múltipla escolha (infraestrutura, informações técnicas). */
  function toggleIn<T>(list: T[], setList: (v: T[]) => void, item: T) {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  }

  function goNext() {
    if (step === 2) {
      if (!title.trim()) return toast(t("opp.field.title"), "error");
      if (!company.trim()) return toast(t("opp.field.company"), "error");
    }
    if (step === 3 && kind === "minerio" && oType === "Outros" && !oTypeOther.trim()) {
      return toast("Descreva qual é o minério.", "error");
    }
    setStep((s) => Math.min(LAST_STEP, s + 1));
  }
  function goBack() {
    setStep((s) => Math.max(1, s - 1));
  }

  function submit() {
    if (!title.trim()) return toast(t("opp.field.title"), "error");
    if (!company.trim()) return toast(t("opp.field.company"), "error");

    const { opportunity, project } = addOpportunityWithProject({
      title: title.trim(),
      kind,
      details: buildDetails(),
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
    // Solta o preenchimento automático: o próximo anúncio começa do zero e reaproveita
    // a referência da família que for escolhida lá.
    setCharTouched(false); setPrefilledFamily(null);
    setKind("ativo");
    setWMaterialName(""); setWProcess(""); setWSegment(""); setWGenerator("");
    setWComposition([emptyEntry()]); setWGranulometry(""); setWGrades([emptyGrade()]);
    setWSpotQty(""); setWMonthlyQty(""); setWQtyUnit("t"); setWCity(""); setWState("");
    setWTargetPrice(""); setWBulkForm("granel");
    setEName(""); setENameplateUrl(""); setESpecs(""); setELocation("");
    setEDimensions(""); setEWeight(""); setEProcess(""); setECompany("");
    setOType(oreTypes[0]); setOTypeOther(""); setOCondition("beneficiado"); setOOrigin("mina-operacao");
    setOQuantity(""); setOQtyUnit("t"); setOAvailability("imediata"); setOOfferProfile("lote-unico");
    setOLocation(""); setOInfra([]); setOHasAnalysis(false); setOAnalysis([emptyEntry()]);
    setOTechInfo([]); setODocs([]); setOPriceAvail("sob-consulta"); setOPrice(""); setOPriceUnit(priceUnits[0]);
    setStep(1);
  }

  if (!canTradeAssets(user)) {
    return <ProfileRequiredScreen action="anunciar" />;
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

      {step < LAST_STEP ? (
        <div className="mx-auto max-w-2xl space-y-3.5">
          {step === 1 && (
            <Card spotlight={false}>
              <SectionTitle
                title="O que você vai cadastrar?"
                hint="A escolha define quais informações o formulário vai pedir a seguir."
              />
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {productKindList.map((k) => {
                  const meta = productKindMeta[k];
                  const Icon = kindIcons[meta.icon as keyof typeof kindIcons];
                  const active = kind === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKind(k)}
                      className={cn(
                        "flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left transition-colors",
                        active
                          ? "border-lime/50 bg-lime/[0.07]"
                          : "border-line-2 bg-surface-2 hover:border-line-2 hover:bg-surface-3",
                      )}
                    >
                      <span
                        className="grid h-10 w-10 place-items-center rounded-xl"
                        style={{ backgroundColor: `${meta.accent}1F`, color: meta.accent }}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="flex items-center gap-1.5 text-[0.92rem] font-medium text-text">
                        {meta.label}
                        {active && <Check className="h-3.5 w-3.5 text-lime-soft" />}
                      </span>
                      <span className="text-[0.76rem] leading-snug text-dim">{meta.description}</span>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          {step === 2 && (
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
                        <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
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

          {step === 3 && (
            <>
            {kind === "residuo" && (
              <WasteFields
                materialName={wMaterialName} setMaterialName={setWMaterialName}
                process={wProcess} setProcess={setWProcess}
                segment={wSegment} setSegment={setWSegment}
                generator={wGenerator} setGenerator={setWGenerator}
                composition={wComposition} setComposition={setWComposition}
                granulometry={wGranulometry} setGranulometry={setWGranulometry}
                grades={wGrades} setGrades={setWGrades}
                spotQty={wSpotQty} setSpotQty={setWSpotQty}
                monthlyQty={wMonthlyQty} setMonthlyQty={setWMonthlyQty}
                qtyUnit={wQtyUnit} setQtyUnit={setWQtyUnit}
                city={wCity} setCity={setWCity}
                state={wState} setState={setWState}
                targetPrice={wTargetPrice} setTargetPrice={setWTargetPrice}
                bulkForm={wBulkForm} setBulkForm={setWBulkForm}
              />
            )}

            {kind === "ativo" && (
              <EquipmentFields
                name={eName} setName={setEName}
                nameplateUrl={eNameplateUrl} setNameplateUrl={setENameplateUrl}
                specs={eSpecs} setSpecs={setESpecs}
                location={eLocation} setLocation={setELocation}
                dimensions={eDimensions} setDimensions={setEDimensions}
                weight={eWeight} setWeight={setEWeight}
                process={eProcess} setProcess={setEProcess}
                company={eCompany} setCompany={setECompany}
                onError={(m) => toast(m, "error")}
              />
            )}

            {kind === "minerio" && (
              <OreFields
                type={oType} setType={setOType}
                typeOther={oTypeOther} setTypeOther={setOTypeOther}
                condition={oCondition} setCondition={setOCondition}
                origin={oOrigin} setOrigin={setOOrigin}
                quantity={oQuantity} setQuantity={setOQuantity}
                qtyUnit={oQtyUnit} setQtyUnit={setOQtyUnit}
                availability={oAvailability} setAvailability={setOAvailability}
                offerProfile={oOfferProfile} setOfferProfile={setOOfferProfile}
                location={oLocation} setLocation={setOLocation}
                infra={oInfra} toggleInfra={(i) => toggleIn(oInfra, setOInfra, i)}
                hasAnalysis={oHasAnalysis} setHasAnalysis={setOHasAnalysis}
                analysis={oAnalysis} setAnalysis={setOAnalysis}
                techInfo={oTechInfo} toggleTechInfo={(i) => toggleIn(oTechInfo, setOTechInfo, i)}
                docs={oDocs} setDocs={setODocs}
                priceAvail={oPriceAvail} setPriceAvail={setOPriceAvail}
                price={oPrice} setPrice={setOPrice}
                priceUnit={oPriceUnit} setPriceUnit={setOPriceUnit}
              />
            )}

            <Card spotlight={false}>
              <div className="mb-1 flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime-soft"><FlaskConical className="h-[18px] w-[18px]" /></span>
                <SectionTitle title="Caracterização" hint="Vira um registro de caracterização vinculado ao projeto." />
              </div>

              {/* Preenchimento automático: diz de onde vieram os números e deixa limpar. */}
              {prefilledFamily && !charTouched && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-lime/25 bg-lime/[0.06] px-3.5 py-2.5">
                  <Sparkles className="h-4 w-4 shrink-0 text-lime-soft" />
                  <p className="flex-1 text-[0.78rem] leading-snug text-muted">
                    Preenchido com a referência MOX para{" "}
                    <span className="text-text">{t(familyMeta[prefilledFamily].key as DictKey)}</span>. Ajuste
                    para o seu lote.
                  </p>
                  <button
                    type="button"
                    onClick={clearCharacterization}
                    className="shrink-0 text-[0.76rem] text-dim underline-offset-2 transition-colors hover:text-rose-300 hover:underline"
                  >
                    Limpar
                  </button>
                </div>
              )}

              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("char.purity")}><Input type="number" min={0} max={100} value={purityPct} onChange={(e) => { setCharTouched(true); setPurityPct(e.target.value); }} /></Field>
                <Field label={t("char.contamination")}><Input value={contamination} onChange={(e) => { setCharTouched(true); setContamination(e.target.value); }} /></Field>
              </div>
              <div className="mt-4">
                <Field label={t("char.subcomponents")}><Input value={subcomponents} onChange={(e) => { setCharTouched(true); setSubcomponents(e.target.value); }} /></Field>
              </div>
              <div className="mt-4">
                <Field label={t("char.markets")} hint={t("char.markets.hint")}><Input value={markets} onChange={(e) => { setCharTouched(true); setMarkets(e.target.value); }} placeholder="Ex: Refino de cobre, Aço secundário" /></Field>
              </div>
              <div className="mt-4">
                <Field label={t("char.comments")}><Textarea value={comments} onChange={(e) => { setCharTouched(true); setComments(e.target.value); }} /></Field>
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
            </>
          )}

          {step === 4 && (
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
                <SectionTitle title="Vídeo do ativo" hint={`Opcional: até ${VIDEO_MAX_MB}MB e ${VIDEO_MAX_SECONDS}s. Toca sozinho quando alguém abre o ativo.`} />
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
              {step === LAST_STEP - 1 ? "Revisar" : "Avançar"} <ChevronRight className="h-4 w-4" />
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
                <ReviewRow label="Tipo de produto" value={productKindMeta[kind].label} />
                <ReviewRow label={t("opp.field.company")} value={company || t("common.noInfo")} />
                <ReviewRow label={t("opp.field.contact")} value={contact || t("common.noInfo")} />
                <ReviewRow label={t("opp.field.title")} value={title || t("common.noInfo")} />
                <ReviewRow label={t("opp.field.assetType")} value={t(familyMeta[family].key as DictKey)} />
                <ReviewRow label={t("opp.field.volume")} value={volume ? `${volume} t` : t("common.noInfo")} />
                <ReviewRow label={t("opp.field.location")} value={location ? `${location}, ${country}` : country} />
                <ReviewRow label={t("opp.field.value")} value={value ? money(Number(value), lang) : t("common.noInfo")} />
              </div>
            </Card>
            <KindReview kind={kind} details={buildDetails()} />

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
                <PreviewLine icon={<Tag className="h-4 w-4" />} label={productKindMeta[kind].label} />
                <PreviewLine icon={<FamilyIcon family={family} className="h-4 w-4" />} label={t(familyMeta[family].key as DictKey)} />
                <PreviewLine icon={<Boxes className="h-4 w-4" />} label={`${volume || 0} t · ${value ? money(Number(value), lang) : t("common.noInfo")}`} />
                <PreviewLine icon={<Building2 className="h-4 w-4" />} label={company || t("common.noInfo")} />
                <PreviewLine icon={<MapPin className="h-4 w-4" />} label={location ? `${location}, ${country}` : country} />
              </div>
              <div className="mt-4 rounded-xl border border-line-2 bg-surface-2 p-3.5 text-[0.78rem] leading-relaxed text-dim">
                <span className="flex items-center gap-1.5 font-medium text-lime-soft"><FolderPlus className="h-3.5 w-3.5" /> {t("opp.createResult")}</span>
                <p className="mt-1.5">{score >= 60 ? "Pronto para caracterização. O MOX já pode cruzar com a rede de compradores." : "Complete os campos para acelerar a qualificação e ir a mercado mais rápido."}</p>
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

/* ============================================================
   Campos por tipo de produto
   ============================================================ */

/**
 * RESÍDUO — o que a indústria precisa saber pra avaliar um material de processo:
 * de onde ele sai, do que é feito e em que volume aparece.
 */
function WasteFields(p: {
  materialName: string; setMaterialName: (v: string) => void;
  process: string; setProcess: (v: string) => void;
  segment: string; setSegment: (v: string) => void;
  generator: string; setGenerator: (v: string) => void;
  composition: CompositionEntry[]; setComposition: (v: CompositionEntry[]) => void;
  granulometry: string; setGranulometry: (v: string) => void;
  grades: WasteGrade[]; setGrades: (v: WasteGrade[]) => void;
  spotQty: string; setSpotQty: (v: string) => void;
  monthlyQty: string; setMonthlyQty: (v: string) => void;
  qtyUnit: QuantityUnit; setQtyUnit: (v: QuantityUnit) => void;
  city: string; setCity: (v: string) => void;
  state: string; setState: (v: string) => void;
  targetPrice: string; setTargetPrice: (v: string) => void;
  bulkForm: BulkForm; setBulkForm: (v: BulkForm) => void;
}) {
  return (
    <>
      <Card spotlight={false}>
        <KindHeader icon={<Recycle className="h-[18px] w-[18px]" />} title="Identificação do resíduo" hint="Como o material é chamado e de onde ele vem." />
        <div className="mt-3 space-y-4">
          <Field label="Nomenclatura do material">
            <Input value={p.materialName} onChange={(e) => p.setMaterialName(e.target.value)} placeholder="Ex: Pó de aciaria elétrica (PAE)" />
          </Field>
          <Field label="Qual processo industrial o gera?">
            <Textarea value={p.process} onChange={(e) => p.setProcess(e.target.value)} placeholder="Ex: Filtragem de gases do forno elétrico a arco" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Segmento industrial">
              <Select value={p.segment} onChange={(e) => p.setSegment(e.target.value)}>
                <option value="">Selecione…</option>
                {industrySegments.map((seg) => <option key={seg} value={seg}>{seg}</option>)}
              </Select>
            </Field>
            <Field label="Nome da empresa geradora">
              <Input value={p.generator} onChange={(e) => p.setGenerator(e.target.value)} placeholder="Ex: Siderúrgica Vale do Aço" />
            </Field>
          </div>
        </div>
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<FlaskConical className="h-[18px] w-[18px]" />} title="Caracterização" hint="Elementos presentes, teores e granulometria do material." />
        <div className="mt-3">
          <EntryTable
            rows={p.composition}
            onChange={p.setComposition}
            labelPlaceholder="Ex: Zn"
            addLabel="Adicionar elemento"
          />
        </div>
        <div className="mt-4">
          <Field label="Granulometria do material" hint="Faixa geral. Variações por faixa entram na tabela abaixo.">
            <Input value={p.granulometry} onChange={(e) => p.setGranulometry(e.target.value)} placeholder="Ex: 0 a 5 mm, passante em 200 mesh" />
          </Field>
        </div>
      </Card>

      <Card spotlight={false}>
        <KindHeader
          icon={<Boxes className="h-[18px] w-[18px]" />}
          title="Variações do mesmo resíduo"
          hint="O mesmo material pode sair em granulometrias diferentes, com peso e concentração próprios de cada faixa."
        />
        <div className="mt-3 space-y-2">
          {p.grades.map((g, i) => (
            <div key={g.id} className="grid grid-cols-1 gap-2 rounded-xl border border-line-2 bg-surface-2 p-2.5 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Input value={g.granulometry} onChange={(e) => p.setGrades(p.grades.map((r, j) => (j === i ? { ...r, granulometry: e.target.value } : r)))} placeholder="Granulometria (ex: 0-5 mm)" />
              <Input value={g.concentration} onChange={(e) => p.setGrades(p.grades.map((r, j) => (j === i ? { ...r, concentration: e.target.value } : r)))} placeholder="Concentração (ex: 22% Zn)" />
              <Input value={g.weight} onChange={(e) => p.setGrades(p.grades.map((r, j) => (j === i ? { ...r, weight: e.target.value } : r)))} placeholder="Peso (ex: 120 t)" />
              <button
                type="button"
                onClick={() => p.setGrades(p.grades.length > 1 ? p.grades.filter((_, j) => j !== i) : [emptyGrade()])}
                className="grid h-9 w-9 shrink-0 place-items-center justify-self-end rounded-lg text-dim hover:text-rose-300"
                aria-label="Remover variação"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => p.setGrades([...p.grades, emptyGrade()])} className="mt-2 inline-flex items-center gap-1.5 text-[0.78rem] text-muted hover:text-lime-soft">
          <Plus className="h-3.5 w-3.5" /> Adicionar variação
        </button>
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<Factory className="h-[18px] w-[18px]" />} title="Volume, local e comercial" hint="Quanto existe hoje, quanto é gerado por mês e o que se espera receber." />
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Quantidade spot" hint="O que está disponível agora.">
            <Input value={p.spotQty} onChange={(e) => p.setSpotQty(e.target.value)} placeholder="Ex: 500" />
          </Field>
          <Field label="Geração mensal" hint="Quanto o processo gera por mês.">
            <Input value={p.monthlyQty} onChange={(e) => p.setMonthlyQty(e.target.value)} placeholder="Ex: 80" />
          </Field>
          <Field label="Unidade das quantidades">
            <Select value={p.qtyUnit} onChange={(e) => p.setQtyUnit(e.target.value as QuantityUnit)}>
              {quantityUnitList.map((u) => <option key={u} value={u}>{quantityUnitLabel[u]}</option>)}
            </Select>
          </Field>
          <Field label="Forma de entrega">
            <Select value={p.bulkForm} onChange={(e) => p.setBulkForm(e.target.value as BulkForm)}>
              {bulkFormList.map((b) => <option key={b} value={b}>{bulkFormLabel[b]}</option>)}
            </Select>
          </Field>
          <Field label="Cidade">
            <Input value={p.city} onChange={(e) => p.setCity(e.target.value)} placeholder="Ex: Ipatinga" />
          </Field>
          <Field label="Estado">
            <Input value={p.state} onChange={(e) => p.setState(e.target.value)} placeholder="Ex: MG" />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Valor pretendido">
            <Input value={p.targetPrice} onChange={(e) => p.setTargetPrice(e.target.value)} placeholder="Ex: R$ 450/t" />
          </Field>
        </div>
      </Card>
    </>
  );
}

/**
 * ATIVO — equipamento. A plaqueta de identificação é o campo mais valioso: hoje ela é só
 * uma foto anexada, e é dela que a IA vai extrair marca, modelo e potência mais pra frente.
 */
function EquipmentFields(p: {
  name: string; setName: (v: string) => void;
  nameplateUrl: string; setNameplateUrl: (v: string) => void;
  specs: string; setSpecs: (v: string) => void;
  location: string; setLocation: (v: string) => void;
  dimensions: string; setDimensions: (v: string) => void;
  weight: string; setWeight: (v: string) => void;
  process: string; setProcess: (v: string) => void;
  company: string; setCompany: (v: string) => void;
  onError: (message: string) => void;
}) {
  const plateRef = useRef<HTMLInputElement>(null);

  function onPickPlate(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return p.onError("Envie uma imagem da plaqueta.");
    if (file.size > 5 * 1024 * 1024) return p.onError("A foto precisa ter no máximo 5MB.");
    const reader = new FileReader();
    reader.onload = () => p.setNameplateUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  return (
    <>
      <Card spotlight={false}>
        <KindHeader icon={<Cog className="h-[18px] w-[18px]" />} title="Identificação do equipamento" hint="O nome e a plaqueta são o que identificam a máquina." />
        <div className="mt-3">
          <Field label="Nome do equipamento">
            <Input value={p.name} onChange={(e) => p.setName(e.target.value)} placeholder="Ex: Transformador a óleo 1.500 kVA" />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Foto da plaqueta de identificação" hint="Precisa estar legível. Em breve a IA lê a plaqueta e preenche as características pra você aprovar.">
            <input ref={plateRef} type="file" accept="image/*" onChange={onPickPlate} className="hidden" />
            {p.nameplateUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-line-2">
                <img src={p.nameplateUrl} alt="Plaqueta de identificação" className="h-44 w-full object-contain bg-surface-3" />
                <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2">
                  <button type="button" onClick={() => plateRef.current?.click()} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-text hover:bg-surface">Trocar</button>
                  <button type="button" onClick={() => p.setNameplateUrl("")} className="rounded-lg bg-surface/90 px-2.5 py-1 text-[0.72rem] font-medium text-rose-300 hover:bg-surface">Remover</button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => plateRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-2 bg-surface-2 py-8 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft"
              >
                <ScanSearch className="h-5 w-5" />
                <span className="text-[0.78rem]">Enviar foto da plaqueta</span>
              </button>
            )}
          </Field>
        </div>
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<ScrollText className="h-[18px] w-[18px]" />} title="Características técnicas" hint="Escreva o que souber: potência, tensão, ano, estado de conservação." />
        <div className="mt-3">
          <Field label="Características técnicas">
            <Textarea
              value={p.specs}
              onChange={(e) => p.setSpecs(e.target.value)}
              placeholder="Ex: 1.500 kVA, 13,8 kV / 380 V, fabricação 2015, isolação a óleo mineral, em operação até 2024…"
            />
          </Field>
        </div>
        <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5 text-[0.74rem] leading-relaxed text-dim">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-soft" />
          Em breve: a IA lê a foto da plaqueta, busca os dados do equipamento e traz tudo preenchido aqui pra você conferir e aprovar.
        </p>
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<Ruler className="h-[18px] w-[18px]" />} title="Local, porte e histórico" hint="Onde está, quanto ocupa e onde era usado." />
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Onde o equipamento está">
            <IconInput icon={<MapPin className="h-[18px] w-[18px]" />} value={p.location} onChange={p.setLocation} placeholder="Ex: Pátio da unidade de Betim, MG" />
          </Field>
          <Field label="Dimensões" hint="Comprimento x largura x altura.">
            <IconInput icon={<Ruler className="h-[18px] w-[18px]" />} value={p.dimensions} onChange={p.setDimensions} placeholder="Ex: 2,4 x 1,6 x 2,1 m" />
          </Field>
          <Field label="Peso">
            <IconInput icon={<Weight className="h-[18px] w-[18px]" />} value={p.weight} onChange={p.setWeight} placeholder="Ex: 4.200 kg" />
          </Field>
          <Field label="Empresa onde era utilizado">
            <IconInput icon={<Building2 className="h-[18px] w-[18px]" />} value={p.company} onChange={p.setCompany} placeholder="Ex: Fiat Automóveis" />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Processo em que era utilizado">
            <Textarea value={p.process} onChange={(e) => p.setProcess(e.target.value)} placeholder="Ex: Alimentação da linha de pintura, operando 16h/dia" />
          </Field>
        </div>
      </Card>
    </>
  );
}

/**
 * MINÉRIO — oferta mineral. Além do tipo e da condição do material, o que decide a conversa
 * é a análise química (teor por elemento), a logística disponível e a expectativa de preço.
 */
function OreFields(p: {
  type: string; setType: (v: string) => void;
  typeOther: string; setTypeOther: (v: string) => void;
  condition: OreCondition; setCondition: (v: OreCondition) => void;
  origin: OreOrigin; setOrigin: (v: OreOrigin) => void;
  quantity: string; setQuantity: (v: string) => void;
  qtyUnit: QuantityUnit; setQtyUnit: (v: QuantityUnit) => void;
  availability: OreAvailability; setAvailability: (v: OreAvailability) => void;
  offerProfile: OreOfferProfile; setOfferProfile: (v: OreOfferProfile) => void;
  location: string; setLocation: (v: string) => void;
  infra: OreInfrastructure[]; toggleInfra: (v: OreInfrastructure) => void;
  hasAnalysis: boolean; setHasAnalysis: (v: boolean) => void;
  analysis: CompositionEntry[]; setAnalysis: (v: CompositionEntry[]) => void;
  techInfo: string[]; toggleTechInfo: (v: string) => void;
  docs: { id: string; type: string; name: string }[]; setDocs: (v: { id: string; type: string; name: string }[]) => void;
  priceAvail: PriceAvailability; setPriceAvail: (v: PriceAvailability) => void;
  price: string; setPrice: (v: string) => void;
  priceUnit: string; setPriceUnit: (v: string) => void;
}) {
  const docRef = useRef<HTMLInputElement>(null);
  const [docType, setDocType] = useState(oreDocumentTypes[0]);

  function onPickDocs(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    p.setDocs([
      ...p.docs,
      ...picked.map((f) => ({ id: Math.random().toString(36).slice(2), type: docType, name: f.name })),
    ]);
  }

  return (
    <>
      <Card spotlight={false}>
        <KindHeader icon={<Mountain className="h-[18px] w-[18px]" />} title="Material" hint="Qual é o minério e em que condição ele está." />
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tipo de minério">
            <Select value={p.type} onChange={(e) => p.setType(e.target.value)}>
              {oreTypes.map((o) => <option key={o} value={o}>{o}</option>)}
            </Select>
          </Field>
          {p.type === "Outros" && (
            <Field label="Qual minério?">
              <Input value={p.typeOther} onChange={(e) => p.setTypeOther(e.target.value)} placeholder="Ex: Vanádio" />
            </Field>
          )}
          <Field label="Condição">
            <Select value={p.condition} onChange={(e) => p.setCondition(e.target.value as OreCondition)}>
              {oreConditionList.map((c) => <option key={c} value={c}>{oreConditionLabel[c]}</option>)}
            </Select>
          </Field>
          <Field label="Origem">
            <Select value={p.origin} onChange={(e) => p.setOrigin(e.target.value as OreOrigin)}>
              {oreOriginList.map((o) => <option key={o} value={o}>{oreOriginLabel[o]}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<Truck className="h-[18px] w-[18px]" />} title="Disponibilidade e logística" hint="Quanto existe, quando sai e como escoa." />
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Quantidade disponível">
            <Input value={p.quantity} onChange={(e) => p.setQuantity(e.target.value)} placeholder="Ex: 12.000" />
          </Field>
          <Field label="Unidade">
            <Select value={p.qtyUnit} onChange={(e) => p.setQtyUnit(e.target.value as QuantityUnit)}>
              {quantityUnitList.map((u) => <option key={u} value={u}>{quantityUnitLabel[u]}</option>)}
            </Select>
          </Field>
          <Field label="Disponibilidade">
            <Select value={p.availability} onChange={(e) => p.setAvailability(e.target.value as OreAvailability)}>
              {oreAvailabilityList.map((a) => <option key={a} value={a}>{oreAvailabilityLabel[a]}</option>)}
            </Select>
          </Field>
          <Field label="Perfil de oferta">
            <Select value={p.offerProfile} onChange={(e) => p.setOfferProfile(e.target.value as OreOfferProfile)}>
              {oreOfferProfileList.map((o) => <option key={o} value={o}>{oreOfferProfileLabel[o]}</option>)}
            </Select>
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Localização">
            <IconInput icon={<MapPin className="h-[18px] w-[18px]" />} value={p.location} onChange={p.setLocation} placeholder="Ex: Araxá, MG" />
          </Field>
        </div>
        <div className="mt-4">
          <span className="mb-2 block text-[0.78rem] font-medium text-muted">Infraestrutura disponível</span>
          <div className="flex flex-wrap gap-2">
            {oreInfrastructureList.map((i) => (
              <CheckChip key={i} label={oreInfrastructureLabel[i]} active={p.infra.includes(i)} onClick={() => p.toggleInfra(i)} />
            ))}
          </div>
        </div>
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<FlaskConical className="h-[18px] w-[18px]" />} title="Composição conhecida" hint="Teor por elemento. É o que o comprador olha primeiro." />
        <div className="mt-3">
          <span className="mb-2 block text-[0.78rem] font-medium text-muted">Você possui análise química?</span>
          <div className="flex gap-2">
            <CheckChip label="Sim" active={p.hasAnalysis} onClick={() => p.setHasAnalysis(true)} />
            <CheckChip label="Não" active={!p.hasAnalysis} onClick={() => p.setHasAnalysis(false)} />
          </div>
        </div>
        {p.hasAnalysis && (
          <div className="mt-4">
            <EntryTable
              rows={p.analysis}
              onChange={p.setAnalysis}
              labelPlaceholder="Ex: Nd"
              addLabel="Adicionar elemento"
            />
          </div>
        )}
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<ScrollText className="h-[18px] w-[18px]" />} title="Informações técnicas" hint="Marque tudo o que você já tem em mãos e anexe os documentos." />
        <div className="mt-3 flex flex-wrap gap-2">
          {oreTechnicalInfoOptions.map((o) => (
            <CheckChip key={o} label={o} active={p.techInfo.includes(o)} onClick={() => p.toggleTechInfo(o)} />
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Select value={docType} onChange={(e) => setDocType(e.target.value)} className="sm:max-w-[240px]">
            {oreDocumentTypes.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
          <button type="button" onClick={() => docRef.current?.click()} className={cn(buttonCls("ghost", "md"), "justify-center")}>
            <UploadCloud className="h-4 w-4" /> Adicionar documento
          </button>
          <input ref={docRef} type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,image/*" className="hidden" onChange={onPickDocs} />
        </div>

        {p.docs.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {p.docs.map((d) => (
              <div key={d.id} className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2">
                <FileText className="h-4 w-4 shrink-0 text-lime-soft" />
                <span className="min-w-0 flex-1 truncate text-[0.8rem] text-text">{d.name}</span>
                <span className="shrink-0 rounded-lg bg-surface-3 px-2 py-0.5 text-[0.7rem] text-muted">{d.type}</span>
                <button type="button" onClick={() => p.setDocs(p.docs.filter((x) => x.id !== d.id))} className="text-dim hover:text-rose-300" aria-label="Remover documento">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card spotlight={false}>
        <KindHeader icon={<Tag className="h-[18px] w-[18px]" />} title="Expectativa comercial" hint="Se já existe um preço, ele acelera a conversa." />
        <div className="mt-3">
          <span className="mb-2 block text-[0.78rem] font-medium text-muted">Preço disponível?</span>
          <div className="flex flex-wrap gap-2">
            {priceAvailabilityList.map((v) => (
              <CheckChip key={v} label={priceAvailabilityLabel[v]} active={p.priceAvail === v} onClick={() => p.setPriceAvail(v)} />
            ))}
          </div>
        </div>
        {p.priceAvail === "sim" && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Preço">
              <Input value={p.price} onChange={(e) => p.setPrice(e.target.value)} placeholder="Ex: 1.850" />
            </Field>
            <Field label="Unidade">
              <Select value={p.priceUnit} onChange={(e) => p.setPriceUnit(e.target.value)}>
                {priceUnits.map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
            </Field>
          </div>
        )}
      </Card>
    </>
  );
}

/* ---------- peças compartilhadas entre os três tipos ---------- */

function KindHeader({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="mb-1 flex items-center gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime-soft">{icon}</span>
      <SectionTitle title={title} hint={hint} />
    </div>
  );
}

/** Chip de marcar/desmarcar — usado nas listas de múltipla escolha e nos sim/não. */
function CheckChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill border px-3 py-1.5 text-[0.78rem] transition-colors",
        active
          ? "border-lime/45 bg-lime/10 text-lime-soft"
          : "border-line-2 bg-surface-2 text-muted hover:text-text",
      )}
    >
      {active && <Check className="h-3.5 w-3.5" />}
      {label}
    </button>
  );
}

/**
 * Tabela elemento / teor / unidade — a mesma estrutura serve pra caracterização de resíduo
 * e pra análise química de minério, então vive num componente só.
 */
function EntryTable({
  rows,
  onChange,
  labelPlaceholder,
  addLabel,
}: {
  rows: CompositionEntry[];
  onChange: (rows: CompositionEntry[]) => void;
  labelPlaceholder: string;
  addLabel: string;
}) {
  const units = ["%", "ppm", "g/t", "mg/kg"];
  return (
    <div>
      <div className="hidden gap-2 px-1 pb-1.5 text-[0.7rem] uppercase tracking-wide text-dim sm:grid sm:grid-cols-[1fr_1fr_120px_36px]">
        <span>Elemento / componente</span>
        <span>Teor</span>
        <span>Unidade</span>
        <span />
      </div>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_120px_36px]">
            <Input value={r.label} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder={labelPlaceholder} />
            <Input value={r.value} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder="Ex: 1,2" />
            <Select value={r.unit} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))}>
              {units.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
            <button
              type="button"
              onClick={() => onChange(rows.length > 1 ? rows.filter((_, j) => j !== i) : [emptyEntry()])}
              className="grid h-9 w-9 shrink-0 place-items-center justify-self-end rounded-lg text-dim hover:text-rose-300"
              aria-label="Remover linha"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...rows, emptyEntry(rows[rows.length - 1]?.unit ?? "%")])} className="mt-2 inline-flex items-center gap-1.5 text-[0.78rem] text-muted hover:text-lime-soft">
        <Plus className="h-3.5 w-3.5" /> {addLabel}
      </button>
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

/**
 * Recapitulação dos campos específicos do tipo escolhido, na tela de Revisão.
 * Só mostra o que foi realmente preenchido — quem pulou o passo não vê um card vazio.
 */
function KindReview({ kind, details }: { kind: ProductKind; details?: AssetDetails }) {
  const rows: { label: string; value: string }[] = [];

  if (kind === "residuo" && details?.waste) {
    const w = details.waste;
    const qty = w.quantityUnit ? quantityUnitLabel[w.quantityUnit].replace(/ .*/, "") : "";
    if (w.materialName) rows.push({ label: "Nomenclatura", value: w.materialName });
    if (w.process) rows.push({ label: "Processo gerador", value: w.process });
    if (w.segment) rows.push({ label: "Segmento", value: w.segment });
    if (w.generatorCompany) rows.push({ label: "Empresa geradora", value: w.generatorCompany });
    if (w.granulometry) rows.push({ label: "Granulometria", value: w.granulometry });
    if (w.composition?.length) {
      rows.push({ label: "Caracterização", value: w.composition.map((c) => `${c.label} ${c.value}${c.unit}`).join(" · ") });
    }
    if (w.grades?.length) rows.push({ label: "Variações", value: `${w.grades.length} faixa(s) de granulometria` });
    if (w.spotQuantity) rows.push({ label: "Quantidade spot", value: `${w.spotQuantity} ${qty}` });
    if (w.monthlyQuantity) rows.push({ label: "Geração mensal", value: `${w.monthlyQuantity} ${qty}` });
    if (w.city || w.state) rows.push({ label: "Cidade / Estado", value: [w.city, w.state].filter(Boolean).join(" / ") });
    if (w.bulkForm) rows.push({ label: "Forma de entrega", value: bulkFormLabel[w.bulkForm] });
    if (w.targetPrice) rows.push({ label: "Valor pretendido", value: w.targetPrice });
  }

  if (kind === "ativo" && details?.equipment) {
    const e = details.equipment;
    if (e.equipmentName) rows.push({ label: "Equipamento", value: e.equipmentName });
    if (e.nameplateUrl) rows.push({ label: "Plaqueta", value: "Foto anexada" });
    if (e.technicalSpecs) rows.push({ label: "Características", value: e.technicalSpecs });
    if (e.currentLocation) rows.push({ label: "Local do equipamento", value: e.currentLocation });
    if (e.dimensions) rows.push({ label: "Dimensões", value: e.dimensions });
    if (e.weight) rows.push({ label: "Peso", value: e.weight });
    if (e.usedInProcess) rows.push({ label: "Processo de uso", value: e.usedInProcess });
    if (e.usedByCompany) rows.push({ label: "Empresa de uso", value: e.usedByCompany });
  }

  if (kind === "minerio" && details?.ore) {
    const o = details.ore;
    const qty = o.quantityUnit ? quantityUnitLabel[o.quantityUnit].replace(/ .*/, "") : "";
    rows.push({ label: "Tipo de minério", value: o.oreType === "Outros" ? o.oreTypeOther || "Outros" : o.oreType ?? "Sem informação" });
    if (o.condition) rows.push({ label: "Condição", value: oreConditionLabel[o.condition] });
    if (o.origin) rows.push({ label: "Origem", value: oreOriginLabel[o.origin] });
    if (o.quantity) rows.push({ label: "Quantidade", value: `${o.quantity} ${qty}` });
    if (o.availability) rows.push({ label: "Disponibilidade", value: oreAvailabilityLabel[o.availability] });
    if (o.offerProfile) rows.push({ label: "Perfil de oferta", value: oreOfferProfileLabel[o.offerProfile] });
    if (o.location) rows.push({ label: "Localização", value: o.location });
    if (o.infrastructure?.length) {
      rows.push({ label: "Infraestrutura", value: o.infrastructure.map((i) => oreInfrastructureLabel[i]).join(", ") });
    }
    rows.push({ label: "Análise química", value: o.hasChemicalAnalysis ? "Sim" : "Não" });
    if (o.analysis?.length) {
      rows.push({ label: "Teores", value: o.analysis.map((c) => `${c.label} ${c.value}${c.unit}`).join(" · ") });
    }
    if (o.technicalInfo?.length) rows.push({ label: "Informações técnicas", value: o.technicalInfo.join(", ") });
    if (o.documents?.length) rows.push({ label: "Documentos", value: `${o.documents.length} anexo(s)` });
    if (o.priceAvailability) {
      rows.push({
        label: "Preço",
        value: o.priceAvailability === "sim" ? `${o.price ?? ""} ${o.priceUnit ?? ""}`.trim() : priceAvailabilityLabel[o.priceAvailability],
      });
    }
  }

  if (!rows.length) return null;

  return (
    <Card spotlight={false}>
      <SectionTitle title={`Detalhes: ${productKindMeta[kind].label}`} />
      <div className="space-y-1.5 text-[0.84rem]">
        {rows.map((r) => (
          <ReviewRow key={r.label} label={r.label} value={r.value} />
        ))}
      </div>
    </Card>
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
