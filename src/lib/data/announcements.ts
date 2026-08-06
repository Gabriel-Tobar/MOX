import type { ChangelogEntry, HelpTopic, SystemNotice } from "@/lib/types";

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
    message: "Ambiente em modo demonstração — os dados exibidos são fictícios e reiniciam a qualquer momento.",
  },
  {
    id: "sn2",
    level: "info",
    message: "Próxima janela de manutenção programada: nenhuma no momento.",
  },
];

export const helpTopics: HelpTopic[] = [
  {
    id: "ht1",
    icon: "book",
    title: "Como funciona o fluxo",
    description: "Nova oportunidade → Caracterização → Mapeamento de compradores → Negociação → Fechamento.",
  },
  {
    id: "ht2",
    icon: "shield",
    title: "Segurança e dados",
    description: "Veja a Política de Privacidade em Configurações para entender o que é coletado e como é protegido.",
  },
  {
    id: "ht3",
    icon: "message-circle",
    title: "Dúvidas frequentes",
    description: "Perguntas comuns sobre o sistema estão reunidas em Configurações → FAQ.",
  },
  {
    id: "ht4",
    icon: "life-buoy",
    title: "Precisa de ajuda?",
    description: "Fale com o time MOX pelos canais de suporte cadastrados na sua conta.",
  },
];
