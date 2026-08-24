"use client";

import { useEffect, useState } from "react";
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
  Boxes,
  GitBranch,
  Zap,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button, Field, Input } from "@/components/ui";
import { GoogleIcon } from "@/components/google-icon";
import { EntrySequence } from "@/components/entry-sequence";
import { useAuth, AuthError } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { countryDials } from "@/lib/data/countries";
import { cn } from "@/lib/utils";

type Mode = "login" | "signup" | "reset";

/** Ninguém mais escolhe papel na entrada — todo cadastro nasce com o mesmo papel de base. */
const DEFAULT_ROLE = "buyer" as const;

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const { user, signIn, signUp, signInWithGoogle, resetPassword, updateProfile, supabaseEnabled } =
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
        const created = await signUp({
          name,
          email,
          password,
          role: DEFAULT_ROLE,
          company,
          phone: `${phoneDial} ${phone.trim()}`,
        });
        if (created.role !== "admin") {
          const acc = addCompany({
            name: company.trim() || `${name} (conta individual)`,
            type: "ambos",
            country: "Brasil",
            contactName: name,
            contactEmail: email,
          });
          updateProfile({ companyId: acc.id });
        }
      } else {
        const signed = await signIn(email, password, DEFAULT_ROLE);
        if (signed.role !== "admin") {
          const existing = companies.find((c) => c.contactEmail === email);
          if (existing) updateProfile({ companyId: existing.id });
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
                  {isReset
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

            {!isReset && (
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
