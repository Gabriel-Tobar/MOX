import type { AdminTask } from "@/lib/types";

const ago = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();
const inMins = (mins: number) => new Date(Date.now() + mins * 60000).toISOString();

export const tasks: AdminTask[] = [
  {
    id: "tk1",
    title: "Revisar contas pendentes de aprovação",
    description: "Conferir cadastros novos em Banco das Empresas e aprovar ou rejeitar.",
    assignee: "Ana Costa",
    status: "aberta",
    dueAt: inMins(60 * 24),
    createdAt: ago(60 * 6),
    updatedAt: ago(60 * 6),
  },
  {
    id: "tk2",
    title: "Revisar permissões por conta",
    description: "Conferir se as páginas e ferramentas liberadas por conta em Banco das Empresas batem com o plano de cada uma.",
    assignee: "Gabriel Tobar",
    status: "em_andamento",
    dueAt: inMins(60 * 48),
    createdAt: ago(60 * 30),
    updatedAt: ago(60 * 4),
  },
  {
    id: "tk3",
    title: "Configurar canal de suporte para contas inativas",
    description: "Ligar o CTA 'falar com o suporte' a um canal real (chat interno/e-mail).",
    assignee: "Bruno Lima",
    status: "aberta",
    createdAt: ago(60 * 20),
    updatedAt: ago(60 * 20),
  },
  {
    id: "tk4",
    title: "Migrar schema Supabase com os novos campos",
    description: "account_status, plan, permissions e companyId ainda não existem em supabase/schema.sql.",
    assignee: "Gabriel Tobar",
    status: "concluida",
    createdAt: ago(60 * 24 * 5),
    updatedAt: ago(60 * 24 * 1),
  },
];
