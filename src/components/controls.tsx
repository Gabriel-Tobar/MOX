"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Alterna escuro/claro com animação suave. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = !mounted || theme !== "light";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label="Alternar tema"
      className={cn(
        "grid h-9 w-9 place-items-center rounded-xl border border-line-2 bg-surface-2 text-muted transition-colors hover:text-lime-soft hover:border-lime/40",
        className,
      )}
    >
      {isDark ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
    </button>
  );
}

/** Alterna PT/EN. */
export function LangToggle({ className }: { className?: string }) {
  const { lang, setLang } = useI18n();
  return (
    <div
      className={cn(
        "flex items-center gap-0.5 rounded-xl border border-line-2 bg-surface-2 p-0.5",
        className,
      )}
    >
      {(["pt", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          className={cn(
            "rounded-lg px-2.5 py-1 text-[0.72rem] font-semibold uppercase tracking-wide transition-colors",
            lang === l
              ? "bg-lime text-lime-ink"
              : "text-dim hover:text-text",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
