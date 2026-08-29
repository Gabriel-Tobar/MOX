"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Mail,
  Lock,
  User,
  Building2,
  Phone,
  ArrowRight,
  Eye,
  EyeOff,
  ChevronLeft,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  RotateCw,
  Boxes,
  GitBranch,
  Zap,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button, Field, Input } from "@/components/ui";
import { GoogleIcon } from "@/components/google-icon";
import { EntrySequence } from "@/components/entry-sequence";
import { useAuth, AuthError, type PendingSignup } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { countryDials } from "@/lib/data/countries";
import { cn } from "@/lib/utils";

type Mode = "login" | "signup" | "reset" | "code";

/** Ninguém mais escolhe papel na entrada — todo cadastro nasce com o mesmo papel de base. */
const DEFAULT_ROLE = "buyer" as const;

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const { user, signIn, signUp, verifyEmailCode, resendEmailCode, signInWithGoogle, resetPassword, updateProfile, supabaseEnabled } =
    useAuth();
  const { companies, addCompany } = useData();

  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phoneDial, setPhoneDial] = useState(countryDials[0].dial);
  const [phone, setPhone] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ field?: string; top?: string }>({});
  const [resetSent, setResetSent] = useState(false);
  const [entry, setEntry] = useState<null | "verifying" | "success">(null);
  /** Cadastro esperando o código do e-mail — guardado até o código confirmar a conta. */
  const [pending, setPending] = useState<PendingSignup | null>(null);
  const [code, setCode] = useState("");
  const [resending, setResending] = useState(false);
  const [codeResent, setCodeResent] = useState(false);

  // Já autenticado ao abrir? vai direto pro sistema (não interfere na animação).
  // Redireciona via "/" — lá o destino é decidido pelo papel (ADM cai em /inicio).
  useEffect(() => {
    if (user) router.replace("/");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function mapError(e: unknown): { field?: string; top: string } {
    if (e instanceof AuthError) {
      if (e.code === "email") return { field: "email", top: t("login.err.email") };
      if (e.code === "password")
        return { field: "password", top: t("login.err.password") };
      if (e.code === "name") return { field: "name", top: t("login.err.name") };
      if (e.code === "credentials")
        return { field: "password", top: t("login.err.credentials") };
      if (e.code === "code")
        return { field: "code", top: e.message && e.message !== e.code ? e.message : "Código inválido ou expirado." };
      // "generic" com mensagem própria (ex.: Supabase pedindo confirmação de e-mail) — mostra ela em vez do texto padrão.
      if (e.message && e.message !== e.code) return { top: e.message };
    }
    return { top: t("login.err.generic") };
  }

  function runEntry() {
    setEntry("verifying");
    setTimeout(() => setEntry("success"), 850);
    // "/" decide o destino pelo papel (ADM cai em /inicio, resto em /dashboard).
    setTimeout(() => router.replace("/"), 1550);
  }

  /** Toda conta nova nasce com uma empresa no Banco das Empresas — é o que o ADM revisa. */
  async function registerCompanyFor(role: string) {
    if (role === "admin") return;
    const acc = addCompany({
      name: company.trim() || `${name} (conta individual)`,
      type: "ambos",
      country: "Brasil",
      contactName: name,
      contactEmail: email,
    });
    // O vínculo é conveniência (o onboarding grava de novo logo em seguida): se falhar,
    // não vale barrar a entrada de quem acabou de confirmar a conta.
    await updateProfile({ companyId: acc.id }).catch(() => {});
  }

  /** Confirma o código de 6 dígitos que chegou por e-mail e finaliza o cadastro. */
  async function onVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!pending) return;
    setErrors({});
    setBusy(true);
    try {
      const profile = await verifyEmailCode(code, pending);
      await registerCompanyFor(profile.role);
      runEntry();
    } catch (err) {
      setErrors(mapError(err));
      setBusy(false);
    }
  }

  async function onResendCode() {
    if (!pending || resending) return;
    setResending(true);
    setErrors({});
    try {
      await resendEmailCode(pending.email);
      setCodeResent(true);
    } catch (err) {
      setErrors(mapError(err));
    } finally {
      setResending(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      if (mode === "reset") {
        await resetPassword(email);
        setResetSent(true);
        setBusy(false);
        return;
      }
      if (mode === "signup") {
        if (!phone.trim()) {
          setErrors({ field: "phone", top: "Informe seu número de celular." });
          setBusy(false);
          return;
        }
        const signupData: PendingSignup = {
          name,
          email,
          role: DEFAULT_ROLE,
          company,
          phone: `${phoneDial} ${phone.trim()}`,
        };
        const result = await signUp({ ...signupData, password });
        if (result.status === "needs-code") {
          // Conta criada, mas ainda não confirmada: o código de 6 dígitos foi pro e-mail.
          setPending(signupData);
          setCode("");
          setCodeResent(false);
          setMode("code");
          setBusy(false);
          return;
        }
        await registerCompanyFor(result.profile.role);
      } else {
        const signed = await signIn(email, password, DEFAULT_ROLE);
        if (signed.role !== "admin") {
          const existing = companies.find((c) => c.contactEmail === email);
          if (existing) await updateProfile({ companyId: existing.id }).catch(() => {});
        }
      }
      runEntry();
    } catch (err) {
      const mapped = mapError(err);
      setErrors(mapped);
      setBusy(false);
    }
  }

  async function onGoogle() {
    setErrors({});
    setBusy(true);
    try {
      await signInWithGoogle(DEFAULT_ROLE);
      if (!supabaseEnabled) runEntry();
    } catch {
      setErrors({ top: t("login.err.generic") });
      setBusy(false);
    }
  }

  const isReset = mode === "reset";
  const isSignup = mode === "signup";
  const isCode = mode === "code";

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-bg">
      <div className="login-bg" aria-hidden>
        <div className="login-wave login-wave-1" />
        <div className="login-wave login-wave-2" />
        <div className="login-wave login-wave-3" />
      </div>

      <AnimatePresence>{entry && <EntrySequence phase={entry} />}</AnimatePresence>

      <div className="relative z-10 mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-8 px-5 py-10 lg:grid-cols-2 lg:gap-16 lg:px-8">
        {/* ---------- PAINEL DE MARCA (esquerda) ---------- */}
        <BrandPanel />

        {/* ---------- CARD DE AUTENTICAÇÃO (direita) ---------- */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 0.8, 0.3, 1] }}
          className="mx-auto w-full max-w-[440px]"
        >
          <div className="card-surface spot p-6 shadow-card sm:p-8">
            {/* topo do card */}
            <div className="mb-6 flex items-center justify-between">
              <div className="lg:hidden">
                <Brand size="sm" />
              </div>
              <div className="hidden lg:block">
                <h2 className="display text-2xl text-text">
                  {isCode
                    ? "Confirme seu e-mail"
                    : isReset
                      ? t("login.reset.title")
                      : isSignup
                        ? t("login.createAccount")
                        : t("login.enter")}
                </h2>
                {isReset && (
                  <p className="mt-1 text-[0.85rem] text-dim">{t("login.reset.sub")}</p>
                )}
              </div>
            </div>

            {/* banner de erro bonito */}
            <AnimatePresence>
              {errors.top && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3">
                    <AlertCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-rose-400" />
                    <p className="text-[0.84rem] text-rose-200">{errors.top}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* mensagem de reset enviado */}
            <AnimatePresence>
              {isReset && resetSent && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 flex items-start gap-2.5 rounded-xl border border-lime/25 bg-lime/10 px-3.5 py-3"
                >
                  <ShieldCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-lime-soft" />
                  <p className="text-[0.84rem] text-lime-soft">
                    {t("login.reset.sent")}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {isCode ? (
              <CodeStep
                email={pending?.email ?? email}
                code={code}
                onCode={setCode}
                onSubmit={onVerifyCode}
                onResend={onResendCode}
                onBack={() => {
                  setMode("signup");
                  setCode("");
                  setPending(null);
                  setErrors({});
                  setCodeResent(false);
                }}
                busy={busy}
                resending={resending}
                resent={codeResent}
                invalid={errors.field === "code"}
                demo={!supabaseEnabled}
              />
            ) : (
            <form onSubmit={onSubmit} className="space-y-3.5">
              {isSignup && (
                <>
                  <Field label={t("login.name")} error={errors.field === "name" ? " " : undefined}>
                    <IconInput
                      icon={<User className="h-[18px] w-[18px]" />}
                      value={name}
                      onChange={setName}
                      placeholder="Ex: Gabriel Tobar"
                      invalid={errors.field === "name"}
                    />
                  </Field>
                  <Field label={t("login.company")}>
                    <IconInput
                      icon={<Building2 className="h-[18px] w-[18px]" />}
                      value={company}
                      onChange={setCompany}
                      placeholder="Ex: MOX Ltda"
                    />
                  </Field>
                  <Field label="Número de celular" error={errors.field === "phone" ? " " : undefined}>
                    <div className="flex gap-2">
                      <select
                        value={phoneDial}
                        onChange={(e) => setPhoneDial(e.target.value)}
                        className={cn(
                          "w-[104px] shrink-0 rounded-xl border border-line-2 bg-surface-2 px-2.5 py-2.5 text-[0.85rem] text-text outline-none transition-colors focus:border-lime",
                          errors.field === "phone" && "border-rose-500/50",
                        )}
                      >
                        {countryDials.map((c) => (
                          <option key={c.name} value={c.dial}>{c.flag} {c.dial}</option>
                        ))}
                      </select>
                      <div className="relative flex-1">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim">
                          <Phone className="h-[18px] w-[18px]" />
                        </span>
                        <Input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="11 98765-4321"
                          className={cn("pl-11", errors.field === "phone" && "border-rose-500/50 bg-rose-500/[0.06] focus:border-rose-500")}
                        />
                      </div>
                    </div>
                  </Field>
                </>
              )}

              <Field label={t("login.email")} error={errors.field === "email" ? " " : undefined}>
                <IconInput
                  icon={<Mail className="h-[18px] w-[18px]" />}
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="voce@empresa.com"
                  invalid={errors.field === "email"}
                  autoComplete="email"
                />
              </Field>

              {!isReset && (
                <Field
                  label={t("login.password")}
                  error={errors.field === "password" ? " " : undefined}
                >
                  <IconInput
                    icon={<Lock className="h-[18px] w-[18px]" />}
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={setPassword}
                    placeholder="••••••••"
                    invalid={errors.field === "password"}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    trailing={
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="text-dim transition-colors hover:text-text"
                        aria-label={showPw ? "Ocultar senha" : "Mostrar senha"}
                      >
                        {showPw ? (
                          <EyeOff className="h-[18px] w-[18px]" />
                        ) : (
                          <Eye className="h-[18px] w-[18px]" />
                        )}
                      </button>
                    }
                  />
                </Field>
              )}

              {!isReset && !isSignup && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("reset");
                      setErrors({});
                    }}
                    className="text-[0.8rem] text-muted transition-colors hover:text-lime-soft"
                  >
                    {t("login.forgot")}
                  </button>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={busy}>
                {busy && !entry ? (
                  <Spinner />
                ) : (
                  <>
                    {isReset
                      ? t("login.reset.send")
                      : isSignup
                        ? t("login.createAccount")
                        : t("login.enter")}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
            )}

            {!isReset && !isCode && (
              <>
                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-line-2" />
                  <span className="text-[0.72rem] uppercase tracking-wider text-dim">
                    {t("login.or")}
                  </span>
                  <span className="h-px flex-1 bg-line-2" />
                </div>

                <Button
                  type="button"
                  variant="dark"
                  className="w-full"
                  onClick={onGoogle}
                  disabled={busy}
                >
                  <GoogleIcon className="h-[18px] w-[18px]" />
                  {t("login.google")}
                </Button>
              </>
            )}

            {/* rodapé do card */}
            {!isCode && (
            <div className="mt-6 text-center text-[0.84rem] text-dim">
              {isReset ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrors({});
                    setResetSent(false);
                  }}
                  className="inline-flex items-center gap-1.5 text-muted transition-colors hover:text-lime-soft"
                >
                  <ChevronLeft className="h-4 w-4" /> {t("login.back")}
                </button>
              ) : (
                <>
                  {isSignup ? "" : t("login.noAccount")}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(isSignup ? "login" : "signup");
                      setErrors({});
                    }}
                    className="font-medium text-lime-soft transition-colors hover:text-lime"
                  >
                    {isSignup ? t("login.back") : t("login.createAccount")}
                  </button>
                </>
              )}
            </div>
            )}

            {!supabaseEnabled && (
              <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[0.72rem] text-dim">
                <Zap className="h-3 w-3 text-lime-soft" />
                {t("login.demoNote")}
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </main>
  );
}

/* ============================================================ */

/**
 * Tela do código de 6 dígitos: aparece logo depois de criar a conta, enquanto o cadastro
 * ainda não foi confirmado. São seis caixinhas independentes — colar o código inteiro em
 * qualquer uma delas também funciona.
 */
function CodeStep({
  email,
  code,
  onCode,
  onSubmit,
  onResend,
  onBack,
  busy,
  resending,
  resent,
  invalid,
  demo,
}: {
  email: string;
  code: string;
  onCode: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onResend: () => void;
  onBack: () => void;
  busy: boolean;
  resending: boolean;
  resent: boolean;
  invalid: boolean;
  demo: boolean;
}) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = code.padEnd(6, " ").slice(0, 6).split("");

  function setDigit(i: number, raw: string) {
    const only = raw.replace(/D/g, "");
    if (!only) {
      // Apagou: limpa só esta casa, mantendo o resto do que já foi digitado.
      const next = code.split("");
      next[i] = "";
      onCode(next.join("").slice(0, 6));
      return;
    }
    if (only.length > 1) {
      // Colou o código inteiro (ou parte dele) — distribui a partir daqui.
      const merged = (code.slice(0, i) + only).slice(0, 6);
      onCode(merged);
      inputs.current[Math.min(5, merged.length)]?.focus();
      return;
    }
    const next = code.padEnd(6, " ").split("");
    next[i] = only;
    onCode(next.join("").replace(/ /g, "").slice(0, 6));
    inputs.current[Math.min(5, i + 1)]?.focus();
  }

  function onKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i].trim() && i > 0) {
      inputs.current[i - 1]?.focus();
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="flex flex-col items-center text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-lime/25 bg-lime/10 text-lime-soft">
          <KeyRound className="h-5 w-5" />
        </span>
        <p className="mt-3.5 text-[0.88rem] leading-relaxed text-muted">
          Enviamos um código de 6 dígitos para
          <br />
          <span className="font-medium text-text">{email}</span>
        </p>
        <p className="mt-1.5 text-[0.78rem] text-dim">
          Digite o código abaixo para confirmar sua conta.
        </p>
      </div>

      <div className="flex justify-center gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            value={d.trim()}
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onFocus={(e) => e.target.select()}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={6}
            autoFocus={i === 0}
            aria-label={`Dígito ${i + 1} do código`}
            className={cn(
              "h-14 w-11 rounded-xl border bg-surface-2 text-center text-xl font-semibold text-text outline-none transition-colors focus:border-lime",
              invalid ? "border-rose-500/50 bg-rose-500/[0.06]" : "border-line-2",
            )}
          />
        ))}
      </div>

      {demo && (
        <p className="text-center text-[0.74rem] text-dim">
          Modo demo: nenhum e-mail é enviado — qualquer código de 6 dígitos confirma a conta.
        </p>
      )}

      {resent && (
        <p className="flex items-center justify-center gap-1.5 text-center text-[0.78rem] text-lime-soft">
          <ShieldCheck className="h-3.5 w-3.5" /> Novo código enviado.
        </p>
      )}

      <Button type="submit" className="w-full" disabled={busy || code.length < 6}>
        {busy ? <Spinner /> : (<>Confirmar e entrar <ArrowRight className="h-4 w-4" /></>)}
      </Button>

      <div className="flex items-center justify-between text-[0.8rem]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-muted transition-colors hover:text-lime-soft"
        >
          <ChevronLeft className="h-4 w-4" /> Voltar
        </button>
        <button
          type="button"
          onClick={onResend}
          disabled={resending}
          className="inline-flex items-center gap-1.5 text-muted transition-colors hover:text-lime-soft disabled:opacity-50"
        >
          <RotateCw className={cn("h-3.5 w-3.5", resending && "animate-spin")} />
          {resending ? "Enviando…" : "Reenviar código"}
        </button>
      </div>
    </form>
  );
}

function BrandPanel() {
  const { t } = useI18n();
  const points = [
    { icon: <Boxes className="h-[18px] w-[18px]" />, title: "Ativos organizados", body: "Cada material com ficha, foto e histórico no mesmo lugar." },
    { icon: <GitBranch className="h-[18px] w-[18px]" />, title: "Funil comercial", body: "Do primeiro contato ao fechamento, sem planilha paralela." },
    { icon: <ShieldCheck className="h-[18px] w-[18px]" />, title: "Rede verificada", body: "Compradores e vendedores aprovados um a um pela MOX." },
  ];
  return (
    <div className="relative hidden flex-col justify-center lg:flex">
      <Brand size="lg" subtitle />
      <h1 className="display mt-8 max-w-[16ch] text-[clamp(2rem,3.2vw,2.9rem)] leading-[1.08] text-text">
        {t("login.headline").split(" ").slice(0, -3).join(" ")}{" "}
        <span className="acc">
          {t("login.headline").split(" ").slice(-3).join(" ")}
        </span>
      </h1>
      <p className="mt-5 max-w-[44ch] text-[0.98rem] leading-relaxed text-muted">
        {t("login.sub")}
      </p>

      <ul className="mt-9 max-w-[42ch] space-y-3 border-t border-line-2 pt-7">
        {points.map((p) => (
          <li key={p.title} className="flex items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line-2 bg-surface-2 text-lime-soft">
              {p.icon}
            </span>
            <div>
              <p className="text-[0.88rem] font-medium text-text">{p.title}</p>
              <p className="mt-0.5 text-[0.8rem] leading-snug text-dim">{p.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function IconInput({
  icon,
  value,
  onChange,
  placeholder,
  type = "text",
  invalid,
  trailing,
  autoComplete,
}: {
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  invalid?: boolean;
  trailing?: React.ReactNode;
  autoComplete?: string;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim">
        {icon}
      </span>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={cn(
          "pl-11",
          trailing && "pr-11",
          invalid && "border-rose-500/50 bg-rose-500/[0.06] focus:border-rose-500",
        )}
      />
      {trailing && (
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2">
          {trailing}
        </span>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-lime-ink/30 border-t-lime-ink" />
  );
}
