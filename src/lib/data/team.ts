import type { CompanyClient, TeamMember } from "@/lib/types";

const ago = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();

/** Logins/usuários vinculados a cada conta — a "Equipe" mostrada em Banco das Empresas. */
export const teamMembers: TeamMember[] = [
  { id: "tm1", companyId: "c1", name: "Klaus Berger", email: "sourcing@aurubis.example", role: "Titular da conta", isOwner: true, createdAt: ago(60 * 900) },
  { id: "tm2", companyId: "c1", name: "Greta Hoffmann", email: "greta.hoffmann@aurubis.example", role: "Analista de Compras", createdAt: ago(60 * 400) },
  { id: "tm3", companyId: "c2", name: "Marina Alves", email: "compras@solarbr.example", role: "Titular da conta", isOwner: true, createdAt: ago(60 * 640) },
  { id: "tm4", companyId: "c2", name: "Diego Ramos", email: "diego.ramos@solarbr.example", role: "Comprador Júnior", createdAt: ago(60 * 200) },
  { id: "tm5", companyId: "c5", name: "Rafael Nunes", email: "ativos@ventosdosul.example", role: "Titular da conta", isOwner: true, createdAt: ago(60 * 300) },
];

/** Clientes de cada empresa (contatos externos ao MOX que a empresa atende/negocia). */
export const clients: CompanyClient[] = [
  { id: "cl1", companyId: "c1", name: "Nordkraft Recycling GmbH", email: "contato@nordkraft.example", phone: "+49 40 5551234", segment: "Sucateiro industrial", notes: "Fornece cabos e motores em grande volume, entregas mensais.", createdAt: ago(60 * 500) },
  { id: "cl2", companyId: "c1", name: "Baltic Metal Traders", email: "sales@balticmetal.example", phone: "+371 6 7001122", segment: "Trading de metais", notes: "Cliente recorrente, negocia em EUR.", createdAt: ago(60 * 220) },
  { id: "cl3", companyId: "c2", name: "Usina Sol do Vale", email: "operacoes@usinasolvale.example", phone: "+55 15 99887766", segment: "Geradora solar", notes: "Repotenciação de parques — principal fonte de módulos.", createdAt: ago(60 * 300) },
  { id: "cl4", companyId: "c5", name: "Parque Eólico Serra Alta", email: "manutencao@serraalta.example", phone: "+55 51 98765432", segment: "Geradora eólica", notes: "Pás e componentes de repowering.", createdAt: ago(60 * 150) },
];
