"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { buttonCls } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";
import { useNotifications } from "@/lib/notifications";
import { cn } from "@/lib/utils";

/** Guarda quais contas já receberam os avisos de boas-vindas — uma vez por conta, por navegador. */
const SEEDED_KEY = "elementos.welcome.seeded";

/**
 * Páginas que acendem na barra lateral quando alguém entra pela primeira vez. Cada uma vira
 * uma notificação não lida, e a bolinha apaga sozinha quando a pessoa visita a página
 * (`markHrefSeen`, no layout).
 */
const TOUR = [
  { href: "/perfil", message: "Complete seu perfil para liberar tudo no MOX" },
  { href: "/mercado", message: "Veja os ativos que a rede já tem disponíveis" },
  { href: "/oportunidade", message: "Cadastre seu primeiro ativo quando quiser" },
  { href: "/projetos", message: "Acompanhe aqui como seus ativos estão indo" },
];

/** Quanto do perfil ainda falta preencher pra conta funcionar direito na rede. */
function missingProfileFields(user: {
  phone?: string;
  company?: string;
  noCompany?: boolean;
  avatarUrl?: string;
}) {
  const missing: string[] = [];
  if (!user.phone?.trim()) missing.push("telefone");
  if (!user.company?.trim() && !user.noCompany) missing.push("empresa");
  if (!user.avatarUrl) missing.push("foto de perfil");
  return missing;
}

/**
 * Boas-vindas de quem acabou de entrar: acende os pontinhos da barra lateral uma única vez
 * e, enquanto o perfil estiver incompleto, mostra o aviso pedindo pra terminar o cadastro.
 * O ADM não passa por nada disso.
 */
export function WelcomeTour() {
  const { user } = useAuth();
  const { companies } = useData();
  const { push } = useNotifications();
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);

  const isAdmin = user?.role === "admin";

  // Acende as bolinhas uma vez por conta — não a cada login.
  useEffect(() => {
    if (!user || isAdmin) return;
    let seeded: string[] = [];
    try {
      seeded = JSON.parse(localStorage.getItem(SEEDED_KEY) ?? "[]");
    } catch {
      seeded = [];
    }
    if (seeded.includes(user.id)) return;
    for (const step of TOUR) {
      push(step.message, "system", `welcome-${user.id}-${step.href}`, step.href);
    }
    try {
      localStorage.setItem(SEEDED_KEY, JSON.stringify([...seeded, user.id]));
    } catch {
      /* localStorage indisponível — no pior caso os avisos voltam no próximo login */
    }
  }, [user, isAdmin, push]);

  const missing = useMemo(() => (user ? missingProfileFields(user) : []), [user]);

  if (!user || isAdmin || dismissed || missing.length === 0) return null;
  // Já está no perfil resolvendo? O aviso sai da frente.
  if (pathname === "/perfil") return null;

  const label =
    missing.length === 1
      ? `Falta informar seu ${missing[0]}`
      : `Faltam alguns dados: ${missing.slice(0, -1).join(", ")} e ${missing[missing.length - 1]}`;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6"
      >
        <div className="flex flex-col gap-3 rounded-2xl border border-lime/30 bg-lime/[0.07] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime text-lime-ink">
              <Sparkles className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[0.9rem] font-medium text-text">
                Termine de configurar seu perfil para usar o MOX por completo
              </p>
              <p className="mt-0.5 text-[0.8rem] text-muted">{label}.</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/perfil" className={cn(buttonCls("lime", "md"))}>
              Configurar agora <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              onClick={() => setDismissed(true)}
              className="grid h-8 w-8 place-items-center rounded-lg text-dim transition-colors hover:text-text"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
