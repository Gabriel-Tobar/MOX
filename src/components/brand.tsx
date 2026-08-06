"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/** Marca MOX — dois chevrons cruzados formando o X (fluxo de oferta e demanda). */
export function Mark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`mox-${id}`} x1="4" y1="26" x2="28" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E8F73" />
          <stop offset="100%" stopColor="#37E0B4" />
        </linearGradient>
      </defs>
      {/* chevron ascendente — teal */}
      <path
        d="M26.62 5.68 26.13 10.39 8.13 26.39 9.36 21.01 3.87 21.61 21.87 5.61Z"
        fill={`url(#mox-${id})`}
      />
      {/* chevron descendente — cor do texto */}
      <path
        d="M26.62 26.33 21.87 26.39 3.87 10.39 9.36 10.99 8.13 5.61 26.13 21.61Z"
        fill="rgb(var(--text))"
      />
    </svg>
  );
}

const brandDims = { sm: "h-5 w-5", md: "h-6 w-6", lg: "h-9 w-9" } as const;
const brandTxt = { sm: "text-base", md: "text-lg", lg: "text-3xl" } as const;
const brandPad = { sm: "pl-[30px]", md: "pl-[34px]", lg: "pl-[46px]" } as const;

export function Brand({
  className,
  size = "md",
  subtitle = false,
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  subtitle?: boolean;
}) {
  return (
    <span className={cn("inline-flex flex-col", className)}>
      <span className="inline-flex items-center gap-2.5">
        <Mark className={brandDims[size]} />
        <span className={cn("display font-semibold tracking-tight", brandTxt[size])}>
          MO
          <span className="bg-gradient-to-br from-[#37E0B4] to-[#0E8F73] bg-clip-text text-transparent">
            X
          </span>
        </span>
      </span>
      {subtitle && (
        <span className={cn("mt-1 text-[0.62rem] font-medium uppercase tracking-[0.22em] text-muted", brandPad[size])}>
          Material <span className="text-lime-soft">Opportunity</span> Exchange
        </span>
      )}
    </span>
  );
}
