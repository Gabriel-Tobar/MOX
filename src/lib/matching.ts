import type { Company, MaterialFamily } from "@/lib/types";

/**
 * Motor de matching (blueprint V3 — "Sugestão automática de compradores").
 * Regra determinística: família compatível > status verificado > reputação > capacidade.
 * Não é um modelo de IA — é o algoritmo de ranking que sustenta o "mapeamento
 * de compradores" descrito no fluxo principal do MOX.
 */
export function rankBuyers(
  companies: Company[],
  family: MaterialFamily,
  topN = 3,
): Company[] {
  return companies
    .filter((c) => c.families.includes(family) && c.status !== "suspensa")
    .sort((a, b) => {
      const verified = Number(b.status === "verificada") - Number(a.status === "verificada");
      if (verified !== 0) return verified;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return b.capacityTonYear - a.capacityTonYear;
    })
    .slice(0, topN);
}
