import type { SystemBanner } from "@/lib/types";

const ago = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();

export const banners: SystemBanner[] = [
  {
    id: "bn1",
    title: "MOX V1 está no ar",
    description: "Nova identidade visual, painéis dedicados por perfil e muito mais chegando nas próximas versões.",
    imageUrl: "/banners/mox-v1.svg",
    accent: "lime",
    placement: "inicio",
    createdAt: ago(60 * 24 * 2),
    updatedAt: ago(60 * 24 * 2),
  },
  {
    id: "bn3",
    title: "O mercado de ativos industriais em fim de vida",
    description: "Busque, filtre e conecte-se aos materiais e empresas certos, tudo num só lugar.",
    imageUrl: "/banners/mox-reciclagem.svg",
    accent: "lime",
    placement: "mercado",
    createdAt: ago(60 * 24 * 1),
    updatedAt: ago(60 * 24 * 1),
  },
];
