import type { MaterialFamily } from "@/lib/types";

/**
 * Classificação automática de materiais (blueprint V3).
 * Detecta a família do ativo a partir de palavras-chave no título/descrição —
 * uma classificação determinística e transparente, não uma IA de fato.
 */
const KEYWORDS: [MaterialFamily, RegExp][] = [
  ["solar", /solar|fotovolta|painel|m[óo]dulo fv|silício/i],
  ["eolica", /e[óo]lic|aerogerador|turbina|p[áa] (de )?rotor|repowering/i],
  ["transformadores", /transformador|subesta[cç][ãa]o|[óo]leo isolante/i],
  ["motores", /motor|gerador el[ée]trico|frota/i],
  ["baterias", /bateria|l[íi]tio|bess|chumbo[- ]?[áa]cido|n[íi]quel/i],
  ["terrasraras", /[íi]m[ãa]|terras? raras|ndfeb|neod[íi]mio|dispr[óo]sio/i],
  ["cabos", /cabo|cobre|fio el[ée]trico|sucata nobre/i],
  ["planta", /planta industrial|linha (de )?produ[cç][ãa]o|equipamento(s)? de planta|desmobiliza/i],
];

/** Retorna a família detectada por palavra-chave, ou null se nada bater. */
export function detectFamily(text: string): MaterialFamily | null {
  const clean = text.trim();
  if (clean.length < 4) return null;
  for (const [family, re] of KEYWORDS) {
    if (re.test(clean)) return family;
  }
  return null;
}
