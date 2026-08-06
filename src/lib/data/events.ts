import type { AdminEvent } from "@/lib/types";

const ago = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();
const inMins = (mins: number) => new Date(Date.now() + mins * 60000).toISOString();

export const events: AdminEvent[] = [
  {
    id: "ev1",
    title: "Reunião de aprovação de contas pendentes",
    description: "Revisar as 2 contas em Pendente e decidir aprovação/rejeição.",
    type: "reuniao",
    attendees: ["Gabriel Tobar", "Ana Costa"],
    startAt: inMins(60 * 5),
    endAt: inMins(60 * 6),
    createdAt: ago(60 * 20),
    updatedAt: ago(60 * 20),
  },
  {
    id: "ev2",
    title: "Alinhamento comercial — funil de vendedores",
    description: "Revisão do Pipeline Comercial e prioridades da semana.",
    type: "reuniao",
    attendees: ["Gabriel Tobar", "Bruno Lima"],
    startAt: inMins(60 * 24 * 2),
    endAt: inMins(60 * 24 * 2 + 60),
    createdAt: ago(60 * 40),
    updatedAt: ago(60 * 40),
  },
  {
    id: "ev3",
    title: "Webinar MOX — inteligência de mercado de sucata",
    description: "Evento aberto à rede, apresentando os dados de Caracterização do trimestre.",
    type: "evento",
    attendees: ["Gabriel Tobar"],
    startAt: inMins(60 * 24 * 6),
    createdAt: ago(60 * 24 * 3),
    updatedAt: ago(60 * 24 * 1),
  },
  {
    id: "ev4",
    title: "Retrospectiva do mês — Banco das Empresas",
    description: "Revisar contas expulsas, novas aprovações e ajustes de permissões do mês.",
    type: "reuniao",
    attendees: ["Gabriel Tobar", "Ana Costa", "Bruno Lima"],
    startAt: ago(60 * 24 * 2),
    endAt: ago(60 * 24 * 2 - 60),
    createdAt: ago(60 * 24 * 10),
    updatedAt: ago(60 * 24 * 10),
  },
];
