"use client";

import { useEffect, useRef, useState } from "react";
import {
  Eye,
  Globe,
  Lock,
  Save,
  BadgeCheck,
  ShoppingBag,
  Tag,
  ShieldCheck,
  Building2,
  MapPin,
  Phone,
  Camera,
  Trash2,
  Star,
  Handshake,
  GitBranch,
} from "lucide-react";
import { PageHeader, Timestamps } from "@/components/common";
import { Card, SectionTitle, Field, Input, Textarea, Select, Button, Avatar, Badge } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { cn, ratingTone, ratingToneCls } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { ProfileVisibility, Role } from "@/lib/types";

const visMeta: {
  key: ProfileVisibility;
  icon: typeof Globe;
  label: DictKey;
  desc: DictKey;
}[] = [
  { key: "public", icon: Globe, label: "profile.vis.public", desc: "profile.vis.desc.public" },
  { key: "private", icon: Lock, label: "profile.vis.private", desc: "profile.vis.desc.private" },
];

const roleIcon: Record<Role, React.ReactNode> = {
  buyer: <ShoppingBag className="h-3 w-3" />,
  seller: <Tag className="h-3 w-3" />,
  admin: <ShieldCheck className="h-3 w-3" />,
};

export default function ProfilePage() {
  const { user, updateProfile, rateProfile } = useAuth();
  const { t } = useI18n();
  const toast = useToast();
  const { deals, opportunities, sellerApplications, addSellerApplication } = useData();
  const sellerRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [company, setCompany] = useState("");
  const [country, setCountry] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [visibility, setVisibility] = useState<ProfileVisibility>("public");
  const [hoverStar, setHoverStar] = useState(0);

  // Verificação de vendedor — 5 perguntas essenciais
  const [companyName, setCompanyName] = useState("");
  const [segment, setSegment] = useState("");
  const [volume, setVolume] = useState("");
  const [experience, setExperience] = useState("");
  const [motivation, setMotivation] = useState("");

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPosition(user.position ?? "");
    setCompany(user.company ?? "");
    setCountry(user.country ?? "Brasil");
    setPhone(user.phone ?? "");
    setBio(user.bio ?? "");
    setVisibility(user.visibility);
  }, [user]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("verify=seller")) {
      setTimeout(() => sellerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
    }
  }, []);

  if (!user) return null;

  const dealsAsBuyer = deals.filter((d) => d.owner === user.name).length;
  const oppsAsSeller = opportunities.filter((o) => o.ownerName === user.name).length;
  const ratingAvg = user.ratingAvg ?? 0;
  const ratingCount = user.ratingCount ?? 0;

  function save(e: React.FormEvent) {
    e.preventDefault();
    updateProfile({ name, position, company, country, phone, bio, visibility });
    toast(t("profile.saved"), "success");
  }

  const myApp = [...sellerApplications]
    .filter((a) => a.userEmail === user.email)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  const appPending = myApp?.status === "pendente";

  function doApply(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!companyName.trim() || !segment.trim() || !volume.trim() || !experience.trim() || !motivation.trim()) {
      return toast(t("login.err.generic"), "error");
    }
    addSellerApplication({
      userEmail: user.email,
      userName: user.name,
      companyName: companyName.trim(),
      segment: segment.trim(),
      volume: volume.trim(),
      experience: experience.trim(),
      motivation: motivation.trim(),
    });
    toast(t("seller.apply.sent"), "success");
  }

  function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast(t("login.err.generic"), "error");
    if (file.size > 4 * 1024 * 1024) return toast(t("login.err.generic"), "error");
    const reader = new FileReader();
    reader.onload = () => {
      updateProfile({ avatarUrl: String(reader.result) });
      toast(t("profile.saved"), "success");
    };
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    updateProfile({ avatarUrl: undefined });
    toast(t("profile.photo.remove"), "info");
  }

  return (
    <div>
      <PageHeader title={t("profile.title")} subtitle={t("brand.tagline")} />

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {/* Preview do perfil público */}
        <div className="lg:col-span-1">
          <Card className="lg:sticky lg:top-20">
            <div className="flex items-center gap-2 text-[0.78rem] text-muted">
              <Eye className="h-4 w-4 text-lime-soft" /> {t("profile.public")}
            </div>
            <div className="mt-4 flex flex-col items-center text-center">
              <div className="group relative">
                <Avatar name={name || user.name} url={user.avatarUrl} size={84} className="text-2xl" />
                <button
                  type="button"
                  onClick={() => photoRef.current?.click()}
                  className="absolute inset-0 grid place-items-center rounded-full bg-black/0 text-transparent transition-colors group-hover:bg-black/50 group-hover:text-white"
                  title={t("profile.photo.change")}
                  aria-label={t("profile.photo.change")}
                >
                  <Camera className="h-5 w-5" />
                </button>
                <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={onPickPhoto} />
              </div>
              <div className="mt-2 flex items-center gap-3 text-[0.74rem]">
                <button type="button" onClick={() => photoRef.current?.click()} className="text-lime-soft transition-colors hover:text-lime">
                  {t("profile.photo.change")}
                </button>
                {user.avatarUrl && (
                  <button type="button" onClick={removePhoto} className="inline-flex items-center gap-1 text-dim transition-colors hover:text-rose-300">
                    <Trash2 className="h-3 w-3" /> {t("profile.photo.remove")}
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-[0.68rem] text-dim">{t("profile.photo.hint")}</p>
              <h3 className="display mt-3 text-xl text-text">{name || user.name}</h3>
              <p className="text-[0.82rem] text-dim">{position || "—"}{company ? ` · ${company}` : ""}</p>

              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {user.enabledRoles.map((r) => (
                  <Badge key={r} className="bg-surface-3 text-muted ring-line-2">
                    {roleIcon[r]} {t(`role.${r}` as DictKey)}
                  </Badge>
                ))}
                {user.sellerVerified && (
                  <Badge className="text-lime-soft bg-lime/10 ring-lime/30"><BadgeCheck className="h-3 w-3" /> Verificado</Badge>
                )}
              </div>

              {/* Nota do perfil */}
              <div className={cn("mt-4 w-full rounded-xl border p-3", ratingCount > 0 ? ratingToneCls[ratingTone(ratingAvg)].ring : "border-line-2", ratingCount > 0 ? ratingToneCls[ratingTone(ratingAvg)].bg : "bg-surface-2")}>
                <div className="flex items-center justify-center gap-1" onMouseLeave={() => setHoverStar(0)}>
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = n <= (hoverStar || Math.round(ratingAvg));
                    const tone = ratingCount > 0 ? ratingToneCls[ratingTone(ratingAvg)] : null;
                    return (
                      <button
                        key={n}
                        type="button"
                        onMouseEnter={() => setHoverStar(n)}
                        onClick={() => { rateProfile(n); toast(t("profile.rated"), "success"); }}
                        className="p-0.5"
                        aria-label={`${n} estrelas`}
                      >
                        <Star className={cn("h-4 w-4 transition-colors", active ? cn(tone?.star ?? "fill-amber-300", tone?.text ?? "text-amber-300") : "text-dim")} />
                      </button>
                    );
                  })}
                </div>
                <p className={cn("mt-1 text-[0.72rem]", ratingCount > 0 ? ratingToneCls[ratingTone(ratingAvg)].text : "text-dim")}>
                  {ratingCount > 0 ? `${ratingAvg.toFixed(1)} · ${ratingCount} ${t("profile.ratings")}` : t("profile.noRatings")}
                </p>
              </div>

              {/* Negócios como comprador/vendedor */}
              <div className="mt-2.5 grid w-full grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
                  <Handshake className="mx-auto h-4 w-4 text-lime-soft" />
                  <p className="mt-1 text-[1.1rem] font-medium text-text">{dealsAsBuyer}</p>
                  <p className="text-[0.66rem] text-dim">{t("profile.asBuyer")}</p>
                </div>
                <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
                  <GitBranch className="mx-auto h-4 w-4 text-lime-soft" />
                  <p className="mt-1 text-[1.1rem] font-medium text-text">{oppsAsSeller}</p>
                  <p className="text-[0.66rem] text-dim">{t("profile.asSeller")}</p>
                </div>
              </div>

              {bio && <p className="mt-3 max-w-[34ch] text-[0.82rem] leading-relaxed text-muted">{bio}</p>}

              <div className="mt-4 w-full space-y-1.5 border-t border-line pt-4 text-left text-[0.8rem] text-muted">
                {country && <InfoLine icon={<MapPin className="h-3.5 w-3.5" />} value={country} />}
                {phone && <InfoLine icon={<Phone className="h-3.5 w-3.5" />} value={phone} />}
                {company && <InfoLine icon={<Building2 className="h-3.5 w-3.5" />} value={company} />}
              </div>

              <div className="mt-4 w-full rounded-xl border border-line-2 bg-surface-2 px-3 py-2 text-[0.72rem] text-dim">
                {t("profile.visibility")}: <span className="text-muted">{t(`profile.vis.${visibility}` as DictKey)}</span>
              </div>
            </div>
            <div className="mt-4">
              <Timestamps createdAt={user.createdAt} updatedAt={user.updatedAt} compact />
            </div>
          </Card>
        </div>

        {/* Formulário de edição */}
        <div className="space-y-3.5 lg:col-span-2">
          <Card spotlight={false}>
            <SectionTitle title={t("profile.edit")} />
            <form onSubmit={save} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("login.name")}><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
                <Field label={t("profile.position")}><Input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="Ex: Diretor de Operações" /></Field>
                <Field label={t("login.company")}><Input value={company} onChange={(e) => setCompany(e.target.value)} /></Field>
                <Field label={t("opp.field.country")}>
                  <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                    {["Brasil", "Chile", "Peru", "Argentina", "México", "Portugal", "Alemanha"].map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Telefone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+55 ..." /></Field>
              <Field label={t("profile.bio")}><Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Conte o que sua operação busca ou oferece…" /></Field>

              {/* Visibilidade */}
              <div>
                <span className="mb-2 block text-[0.78rem] font-medium text-muted">{t("profile.visibility")}</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {visMeta.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setVisibility(v.key)}
                      className={cn(
                        "rounded-xl border p-3 text-left transition-all",
                        visibility === v.key ? "border-lime/50 bg-lime/[0.07]" : "border-line-2 bg-surface-2 hover:border-line-2 hover:bg-surface-3",
                      )}
                    >
                      <v.icon className={cn("h-4 w-4", visibility === v.key ? "text-lime-soft" : "text-dim")} />
                      <p className="mt-1.5 text-[0.84rem] font-medium text-text">{t(v.label)}</p>
                      <p className="text-[0.7rem] leading-snug text-dim">{t(v.desc)}</p>
                    </button>
                  ))}
                </div>
              </div>

              <Button type="submit"><Save className="h-4 w-4" /> {t("common.save")}</Button>
            </form>
          </Card>

          {/* Verificação de vendedor */}
          <div ref={sellerRef}>
            <Card spotlight={false} className={cn(!user.sellerVerified && "border-lime/30")}>
              <div className="flex items-start gap-3">
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", user.sellerVerified ? "bg-lime/15 text-lime-soft" : appPending ? "bg-sky-500/15 text-sky-300" : "bg-amber-500/15 text-amber-300")}>
                  {user.sellerVerified ? <BadgeCheck className="h-5 w-5" /> : <Tag className="h-5 w-5" />}
                </span>
                <div className="flex-1">
                  <h3 className="display text-[1.05rem] text-text">{t("seller.apply.title")}</h3>
                  <p className="mt-0.5 text-[0.82rem] text-muted">
                    {user.sellerVerified ? t("profile.seller.done") : appPending ? t("seller.apply.sent") : t("seller.apply.desc")}
                  </p>

                  {!user.sellerVerified && !appPending && (
                    <form onSubmit={doApply} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label={t("seller.apply.companyName")}><Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} /></Field>
                      <Field label={t("seller.apply.segment")}><Input value={segment} onChange={(e) => setSegment(e.target.value)} placeholder="Ex: Energia solar" /></Field>
                      <Field label={t("seller.apply.volume")}><Input value={volume} onChange={(e) => setVolume(e.target.value)} placeholder="Ex: 50t/mês" /></Field>
                      <Field label={t("seller.apply.experience")}><Input value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Ex: 3 anos" /></Field>
                      <div className="sm:col-span-2">
                        <Field label={t("seller.apply.motivation")}><Textarea value={motivation} onChange={(e) => setMotivation(e.target.value)} /></Field>
                      </div>
                      <div className="sm:col-span-2">
                        <Button type="submit"><ShieldCheck className="h-4 w-4" /> {t("seller.apply.submit")}</Button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoLine({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-dim">{icon}</span>
      <span>{value}</span>
    </div>
  );
}
