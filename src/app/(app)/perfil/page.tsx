"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Eye,
  Globe,
  Lock,
  Save,
  Building2,
  MapPin,
  Phone,
  Camera,
  Trash2,
  Star,
  Handshake,
  GitBranch,
  ShieldCheck,
  Info,
} from "lucide-react";
import { PageHeader, Timestamps } from "@/components/common";
import { Card, SectionTitle, Field, Input, Textarea, Select, Button, Avatar } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { DEFAULT_POSITION } from "@/lib/meta";
import { missingProfileRequirements } from "@/lib/profile-gate";
import { ProfileCompleteBadge } from "@/components/shell/profile-required";
import { ProfileReviews } from "@/components/reviews/profile-reviews";
import { cn, ratingTone, ratingToneCls } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { ProfileVisibility } from "@/lib/types";

const visMeta: {
  key: ProfileVisibility;
  icon: typeof Globe;
  label: DictKey;
  desc: DictKey;
}[] = [
  { key: "public", icon: Globe, label: "profile.vis.public", desc: "profile.vis.desc.public" },
  { key: "private", icon: Lock, label: "profile.vis.private", desc: "profile.vis.desc.private" },
];

export default function ProfilePage() {
  const { user, updateProfile, rateProfile } = useAuth();
  const { t } = useI18n();
  const toast = useToast();
  const { deals, opportunities } = useData();
  const photoRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [country, setCountry] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [visibility, setVisibility] = useState<ProfileVisibility>("public");
  const [hoverStar, setHoverStar] = useState(0);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCompany(user.company ?? "");
    setCountry(user.country ?? "Brasil");
    setPhone(user.phone ?? "");
    setBio(user.bio ?? "");
    setVisibility(user.visibility);
  }, [user]);

  if (!user) return null;

  const missing = missingProfileRequirements(user);
  const dealsAsBuyer = deals.filter((d) => d.owner === user.name).length;
  const oppsAsSeller = opportunities.filter((o) => o.ownerName === user.name).length;
  const ratingAvg = user.ratingAvg ?? 0;
  const ratingCount = user.ratingCount ?? 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await updateProfile({ name, company, country, phone, bio, visibility });
      toast(t("profile.saved"), "success");
    } catch (err) {
      // O perfil grava no banco: se não gravou, dizer "salvo" seria mentira.
      toast(err instanceof Error ? err.message : t("login.err.generic"), "error");
    }
  }

  function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast(t("login.err.generic"), "error");
    if (file.size > 4 * 1024 * 1024) return toast(t("login.err.generic"), "error");
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await updateProfile({ avatarUrl: String(reader.result) });
        toast(t("profile.saved"), "success");
      } catch (err) {
        toast(err instanceof Error ? err.message : t("login.err.generic"), "error");
      }
    };
    reader.readAsDataURL(file);
  }

  async function removePhoto() {
    try {
      await updateProfile({ avatarUrl: undefined });
      toast(t("profile.photo.remove"), "info");
    } catch (err) {
      toast(err instanceof Error ? err.message : t("login.err.generic"), "error");
    }
  }

  return (
    <div>
      {missing.length > 0 ? (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[0.9rem] font-medium text-text">
              Complete os campos abaixo para abrir e anunciar ativos
            </p>
            <p className="mt-1 text-[0.8rem] text-muted">
              Falta: {missing.map((m) => m.label.toLowerCase()).join(", ")}.
            </p>
          </div>
        </div>
      ) : (
        <div className="mb-4">
          <ProfileCompleteBadge />
        </div>
      )}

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
              <p className="text-[0.82rem] text-dim">{user.position || DEFAULT_POSITION}{company ? ` · ${company}` : ""}</p>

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
                <Field label={t("login.name")}><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
                <Field label={t("profile.position")} hint="Definido pela MOX — fale com o suporte para alterar.">
                  <div className="relative">
                    <Input value={user.position || DEFAULT_POSITION} readOnly disabled className="cursor-not-allowed pr-10 opacity-70" />
                    <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
                  </div>
                </Field>
                <Field label={t("login.company")}><Input value={company} onChange={(e) => setCompany(e.target.value)} /></Field>
                <Field label={t("opp.field.country")}>
                  <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                    {["Brasil", "Chile", "Peru", "Argentina", "México", "Portugal", "Alemanha"].map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Telefone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+55 ..." required /></Field>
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

          {/* Funcionário MOX não tem "minha empresa": a empresa dele é a MOX. Quem se
              cadastra na rede é a conta do cliente (ou o ADM cria a ficha em Empresas),
              então o ADM registrar uma empresa aqui só criava uma ficha no lugar errado. */}
          {user.role === "admin" ? <InternalAccountNote /> : <CompanySection />}

          {/* Mural de reputação: o que a rede escreveu sobre esta conta, com direito
              de resposta pública em cada avaliação. */}
          {user && (
            <Card spotlight={false} className="mt-3.5">
              <SectionTitle title="Avaliações que recebi" hint="O que a rede diz sobre você. Todo mundo que abre seu perfil vê isso." />
              <ProfileReviews targetKind="user" targetId={user.id} targetName={user.name} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * O que o funcionário MOX vê no lugar de "Minha empresa": nada pra preencher, e o
 * caminho certo pra quando ele precisar cadastrar a empresa de um cliente.
 */
function InternalAccountNote() {
  return (
    <Card className="mt-3.5" spotlight={false}>
      <SectionTitle title="Conta interna MOX" hint="Este perfil é de um funcionário da MOX." />
      <p className="text-[0.84rem] leading-relaxed text-muted">
        Contas internas não cadastram empresa própria no perfil — sua empresa é a MOX.
      </p>
      <Link
        href="/empresas"
        className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.82rem] text-muted transition-colors hover:border-lime/30 hover:text-lime-soft"
      >
        <Building2 className="h-4 w-4" />
        Cadastrar a empresa de um cliente no Banco das Empresas
      </Link>
    </Card>
  );
}

/**
 * Bloco "Minha empresa" do perfil. Quem usa o MOX como pessoa física marca que não tem
 * empresa e segue a vida; quem tem preenche os dados aqui, e é essa a ficha que o ADM
 * revisa no Banco das Empresas.
 */
function CompanySection() {
  const { user, updateProfile } = useAuth();
  const { companies, addCompany, updateCompany } = useData();
  const toast = useToast();

  const linked = companies.find((c) => c.id === user?.companyId) ?? null;

  const [hasCompany, setHasCompany] = useState(true);
  const [name, setName] = useState("");
  const [country, setCountry] = useState("Brasil");
  const [city, setCity] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setHasCompany(!user.noCompany);
    setName(linked?.name ?? user.company ?? "");
    setCountry(linked?.country ?? user.country ?? "Brasil");
    setCity(linked?.city ?? "");
    setContactName(linked?.contactName ?? user.name);
    setContactEmail(linked?.contactEmail ?? user.email);
  }, [user, linked]);

  if (!user) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    try {
      // Sem empresa: a conta segue como pessoa física e nada é criado no Banco das Empresas.
      if (!hasCompany) {
        await updateProfile({ noCompany: true, companyId: undefined, company: undefined });
        toast("Salvo — sua conta segue como pessoa física.", "success");
        return;
      }
      const clean = name.trim();
      if (!clean) {
        toast("Informe o nome da empresa.", "error");
        return;
      }
      if (linked) {
        updateCompany(linked.id, { name: clean, country, city: city.trim() || undefined, contactName: contactName.trim(), contactEmail: contactEmail.trim() });
        await updateProfile({ noCompany: false, company: clean });
      } else {
        const created = addCompany({ name: clean, type: "ambos", country, contactName: contactName.trim(), contactEmail: contactEmail.trim() });
        updateCompany(created.id, { city: city.trim() || undefined });
        await updateProfile({ noCompany: false, company: clean, companyId: created.id });
      }
      toast("Dados da empresa salvos.", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Não foi possível salvar.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-3.5">
      <SectionTitle title="Minha empresa" hint="Estes são os dados que a MOX usa para verificar sua conta na rede." />

      <form onSubmit={save} className="mt-3 space-y-3.5">
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line-2 bg-surface-2 p-3">
          <input
            type="checkbox"
            checked={!hasCompany}
            onChange={(e) => setHasCompany(!e.target.checked)}
            className="mt-0.5 accent-lime"
          />
          <span>
            <span className="block text-[0.84rem] font-medium text-text">Não tenho empresa</span>
            <span className="block text-[0.74rem] leading-snug text-dim">
              Você usa o MOX como pessoa física. Pode preencher isso depois, quando quiser.
            </span>
          </span>
        </label>

        {hasCompany && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nome da empresa">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: MOX Materiais Ltda" />
              </Field>
              <Field label="Cidade">
                <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex: Belo Horizonte" />
              </Field>
              <Field label="País">
                <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                  {["Brasil", "Chile", "Peru", "Argentina", "México", "Emirados Árabes", "Alemanha", "Portugal"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Responsável">
                <Input value={contactName} onChange={(e) => setContactName(e.target.value)} />
              </Field>
            </div>
            <Field label="E-mail de contato">
              <Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
            </Field>

            {linked && (
              <p className="flex items-start gap-1.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5 text-[0.74rem] leading-relaxed text-dim">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-soft" />
                Situação na rede: <span className="font-medium text-text">{linked.status === "verificada" ? "Verificada" : linked.status === "suspensa" ? "Suspensa" : "Em validação"}</span>.
                Alterações passam por uma nova conferência do time MOX.
              </p>
            )}
          </>
        )}

        <Button type="submit" disabled={busy}>
          <Save className="h-4 w-4" /> {busy ? "Salvando…" : "Salvar empresa"}
        </Button>
      </form>
    </Card>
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
