import type { ChangelogEntry, SystemNotice } from "@/lib/types";

/** Datas relativas a "agora" para os timestamps parecerem vivos (mesmo padrão de seed.ts). */
const ago = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();

export const changelog: ChangelogEntry[] = [
  {
    id: "cl1",
    version: "V1.0",
    at: ago(60 * 24 * 3),
    title: "Lançamento do MOX",
    description: "Nova identidade visual e experiências dedicadas para Comprador, Vendedor e Administração.",
  },
  {
    id: "cl2",
    version: "V1.0",
    at: ago(60 * 24 * 10),
    title: "Pipeline comercial",
    description: "Novo módulo de acompanhamento de negociações, do primeiro contato ao fechamento.",
  },
  {
    id: "cl3",
    version: "V1.0",
    at: ago(60 * 24 * 21),
    title: "Caracterização técnica",
    description: "Inteligência de mercado por família de material: preço de referência, teor recuperável e compradores mapeados.",
  },
];

export const systemNotices: SystemNotice[] = [
  {
    id: "sn1",
    level: "warning",
    message: "Ambiente em modo demonstração: os dados exibidos são fictícios e reiniciam a qualquer momento.",
  },
  {
    id: "sn2",
    level: "info",
    message: "Próxima janela de manutenção programada: nenhuma no momento.",
  },
];

