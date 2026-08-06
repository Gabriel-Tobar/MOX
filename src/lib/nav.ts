import {
  Home,
  LayoutDashboard,
  PlusCircle,
  FolderKanban,
  Microscope,
  Building2,
  GitBranch,
  Archive,
  Store,
  ListTodo,
  CalendarClock,
  Heart,
  LifeBuoy,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Company, Role, ToolKey } from "@/lib/types";
import { PLAN_TOOLS } from "@/lib/meta";
import type { DictKey } from "@/lib/i18n/dictionaries";

export interface NavItem {
  href: string;
  labelKey: DictKey;
  sectionKey: DictKey;
  icon: LucideIcon;
  roles: Role[];
  /** Ignora o gate de plano/permissões (ex.: a própria página de Planos). */
  alwaysVisible?: boolean;
  /** Página exclusiva de vendedor — comprador enxerga no menu, mas com cadeado (tela de bloqueio). */
  sellerOnly?: boolean;
}

/** Páginas que exigem uma ferramenta específica liberada no plano/permissões da conta. */
const TOOL_PAGES: Partial<Record<ToolKey, string[]>> = {
  crm: ["/pipeline"],
};

/**
 * As páginas do sistema. `roles` define quem enxerga cada uma —
 * é o que diferencia o sistema do comprador, do vendedor e do ADM.
 * Início é a entrada de todos os papéis.
 */
export const navItems: NavItem[] = [
  {
    href: "/inicio",
    labelKey: "nav.home",
    sectionKey: "nav.section.operacao",
    icon: Home,
    roles: ["buyer", "seller", "admin"],
  },
  {
    href: "/dashboard",
    labelKey: "nav.dashboard",
    sectionKey: "nav.section.operacao",
    icon: LayoutDashboard,
    roles: ["buyer", "seller", "admin"],
  },
  {
    href: "/mercado",
    labelKey: "nav.marketplace",
    sectionKey: "nav.section.operacao",
    icon: Store,
    roles: ["buyer", "seller", "admin"],
  },
  {
    href: "/favoritos",
    labelKey: "nav.favorites",
    sectionKey: "nav.section.operacao",
    icon: Heart,
    roles: ["buyer", "seller", "admin"],
  },
  {
    href: "/oportunidade",
    labelKey: "nav.opportunity",
    sectionKey: "nav.section.operacao",
    icon: PlusCircle,
    roles: ["seller", "admin", "buyer"],
    sellerOnly: true,
  },
  {
    href: "/projetos",
    labelKey: "nav.projects",
    sectionKey: "nav.section.operacao",
    icon: FolderKanban,
    roles: ["buyer", "seller", "admin"],
  },
  {
    href: "/caracterizacao",
    labelKey: "nav.characterization",
    sectionKey: "nav.section.inteligencia",
    icon: Microscope,
    roles: ["buyer", "seller", "admin"],
  },
  {
    href: "/pipeline",
    labelKey: "nav.pipeline",
    sectionKey: "nav.section.rede",
    icon: GitBranch,
    roles: ["seller", "admin", "buyer"],
    sellerOnly: true,
  },
  {
    href: "/eventos",
    labelKey: "nav.events",
    sectionKey: "nav.section.rede",
    icon: CalendarClock,
    roles: ["seller", "admin", "buyer"],
    sellerOnly: true,
  },
  {
    href: "/encerramento",
    labelKey: "nav.closure",
    sectionKey: "nav.section.rede",
    icon: Archive,
    roles: ["seller", "admin", "buyer"],
    sellerOnly: true,
  },
  {
    href: "/empresas",
    labelKey: "nav.companies",
    sectionKey: "nav.section.administracao",
    icon: Building2,
    roles: ["admin"],
  },
  {
    href: "/tarefas",
    labelKey: "nav.tasks",
    sectionKey: "nav.section.administracao",
    icon: ListTodo,
    roles: ["admin"],
  },
  {
    href: "/suporte",
    labelKey: "nav.support",
    sectionKey: "nav.section.administracao",
    icon: LifeBuoy,
    roles: ["admin"],
  },
  {
    href: "/usuarios",
    labelKey: "nav.users",
    sectionKey: "nav.section.administracao",
    icon: Users,
    roles: ["admin"],
  },
];

export function navForRole(role: Role) {
  return navItems.filter((i) => i.roles.includes(role));
}

/** Ferramentas efetivamente liberadas para a conta: override manual do ADM > default do plano. */
export function toolsForCompany(company?: Company | null): ToolKey[] {
  if (!company) return ["crm", "ai", "metrics"]; // sem empresa vinculada (ex.: admin) — sem gate
  return company.permissions?.tools ?? PLAN_TOOLS[company.plan];
}

/**
 * Itens de nav visíveis pro papel + conta: parte de `navForRole` (não quebra quem já usa)
 * e filtra por `company.permissions.pages` (se setado) e pelas ferramentas do plano/override.
 */
export function navForAccount(role: Role, company?: Company | null): NavItem[] {
  const base = navForRole(role);
  if (!company) return base;
  const tools = toolsForCompany(company);
  const allowedPages = company.permissions?.pages;
  return base.filter((item) => {
    if (item.alwaysVisible) return true;
    if (allowedPages && !allowedPages.includes(item.href)) return false;
    const gatedTool = (Object.keys(TOOL_PAGES) as ToolKey[]).find((k) => TOOL_PAGES[k]?.includes(item.href));
    return !gatedTool || tools.includes(gatedTool);
  });
}
