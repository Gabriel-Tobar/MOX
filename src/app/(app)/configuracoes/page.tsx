"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import {
  Palette,
  Moon,
  Sun,
  Languages,
  Bell,
  ShieldCheck,
  Server,
  Lock,
  Database,
  KeyRound,
  Monitor,
  Check,
  FileLock2,
  LifeBuoy,
  Globe2,
  Mail,
  ChevronRight,
  ChevronDown,
  HelpCircle,
  Sparkles,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/common";
import { Card, SectionTitle, Switch, Badge, Field, Input, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { planMeta } from "@/lib/meta";
import { supabaseEnabled } from "@/lib/supabase/client";
import type { Lang } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Placeholder do domínio oficial — troque pela URL real ao publicar em produção. */
const SITE_URL = "https://elementos.com";

const privacyParagraphsPt = [
  "O MOX coleta apenas os dados necessários para operar a plataforma: informações de cadastro, dados das oportunidades e empresas cadastradas, e registros de atividade para fins de segurança e auditoria.",
  "Os dados de empresas parceiras são usados exclusivamente para o mapeamento de compradores e vendedores dentro da rede — nunca são vendidos ou compartilhados com terceiros fora do escopo da negociação.",
  "Você pode solicitar a edição ou exclusão dos seus dados a qualquer momento em Meu Perfil ou entrando em contato com contato@elementos.com.",
  "Este ambiente roda em modo de demonstração: os dados inseridos ficam salvos apenas no seu navegador e não são enviados a nenhum servidor externo, a menos que a integração com Supabase esteja configurada em produção.",
];
const privacyParagraphsEn = [
  "MOX only collects the data required to operate the platform: account information, registered opportunities and companies, and activity logs for security and audit purposes.",
  "Partner company data is used exclusively for mapping buyers and sellers within the network — it is never sold or shared with third parties outside the scope of a negotiation.",
  "You can request to edit or delete your data at any time in My Profile or by contacting contato@elementos.com.",
  "This environment runs in demo mode: data you enter is saved only in your browser and never sent to an external server, unless the Supabase integration is configured in production.",
];
const privacyParagraphsEs = [
  "MOX solo recopila los datos necesarios para operar la plataforma: información de la cuenta, oportunidades y empresas registradas, y registros de actividad con fines de seguridad y auditoría.",
  "Los datos de las empresas asociadas se usan exclusivamente para mapear compradores y vendedores dentro de la red — nunca se venden ni se comparten con terceros fuera del alcance de una negociación.",
  "Puede solicitar la edición o eliminación de sus datos en cualquier momento en Mi Perfil o contactando a contato@elementos.com.",
  "Este entorno funciona en modo demostración: los datos ingresados se guardan solo en su navegador y nunca se envían a un servidor externo, a menos que la integración con Supabase esté configurada en producción.",
];

const faqPt: { q: string; a: string }[] = [
  { q: "O MOX é um marketplace?", a: "Não. É uma plataforma de coordenação de oportunidades — conectamos ativos industriais ao comprador certo através de inteligência de mercado e uma rede qualificada, não um anúncio aberto." },
  { q: "Como funciona o fluxo de uma oportunidade?", a: "Nova oportunidade → Caracterização → Mapeamento de compradores → Contato → Negociação → Fechamento. Cada etapa fica registrada na Timeline do projeto." },
  { q: "Qual a diferença entre Comprador e Vendedor?", a: "Vendedor cadastra ativos e acompanha a negociação até o fechamento. Comprador acessa o Banco das Empresas e a Caracterização para encontrar material compatível com o que processa." },
  { q: "Como o MOX garante a qualidade da rede?", a: "Toda empresa passa por verificação de capacidade técnica, licença e histórico antes de ser marcada como Verificada no Banco das Empresas." },
  { q: "Meus dados estão seguros?", a: "Sim — veja nossa Política de Privacidade. Em produção, os dados são protegidos com Row-Level Security no banco." },
];
const faqEn: { q: string; a: string }[] = [
  { q: "Is MOX a marketplace?", a: "No. It's a coordination platform for opportunities — we connect industrial assets to the right buyer through market intelligence and a qualified network, not an open listing board." },
  { q: "How does an opportunity flow work?", a: "New opportunity → Characterization → Buyer mapping → Contact → Negotiation → Closing. Every step is logged in the project's Timeline." },
  { q: "What's the difference between Buyer and Seller?", a: "Sellers register assets and track the negotiation through to closing. Buyers browse the Company Bank and Characterization to find material matching what they process." },
  { q: "How does MOX ensure network quality?", a: "Every company goes through verification of technical capacity, license and track record before being marked Verified in the Company Bank." },
  { q: "Is my data safe?", a: "Yes — see our Privacy Policy. In production, data is protected with Row-Level Security at the database level." },
];
const faqEs: { q: string; a: string }[] = [
  { q: "¿MOX es un marketplace?", a: "No. Es una plataforma de coordinación de oportunidades — conectamos activos industriales con el comprador correcto mediante inteligencia de mercado y una red calificada, no un tablón de anuncios abierto." },
  { q: "¿Cómo funciona el flujo de una oportunidad?", a: "Nueva oportunidad → Caracterización → Mapeo de compradores → Contacto → Negociación → Cierre. Cada etapa queda registrada en la Línea de tiempo del proyecto." },
  { q: "¿Cuál es la diferencia entre Comprador y Vendedor?", a: "El Vendedor registra activos y da seguimiento a la negociación hasta el cierre. El Comprador explora el Banco de Empresas y la Caracterización para encontrar material compatible con lo que procesa." },
  { q: "¿Cómo garantiza MOX la calidad de la red?", a: "Toda empresa pasa por una verificación de capacidad técnica, licencia e historial antes de marcarse como Verificada en el Banco de Empresas." },
  { q: "¿Mis datos están seguros?", a: "Sí — consulte nuestra Política de Privacidad. En producción, los datos están protegidos con Row-Level Security a nivel de base de datos." },
];

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const { user, claimAdmin } = useAuth();
  const { companies } = useData();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const company = companies.find((c) => c.id === user?.companyId);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [emailNotif, setEmailNotif] = useState(true);
  const [pushNotif, setPushNotif] = useState(true);
  const [digest, setDigest] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminError, setAdminError] = useState(false);

  function tryClaimAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (claimAdmin(adminEmail)) {
      setAdminModalOpen(false);
      setAdminEmail("");
      setAdminError(false);
      toast(t("set.admLink.success"), "success");
      router.push("/inicio");
    } else {
      setAdminError(true);
    }
  }

  const isDark = !mounted || theme !== "light";
  const faq = lang === "pt" ? faqPt : lang === "es" ? faqEs : faqEn;

  return (
    <div>
      <PageHeader title={t("set.title")} subtitle={t("set.subtitle")} />

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        {/* Aparência */}
        <Card>
          <SectionTitle title={t("set.appearance")} right={<Palette className="h-4 w-4 text-lime-soft" />} />

          <p className="mb-2 text-[0.78rem] text-muted">{t("set.theme")}</p>
          <div className="grid grid-cols-2 gap-2">
            <ChoiceCard active={isDark} onClick={() => setTheme("dark")} icon={<Moon className="h-4 w-4" />} label={t("set.theme.dark")} />
            <ChoiceCard active={!isDark} onClick={() => setTheme("light")} icon={<Sun className="h-4 w-4" />} label={t("set.theme.light")} />
          </div>

          <p className="mb-2 mt-5 text-[0.78rem] text-muted">{t("set.language")}</p>
          <div className="grid grid-cols-3 gap-2">
            {(["pt", "en", "es"] as Lang[]).map((l) => (
              <ChoiceCard
                key={l}
                active={lang === l}
                onClick={() => setLang(l)}
                icon={<Languages className="h-4 w-4" />}
                label={l === "pt" ? t("set.lang.pt") : l === "es" ? t("set.lang.es") : t("set.lang.en")}
              />
            ))}
          </div>
        </Card>

        {/* Notificações */}
        <Card>
          <SectionTitle title={t("set.notifications")} right={<Bell className="h-4 w-4 text-lime-soft" />} />
          <div className="divide-y divide-line">
            <ToggleRow label={t("set.emailNotif")} checked={emailNotif} onChange={setEmailNotif} />
            <ToggleRow label={t("set.pushNotif")} checked={pushNotif} onChange={setPushNotif} />
            <ToggleRow label={t("set.digest")} checked={digest} onChange={setDigest} />
          </div>
        </Card>

        {/* Segurança (gerenciado) */}
        <Card>
          <SectionTitle title={t("set.security")} right={<ShieldCheck className="h-4 w-4 text-lime-soft" />} />
          <div className="divide-y divide-line">
            <ManagedRow icon={<KeyRound className="h-4 w-4" />} label={t("set.2fa")} value="Exigido" managed={t("set.managed")} />
            <ManagedRow icon={<Monitor className="h-4 w-4" />} label={t("set.sessions")} value="2 ativas" />
            <ManagedRow icon={<Lock className="h-4 w-4" />} label={t("set.encryption")} value="AES-256" managed={t("set.locked")} />
          </div>
        </Card>

        {/* Sistema (gerenciado pela plataforma) */}
        <Card>
          <SectionTitle title={t("set.system")} right={<Server className="h-4 w-4 text-lime-soft" />} />
          <div className="divide-y divide-line">
            <ManagedRow icon={<Database className="h-4 w-4" />} label={t("set.dataRegion")} value="Florianópolis, SC" managed={t("set.managed")} />
            <ManagedRow icon={<Server className="h-4 w-4" />} label="Backend" value={supabaseEnabled ? "Supabase (produção)" : "Demo local"} />
            <ManagedRow icon={<ShieldCheck className="h-4 w-4" />} label={t("set.version")} value="MOX V1" />
            {company && (
              <ManagedRow icon={<Sparkles className="h-4 w-4" />} label={t("comp.plan")} value={t(planMeta[company.plan].labelKey)} />
            )}
          </div>
          <p className="mt-4 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3 text-[0.75rem] leading-relaxed text-dim">
            {t("admin.desc")}
          </p>
        </Card>
      </div>

      {/* ---------- LEGAL & AJUDA ---------- */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Card spotlight={false}>
          <SectionTitle title={t("set.legalHelp")} right={<LifeBuoy className="h-4 w-4 text-lime-soft" />} />
          <div className="divide-y divide-line">
            <LinkRow icon={<FileLock2 className="h-4 w-4" />} label={t("set.privacy")} onClick={() => setPrivacyOpen(true)} />
            <LinkRow icon={<Mail className="h-4 w-4" />} label={t("set.help")} href="mailto:contato@elementos.com" />
            <LinkRow icon={<Globe2 className="h-4 w-4" />} label={t("set.website")} href={SITE_URL} external />
          </div>
        </Card>

        <Card spotlight={false}>
          <SectionTitle title={t("set.faq")} right={<HelpCircle className="h-4 w-4 text-lime-soft" />} />
          <div className="space-y-1.5">
            {faq.map((item, i) => {
              const isOpen = openFaq === i;
              return (
                <div key={item.q} className="rounded-xl border border-line-2 bg-surface-2">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[0.84rem] text-text"
                  >
                    {item.q}
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-dim transition-transform", isOpen && "rotate-180")} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                        <p className="px-3.5 pb-3 text-[0.8rem] leading-relaxed text-muted">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* ---------- ADM (link discreto, sem repetir o footer principal) ---------- */}
      {user?.role !== "admin" && (
        <div className="mt-3.5 flex justify-center">
          <button
            onClick={() => setAdminModalOpen(true)}
            className="text-[0.72rem] text-dim/60 underline-offset-2 hover:text-dim hover:underline"
          >
            {t("set.admLink")}
          </button>
        </div>
      )}

      {/* ---------- MODAL: SOU ADM ---------- */}
      <AnimatePresence>
        {adminModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAdminModalOpen(false)}
            className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-line-2 bg-surface p-6 shadow-card"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="display text-lg text-text">{t("set.admLink")}</h3>
                <button onClick={() => setAdminModalOpen(false)} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
              </div>
              <form onSubmit={tryClaimAdmin} className="space-y-3">
                <Field label={t("set.admLink.field")} error={adminError ? t("set.admLink.error") : undefined}>
                  <Input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => { setAdminEmail(e.target.value); setAdminError(false); }}
                    placeholder="admin@suaempresa.com"
                    autoFocus
                    required
                  />
                </Field>
                <button type="submit" className={cn(buttonCls("lime", "md"), "w-full")}>{t("common.save")}</button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- MODAL: POLÍTICA DE PRIVACIDADE ---------- */}
      <AnimatePresence>
        {privacyOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPrivacyOpen(false)} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="display text-xl text-text">{t("set.privacy")}</h3>
                <button onClick={() => setPrivacyOpen(false)} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
              </div>
              <div className="space-y-3">
                {(lang === "pt" ? privacyParagraphsPt : lang === "es" ? privacyParagraphsEs : privacyParagraphsEn).map((p) => (
                  <p key={p.slice(0, 24)} className="text-[0.86rem] leading-relaxed text-muted">{p}</p>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChoiceCard({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center justify-between rounded-xl border p-3 text-left transition-all",
        active ? "border-lime/50 bg-lime/[0.07]" : "border-line-2 bg-surface-2 hover:bg-surface-3",
      )}
    >
      <span className="flex items-center gap-2.5 text-[0.86rem] text-text">
        <span className={active ? "text-lime-soft" : "text-dim"}>{icon}</span>
        {label}
      </span>
      {active && <Check className="h-4 w-4 text-lime-soft" />}
    </button>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-3.5">
      <span className="text-[0.86rem] text-text">{label}</span>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function ManagedRow({ icon, label, value, managed }: { icon: React.ReactNode; label: string; value: string; managed?: string }) {
  return (
    <div className="flex items-center justify-between py-3.5">
      <span className="flex items-center gap-2.5 text-[0.86rem] text-text">
        <span className="text-dim">{icon}</span>
        {label}
      </span>
      <span className="flex items-center gap-2">
        <span className="text-[0.82rem] text-muted">{value}</span>
        {managed && <Badge className="bg-surface-3 text-dim ring-line-2"><Lock className="h-2.5 w-2.5" />{managed}</Badge>}
      </span>
    </div>
  );
}

function LinkRow({ icon, label, href, external, onClick }: { icon: React.ReactNode; label: string; href?: string; external?: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <span className="flex items-center gap-2.5 text-[0.86rem] text-text">
        <span className="text-lime-soft">{icon}</span>
        {label}
      </span>
      <ChevronRight className="h-4 w-4 text-dim" />
    </>
  );
  const cls = "flex w-full items-center justify-between py-3.5 text-left transition-colors hover:text-lime-soft";
  if (href) {
    return (
      <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}
