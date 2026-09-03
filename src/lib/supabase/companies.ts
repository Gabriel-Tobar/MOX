import { getSupabase } from "@/lib/supabase/client";
import type { Company } from "@/lib/types";

/**
 * Persistência das empresas no Supabase.
 *
 * O resto do store vive no localStorage, que é por navegador: a empresa cadastrada numa
 * máquina não existia em nenhuma outra. Empresa é o cadastro que a rede inteira precisa
 * enxergar (é o que o ADM verifica, o que aparece no Mercado, o que liga uma conta a um
 * anúncio), então ela grava no banco de verdade.
 *
 * As políticas da tabela já dizem quem pode o quê: todo autenticado lê, só ADM escreve.
 * Um erro de escrita aqui não derruba a tela — o estado em memória segue válido e a
 * função devolve `false`, pra quem chamou avisar que não gravou.
 */

/** Linha snake_case da tabela → Company do app. */
function rowToCompany(row: Record<string, any>): Company {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    status: row.status,
    accountStatus: row.account_status,
    isNetworkAdmin: Boolean(row.is_network_admin),
    country: row.country ?? "",
    city: row.city ?? undefined,
    families: row.families ?? [],
    capacityTonYear: Number(row.capacity_ton_year ?? 0),
    accessGranted: Boolean(row.access_granted),
    contactName: row.contact_name ?? undefined,
    contactEmail: row.contact_email ?? undefined,
    rating: Number(row.rating ?? 0),
    dealsCount: Number(row.deals_count ?? 0),
    plan: row.plan,
    permissions: row.permissions ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Company (ou patch) → colunas snake_case. Só o que veio preenchido entra no update. */
function companyToRow(patch: Partial<Company>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (patch.id !== undefined) row.id = patch.id;
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.type !== undefined) row.type = patch.type;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.accountStatus !== undefined) row.account_status = patch.accountStatus;
  if (patch.isNetworkAdmin !== undefined) row.is_network_admin = patch.isNetworkAdmin;
  if (patch.country !== undefined) row.country = patch.country;
  if (patch.city !== undefined) row.city = patch.city;
  if (patch.families !== undefined) row.families = patch.families;
  if (patch.capacityTonYear !== undefined) row.capacity_ton_year = patch.capacityTonYear;
  if (patch.accessGranted !== undefined) row.access_granted = patch.accessGranted;
  if (patch.contactName !== undefined) row.contact_name = patch.contactName;
  if (patch.contactEmail !== undefined) row.contact_email = patch.contactEmail;
  if (patch.rating !== undefined) row.rating = patch.rating;
  if (patch.dealsCount !== undefined) row.deals_count = patch.dealsCount;
  if (patch.plan !== undefined) row.plan = patch.plan;
  if (patch.permissions !== undefined) row.permissions = patch.permissions;
  return row;
}

/** Todas as empresas do banco. `null` = sem Supabase configurado (modo demo). */
export async function fetchCompanies(): Promise<Company[] | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("companies")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[companies] leitura falhou:", error.message);
    return null;
  }
  return (data ?? []).map(rowToCompany);
}

/**
 * Grava a empresa no banco (insere ou atualiza pelo id).
 *
 * O id é gerado no app antes de chamar aqui, então o upsert serve pros dois casos e a
 * tela não precisa esperar o banco responder pra mostrar a empresa criada.
 */
export async function upsertCompany(company: Company): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.from("companies").upsert(companyToRow(company));
  if (error) {
    console.error("[companies] gravação falhou:", error.message);
    return false;
  }
  return true;
}

/** Atualiza campos de uma empresa existente. */
export async function patchCompany(id: string, patch: Partial<Company>): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const row = companyToRow(patch);
  if (Object.keys(row).length === 0) return true;
  const { error } = await sb.from("companies").update(row).eq("id", id);
  if (error) {
    console.error("[companies] atualização falhou:", error.message);
    return false;
  }
  return true;
}

/** Remove a empresa do banco. */
export async function removeCompany(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.from("companies").delete().eq("id", id);
  if (error) {
    console.error("[companies] exclusão falhou:", error.message);
    return false;
  }
  return true;
}
