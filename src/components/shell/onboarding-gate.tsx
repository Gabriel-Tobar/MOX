"use client";

import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Building2, Camera, Check, ChevronLeft, Globe, Search, User as UserIcon } from "lucide-react";
import { Brand } from "@/components/brand";
import { Field, Input, Select, Textarea, Avatar, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { cn } from "@/lib/utils";

const langOptions: { value: Lang; label: string; flag: string }[] = [
  { value: "pt", label: "Português", flag: "🇧🇷" },
  { value: "en", label: "English", flag: "🇺🇸" },
  { value: "es", label: "Español", flag: "🇪🇸" },
];

/**
 * O que a conta procura na MOX. É a resposta da segunda pergunta do onboarding — vira uma
 * escolha de lista em vez de texto solto, pra o interesse ser comparável entre contas
 * (e servir de filtro depois). "Outro" abre um campo livre.
 */
const interestOptions = [
  { value: "comprar-residuo", label: "Comprar resíduos industriais" },
  { value: "vender-residuo", label: "Vender resíduos industriais" },
  { value: "comprar-ativo", label: "Comprar ativos e equipamentos" },
  { value: "vender-ativo", label: "Vender ativos e equipamentos" },
  { value: "comprar-minerio", label: "Comprar minério" },
  { value: "vender-minerio", label: "Vender minério" },
  { value: "reciclagem", label: "Reciclagem e destinação de materiais" },
  { value: "parceria", label: "Parcerias e serviços" },
  { value: "outro", label: "Outro (descrever)" },
] as const;

const TOTAL_STEPS = 4;

/**
 * Mini-formulário obrigatório de 4 perguntas, exibido uma única vez logo após o primeiro
 * login (comprador/vendedor — ADM não passa por aqui). Enquanto `onboarded` não é true no
 * perfil, esta tela substitui o app inteiro; ao terminar, a conta vira "verificada" e não
 * vê isso de novo.
 */
export function OnboardingGate() {
  const { user, updateProfile } = useAuth();
  const { companies, addCompany, updateCompany } = useData();
  const { setLang } = useI18n();
  const toast = useToast();
  const photoRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [company, setCompany] = useState(user?.company ?? "");
  const [interest, setInterest] = useState("");
  /** Descrição livre quando o interesse escolhido é "Outro". */
  const [interestOther, setInterestOther] = useState("");
  const [lang, setLangLocal] = useState<Lang>("pt");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const canAdvance =
    (step === 1 && company.trim().length > 0) ||
    (step === 2 && interest.length > 0 && (interest !== "outro" || interestOther.trim().length > 0)) ||
    step === 3 ||
    step === 4;

  function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Envie uma imagem.", "error");
    if (file.size > 4 * 1024 * 1024) return toast("A foto precisa ter no máximo 4MB.", "error");
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  function next() {
    if (step === 3) setLang(lang);
    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
      return;
    }
    finish();
  }

  async function finish() {
    if (!user) return;
    setBusy(true);
    const companyName = company.trim();
    const label = interestOptions.find((o) => o.value === interest)?.label ?? interest;
    const interestText = interest === "outro" ? interestOther.trim() : label;

    // A empresa informada aqui entra no Banco das Empresas na hora — é o cadastro que o ADM
    // revisa. Se a conta já tem empresa vinculada (criada no cadastro), só renomeia a existente
    // em vez de duplicar a mesma empresa na lista.
    const linked = companies.find((c) => c.id === user.companyId);
    let companyId = linked?.id;
    if (linked) {
      if (linked.name !== companyName) updateCompany(linked.id, { name: companyName });
    } else {
      const created = addCompany({
        name: companyName,
        type: "ambos",
        country: user.country ?? "Brasil",
        contactName: user.name,
        contactEmail: user.email,
      });
      companyId = created.id;
    }

    try {
      await updateProfile({
        company: companyName,
        companyId,
        interest: interestText,
        avatarUrl: avatarUrl || undefined,
        onboarded: true,
      });
      setLang(lang);
      toast("Conta verificada. Bem-vindo(a) à MOX!", "success");
    } catch (err) {
      // Não gravou no banco. O patch local já marcou `onboarded`, então desfaz isso: deixar
      // passar aqui só empurraria o problema pro próximo login, com o formulário voltando.
      await updateProfile({ onboarded: false }).catch(() => {});
      setBusy(false);
      toast(err instanceof Error ? err.message : "Não foi possível salvar. Tente de novo.", "error");
    }
  }

  return (
    <div className="fixed inset-0 z-[300] grid place-items-center overflow-y-auto bg-bg px-4 py-10">
      <div className="login-bg" aria-hidden>
        <div className="login-wave login-wave-1" />
        <div className="login-wave login-wave-2" />
        <div className="login-wave login-wave-3" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 0.8, 0.3, 1] }}
        className="relative z-10 w-full max-w-lg"
      >
        <div className="mb-6 flex justify-center"><Brand size="md" /></div>

        <div className="card-surface spot p-6 shadow-card sm:p-8">
          {/* progresso: etapa por etapa, obrigatório marcar antes de avançar */}
          <div className="mb-6 flex items-center gap-2">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((n) => (
              <span
                key={n}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  n <= step ? "bg-lime" : "bg-line-2",
                )}
              />
            ))}
          </div>
          <p className="mb-1 text-[0.72rem] font-medium uppercase tracking-wide text-dim">
            Etapa {step} de {TOTAL_STEPS}
          </p>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="s1" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
                <h2 className="display text-xl text-text">Qual o nome da sua empresa?</h2>
                <p className="mt-1.5 text-[0.86rem] text-muted">Ela é cadastrada no Banco das Empresas da MOX e passa pela revisão do nosso time.</p>
                <div className="mt-5">
                  <Field label="Nome da empresa">
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-dim" />
                      <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Ex: MOX Materiais Ltda" className="pl-11" autoFocus required />
                    </div>
                  </Field>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="s2" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
                <h2 className="display text-xl text-text">Qual o seu interesse?</h2>
                <p className="mt-1.5 text-[0.86rem] text-muted">Escolha o que te traz à MOX — ajuda a gente a te mostrar o que importa primeiro.</p>
                <div className="mt-5">
                  <Field label="Seu interesse na plataforma">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-dim" />
                      <Select value={interest} onChange={(e) => setInterest(e.target.value)} className="pl-11" autoFocus required>
                        <option value="" disabled>Selecione seu interesse…</option>
                        {interestOptions.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </Select>
                    </div>
                  </Field>
                </div>
                {interest === "outro" && (
                  <div className="mt-4">
                    <Field label="Descreva seu interesse">
                      <Textarea
                        value={interestOther}
                        onChange={(e) => setInterestOther(e.target.value)}
                        placeholder="Ex: Baterias BESS de lítio fim de vida, painéis solares…"
                        autoFocus
                        required
                      />
                    </Field>
                  </div>
                )}
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="s3" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
                <h2 className="display text-xl text-text">Qual idioma você prefere?</h2>
                <p className="mt-1.5 text-[0.86rem] text-muted">Você entra no sistema já com esse idioma escolhido.</p>
                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {langOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setLangLocal(opt.value)}
                      className={cn(
                        "flex flex-col items-center gap-2 rounded-xl border px-4 py-5 transition-colors",
                        lang === opt.value
                          ? "border-lime/50 bg-lime/10 text-lime-soft"
                          : "border-line-2 bg-surface-2 text-muted hover:border-line-2 hover:text-text",
                      )}
                    >
                      <span className="text-2xl">{opt.flag}</span>
                      <span className="text-[0.84rem] font-medium">{opt.label}</span>
                      {lang === opt.value && <Check className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-[0.72rem] text-dim">
                  <Globe className="h-3 w-3" /> Pode trocar depois em Configurações, quando quiser.
                </p>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="s4" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
                <h2 className="display text-xl text-text">Coloque uma foto de perfil</h2>
                <p className="mt-1.5 text-[0.86rem] text-muted">Ajuda o resto da rede a reconhecer quem está do outro lado.</p>
                <div className="mt-6 flex flex-col items-center">
                  <div className="group relative">
                    <Avatar name={company || user.name} url={avatarUrl} size={96} className="text-3xl" />
                    <button
                      type="button"
                      onClick={() => photoRef.current?.click()}
                      className="absolute inset-0 grid place-items-center rounded-full bg-black/0 text-transparent transition-colors group-hover:bg-black/50 group-hover:text-white"
                      title="Escolher foto"
                      aria-label="Escolher foto"
                    >
                      <Camera className="h-6 w-6" />
                    </button>
                    <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={onPickPhoto} />
                  </div>
                  <button type="button" onClick={() => photoRef.current?.click()} className="mt-3 inline-flex items-center gap-1.5 text-[0.82rem] font-medium text-lime-soft transition-colors hover:text-lime">
                    <UserIcon className="h-3.5 w-3.5" /> {avatarUrl ? "Trocar foto" : "Escolher foto"}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-7 flex items-center justify-between gap-2.5">
            {step > 1 ? (
              <button type="button" onClick={() => setStep((s) => s - 1)} className={buttonCls("ghost", "md")}>
                <ChevronLeft className="h-4 w-4" /> Voltar
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={next}
              disabled={!canAdvance || busy}
              className={cn(buttonCls("lime", "md"), "disabled:opacity-50")}
            >
              {step === TOTAL_STEPS ? (busy ? "Entrando…" : "Concluir") : "Continuar"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
