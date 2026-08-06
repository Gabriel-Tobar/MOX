"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { LogOut } from "lucide-react";
import { Mark } from "@/components/brand";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/** Tela cheia exibida enquanto o pedido de virar vendedor aguarda aprovação do ADM. */
export function SellerWaitingScreen() {
  const { t } = useI18n();
  const { signOut } = useAuth();
  const router = useRouter();

  async function tryAnotherLogin() {
    await signOut();
    router.replace("/login");
  }

  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4">
      <div className="flex flex-col items-center text-center">
        <div className="relative grid h-24 w-24 place-items-center">
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-lime/25 border-t-lime-soft"
            animate={{ rotate: 360 }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
          />
          <motion.span
            className="absolute inset-3 rounded-full border border-lime/15"
            animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.2, 0.6] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          />
          <Mark className="h-9 w-9" />
        </div>

        <h2 className="display mt-7 text-[1.5rem] uppercase tracking-wide text-text sm:text-[1.7rem]">
          {t("seller.waiting.title")}
        </h2>
        <p className="mt-2.5 max-w-sm text-[0.9rem] leading-relaxed text-muted">
          {t("seller.waiting.desc")}
        </p>

        <div className="mt-6 flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-lime-soft"
              animate={{ opacity: [0.25, 1, 0.25] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
            />
          ))}
        </div>

        <button
          onClick={tryAnotherLogin}
          className="mt-8 inline-flex items-center gap-2 text-[0.8rem] text-dim underline-offset-4 transition-colors hover:text-muted hover:underline"
        >
          <LogOut className="h-3.5 w-3.5" /> {t("seller.waiting.tryAnother")}
        </button>
      </div>
    </div>
  );
}
