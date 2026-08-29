"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check, Lock, UserCog, X } from "lucide-react";
import { buttonCls } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { missingProfileRequirements } from "@/lib/profile-gate";
import { cn } from "@/lib/utils";

/**
 * Tela mostrada no lugar do conteúdo quando a conta ainda não pode negociar: entrar e
 * olhar o sistema é livre, mas abrir um ativo ou anunciar o seu exige o cadastro
 * completo — do outro lado tem gente decidindo com quem falar.
 */
export function ProfileRequiredScreen({ action }: { action: "abrir" | "anunciar" }) {
  const { user } = useAuth();
  const missing = missingProfileRequirements(user);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-amber-500/10 text-amber-300">
        <UserCog className="h-7 w-7" />
      </span>
      <h2 className="display mt-5 text-2xl text-text">Complete seu perfil primeiro</h2>
      <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">
        {action === "abrir"
          ? "Para ver os detalhes de um ativo e falar com quem anunciou, a MOX precisa saber quem é você."
          : "Para anunciar um ativo na rede, a MOX precisa saber quem é você."}
      </p>

      <ul className="mt-5 w-full space-y-2 text-left">
        {missing.map((req) => (
          <li key={req.key} className="flex items-start gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-amber-400/40 text-amber-300">
              <X className="h-3 w-3" />
            </span>
            <span>
              <span className="block text-[0.86rem] font-medium text-text">{req.label}</span>
              <span className="block text-[0.76rem] leading-snug text-dim">{req.hint}</span>
            </span>
          </li>
        ))}
      </ul>

      <Link href="/perfil" className={cn(buttonCls("lime", "lg"), "mt-6 w-full justify-center")}>
        Completar perfil <ArrowRight className="h-4 w-4" />
      </Link>
      <Link href="/mercado" className="mt-3 text-[0.82rem] text-muted transition-colors hover:text-lime-soft">
        Voltar ao Mercado
      </Link>
    </div>
  );
}

/**
 * Aviso compacto pra usar dentro de listas e cards — mesma regra da tela cheia, mas sem
 * tomar a página inteira.
 */
export function ProfileRequiredNotice({ message }: { message: string }) {
  const { user } = useAuth();
  const missing = missingProfileRequirements(user);
  if (missing.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-3.5 flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-300">
          <Lock className="h-[18px] w-[18px]" />
        </span>
        <div>
          <p className="text-[0.88rem] font-medium text-text">{message}</p>
          <p className="mt-0.5 text-[0.78rem] text-muted">
            Falta {missing.map((m) => m.label.toLowerCase()).join(", ")}.
          </p>
        </div>
      </div>
      <Link href="/perfil" className={cn(buttonCls("lime", "md"), "shrink-0")}>
        Completar perfil <ArrowRight className="h-4 w-4" />
      </Link>
    </motion.div>
  );
}

/** Selo verde de "tudo certo" — usado no perfil, quando não falta mais nada. */
export function ProfileCompleteBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-pill border border-lime/30 bg-lime/10 px-3 py-1 text-[0.76rem] font-medium text-lime-soft">
      <Check className="h-3.5 w-3.5" /> Perfil completo — você já pode negociar
    </span>
  );
}
