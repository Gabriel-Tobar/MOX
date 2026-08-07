import { createClient } from "@supabase/supabase-js";

/**
 * Remove um usuário do sistema de verdade (apaga da auth do Supabase; o perfil
 * em public.profiles cai junto por ON DELETE CASCADE).
 *
 * Só roda no servidor porque precisa da chave secreta (service role), que ignora
 * o RLS e NUNCA pode ir para o navegador. Antes de apagar, confere que quem está
 * chamando é mesmo um ADM — o token do chamador vem no header Authorization.
 */
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;

  if (!url || !anon || !secret) {
    return Response.json({ error: "Backend não configurado (falta SUPABASE_SECRET_KEY)." }, { status: 500 });
  }

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "Não autenticado." }, { status: 401 });

  let userId: string;
  try {
    ({ userId } = await req.json());
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }
  if (!userId) return Response.json({ error: "userId é obrigatório." }, { status: 400 });

  // 1) Quem está chamando?
  const caller = createClient(url, anon);
  const { data: authData, error: authErr } = await caller.auth.getUser(token);
  if (authErr || !authData.user) return Response.json({ error: "Sessão inválida." }, { status: 401 });

  // 2) Ele é ADM? (consulta com a chave secreta pra não depender de RLS)
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const { data: profile } = await admin.from("profiles").select("role").eq("id", authData.user.id).single();
  if (profile?.role !== "admin") return Response.json({ error: "Só um ADM pode remover usuários." }, { status: 403 });

  // 3) Ninguém se remove sozinho — evita o ADM se trancar fora do sistema.
  if (userId === authData.user.id) {
    return Response.json({ error: "Você não pode remover a própria conta." }, { status: 400 });
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
