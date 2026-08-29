import type { UserProfile } from "@/lib/types";

/**
 * O que a conta precisa ter preenchido pra negociar de verdade na rede. Entrar e olhar
 * o sistema não exige nada disso — mas abrir um ativo ou anunciar o seu, sim: do outro
 * lado tem gente decidindo com quem falar, e ninguém negocia com um cadastro vazio.
 */
export interface ProfileRequirement {
  key: "name" | "phone" | "company";
  label: string;
  /** Como a pessoa resolve isso, em uma frase. */
  hint: string;
}

const ALL: ProfileRequirement[] = [
  { key: "name", label: "Nome completo", hint: "É como a rede vai te identificar." },
  { key: "phone", label: "Telefone", hint: "É por onde o outro lado entra em contato." },
  {
    key: "company",
    label: "Empresa",
    hint: 'Informe sua empresa ou marque "Não tenho empresa" no perfil.',
  },
];

/**
 * Lista o que ainda falta no perfil. Vazio = a conta pode abrir e anunciar ativos.
 *
 * "Empresa" é satisfeita de duas formas: informando a empresa ou declarando que não tem
 * (`noCompany`) — quem opera como pessoa física não fica travado por isso.
 */
export function missingProfileRequirements(user: UserProfile | null): ProfileRequirement[] {
  if (!user) return ALL;
  // ADM não passa por essa checagem: quem administra a rede não precisa se cadastrar nela.
  if (user.role === "admin") return [];

  return ALL.filter((req) => {
    if (req.key === "name") return !user.name?.trim();
    if (req.key === "phone") return !user.phone?.trim();
    return !user.company?.trim() && !user.noCompany;
  });
}

/** Atalho: a conta já pode abrir ativos e anunciar? */
export function canTradeAssets(user: UserProfile | null): boolean {
  return missingProfileRequirements(user).length === 0;
}
