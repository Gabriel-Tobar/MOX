"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Role, UserProfile, ProfileVisibility } from "@/lib/types";
import { getSupabase, supabaseEnabled } from "@/lib/supabase/client";
import { DEFAULT_POSITION } from "@/lib/meta";

type SupabaseClient = NonNullable<ReturnType<typeof getSupabase>>;

const SESSION_KEY = "elementos.session";
/** E-mails tratados como ADM — em modo real, o perfil no banco é promovido automaticamente ao entrar/cadastrar. */
const ADMIN_EMAILS = ["tobar.s.gabriell@gmail.com"];

export class AuthError extends Error {
  code: "email" | "password" | "name" | "credentials" | "code" | "generic";
  constructor(code: AuthError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

function isEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

/** Linha da tabela public.profiles (snake_case) → UserProfile (camelCase) do app. */
function rowToProfile(row: Record<string, any>): UserProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarUrl: row.avatar_url ?? undefined,
    role: row.role,
    enabledRoles: row.enabled_roles?.length ? row.enabled_roles : [row.role],
    companyId: row.company_id ?? undefined,
    company: row.company ?? undefined,
    interest: row.interest ?? undefined,
    noCompany: Boolean(row.no_company),
    onboarded: Boolean(row.onboarded),
    position: row.position ?? undefined,
    country: row.country ?? undefined,
    phone: row.phone ?? undefined,
    bio: row.bio ?? undefined,
    visibility: row.visibility ?? "public",
    status: row.status ?? "ativo",
    ratingAvg: Number(row.rating_avg ?? 0),
    ratingCount: Number(row.rating_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Patch parcial de UserProfile → colunas snake_case pra UPDATE em public.profiles. */
function profileToRow(patch: Partial<UserProfile>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;
  if (patch.role !== undefined) row.role = patch.role;
  if (patch.enabledRoles !== undefined) row.enabled_roles = patch.enabledRoles;
  if (patch.company !== undefined) row.company = patch.company;
  if (patch.companyId !== undefined) row.company_id = patch.companyId;
  if (patch.interest !== undefined) row.interest = patch.interest;
  if (patch.noCompany !== undefined) row.no_company = patch.noCompany;
  if (patch.onboarded !== undefined) row.onboarded = patch.onboarded;
  if (patch.position !== undefined) row.position = patch.position;
  if (patch.country !== undefined) row.country = patch.country;
  if (patch.phone !== undefined) row.phone = patch.phone;
  if (patch.bio !== undefined) row.bio = patch.bio;
  if (patch.visibility !== undefined) row.visibility = patch.visibility;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.ratingAvg !== undefined) row.rating_avg = patch.ratingAvg;
  if (patch.ratingCount !== undefined) row.rating_count = patch.ratingCount;
  return row;
}

/** Perfil guardado no navegador (modo demo) — null se não houver ou estiver corrompido. */
function readSavedProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

/** Modo demo (sem Supabase): fabrica um perfil só em memória/localStorage. */
function makeUser(opts: {
  name?: string;
  email: string;
  role: Role;
  company?: string;
  phone?: string;
}): UserProfile {
  const now = new Date().toISOString();
  const isAdmin = ADMIN_EMAILS.includes(opts.email.toLowerCase());
  const role: Role = isAdmin ? "admin" : opts.role;
  const enabled: Role[] = isAdmin
    ? ["admin", "buyer", "seller"]
    : role === "seller"
      ? ["buyer", "seller"]
      : ["buyer"];
  const name =
    opts.name ??
    opts.email
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    id: crypto.randomUUID(),
    name,
    email: opts.email.toLowerCase(),
    position: DEFAULT_POSITION,
    role,
    enabledRoles: enabled,
    company: opts.company,
    phone: opts.phone,
    country: "Brasil",
    visibility: "public" as ProfileVisibility,
    status: "ativo",
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Dados do cadastro que ficam guardados enquanto a pessoa digita o código do e-mail —
 * o perfil só é completado depois que o código confirma a conta.
 */
export interface PendingSignup {
  name: string;
  email: string;
  role: Role;
  company?: string;
  phone?: string;
}

/**
 * Resultado de `signUp`: ou a conta já entrou direto (modo demo / confirmação desligada),
 * ou o Supabase mandou um código de 6 dígitos por e-mail e estamos esperando ele.
 */
export type SignUpResult =
  | { status: "signed-in"; profile: UserProfile }
  | { status: "needs-code"; email: string };

/**
 * O que uma conta mostra pra rede. Quando `restricted` é true, o dono escolheu perfil
 * privado: sobram só a reputação e o histórico de negócios, que são públicos por princípio
 * (é o que sustenta a confiança na rede), sem nome de empresa, telefone ou bio.
 */
export interface PublicProfile {
  id: string;
  name: string;
  restricted: boolean;
  avatarUrl?: string;
  company?: string;
  position?: string;
  country?: string;
  bio?: string;
  ratingAvg: number;
  ratingCount: number;
  createdAt?: string;
}

interface AuthCtx {
  user: UserProfile | null;
  loading: boolean;
  supabaseEnabled: boolean;
  signIn: (email: string, password: string, role: Role) => Promise<UserProfile>;
  signUp: (data: {
    name: string;
    email: string;
    password: string;
    role: Role;
    company?: string;
    phone?: string;
  }) => Promise<SignUpResult>;
  /**
   * Confirma o cadastro com o código de 6 dígitos que chegou por e-mail e completa o
   * perfil com o que foi digitado no formulário. Só então a conta existe de verdade.
   */
  verifyEmailCode: (code: string, pending: PendingSignup) => Promise<UserProfile>;
  /** Manda outro código pro mesmo e-mail (quando o primeiro não chegou ou expirou). */
  resendEmailCode: (email: string) => Promise<void>;
  signInWithGoogle: (role: Role) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Salva o patch no perfil (local + banco). Resolve só depois que o banco confirmou. */
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  switchRole: (role: Role) => void;
  /** Simula uma avaliação recebida no perfil (demo: soma à média pública). */
  rateProfile: (stars: number) => void;
  /** Tenta virar ADM informando o e-mail de ADM cadastrado — só funciona se for o e-mail da própria conta logada. */
  claimAdmin: (email: string) => boolean;
  /**
   * Busca o perfil público de outra conta pelo id — é o que abre ao clicar no dono de um
   * ativo. Perfil privado volta com `restricted: true` e só os números públicos
   * (avaliação e negócios); o resto dos campos vem vazio, não escondido na tela.
   */
  getPublicProfile: (userId: string) => Promise<PublicProfile | null>;
  /**
   * Perfis que a busca global oferece pra abrir. Com Supabase, são as contas reais da
   * rede; em modo demo o banco não existe, então quem chama complementa com as pessoas
   * que aparecem nos próprios dados (donos de ativo, contatos de empresa).
   */
  listNetworkProfiles: () => Promise<PublicProfile[]>;
  /** ADM: lista todos os perfis cadastrados no banco (vazio em modo demo). */
  adminListUsers: () => Promise<UserProfile[]>;
  /** ADM: edita papel, status e dados de perfil de qualquer usuário pelo id. */
  adminUpdateUser: (userId: string, patch: Partial<UserProfile>) => Promise<void>;
  /** ADM: expulsa o usuário do sistema (apaga a conta de verdade, sem volta). */
  adminDeleteUser: (userId: string) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  /** Espelho do usuário atual pra callbacks assíncronos lerem sem virar dependência. */
  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;

  const persistLocal = useCallback((u: UserProfile | null) => {
    setUser(u);
    if (u) localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    else localStorage.removeItem(SESSION_KEY);
  }, []);

  /** Busca o perfil no Supabase e promove automaticamente e-mails da lista de ADM. */
  const loadProfile = useCallback(async (sb: SupabaseClient, authUser: { id: string; email?: string | null }) => {
    const { data, error } = await sb.from("profiles").select("*").eq("id", authUser.id).single();
    if (error || !data) return null;
    let profile = rowToProfile(data);
    const shouldBeAdmin = ADMIN_EMAILS.includes(profile.email.toLowerCase());
    if (shouldBeAdmin && profile.role !== "admin") {
      const patch: Partial<UserProfile> = {
        role: "admin",
        enabledRoles: Array.from(new Set<Role>([...profile.enabledRoles, "admin", "buyer", "seller"])),
      };
      const { data: updated } = await sb.from("profiles").update(profileToRow(patch)).eq("id", authUser.id).select().single();
      if (updated) profile = rowToProfile(updated);
    }
    return profile;
  }, []);

  // Modo demo: restaura sessão local. Modo real: hidrata a partir da sessão do Supabase e escuta mudanças.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (raw) setUser(JSON.parse(raw));
      } catch {
        /* ignora sessão corrompida */
      }
      setLoading(false);
      return;
    }

    let active = true;
    (async () => {
      const { data } = await sb.auth.getSession();
      if (data.session?.user) {
        const profile = await loadProfile(sb, data.session.user);
        if (active) persistLocal(profile);
      }
      if (active) setLoading(false);
    })();

    const { data: sub } = sb.auth.onAuthStateChange(async (_event, session) => {
      if (!session?.user) {
        persistLocal(null);
        return;
      }
      const profile = await loadProfile(sb, session.user);
      persistLocal(profile);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile, persistLocal]);

  const signIn = useCallback<AuthCtx["signIn"]>(
    async (email, password, role) => {
      if (!isEmail(email)) throw new AuthError("email");
      if (password.length < 6) throw new AuthError("password");

      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new AuthError("credentials", error.message);
        const profile = data.user ? await loadProfile(sb, data.user) : null;
        if (!profile) throw new AuthError("generic", "Não foi possível carregar seu perfil.");
        persistLocal(profile);
        return profile;
      }
      // Demo: retoma o perfil que já está salvo neste navegador, se for a mesma conta —
      // fabricar um novo a cada login zeraria o onboarding e ele voltaria toda vez.
      const saved = readSavedProfile();
      const u =
        saved && saved.email.toLowerCase() === email.trim().toLowerCase()
          ? saved
          : makeUser({ email, role });
      persistLocal(u);
      return u;
    },
    [loadProfile, persistLocal],
  );

  /**
   * Grava no perfil recém-criado o que a pessoa preencheu no formulário de cadastro.
   * Roda depois que existe sessão — seja porque a confirmação por e-mail está desligada,
   * seja porque o código de 6 dígitos acabou de validar a conta.
   */
  const completeSignupProfile = useCallback(
    async (sb: SupabaseClient, userId: string, data: PendingSignup) => {
      const isAdmin = ADMIN_EMAILS.includes(data.email.toLowerCase());
      const enabledRoles: Role[] = isAdmin
        ? ["admin", "buyer", "seller"]
        : data.role === "seller"
          ? ["buyer", "seller"]
          : ["buyer"];
      const patch: Partial<UserProfile> = {
        name: data.name.trim(),
        role: isAdmin ? "admin" : data.role,
        enabledRoles,
        // Cargo é atribuição do ADM: toda conta entra como "Comum".
        position: DEFAULT_POSITION,
        company: data.company?.trim() || undefined,
        phone: data.phone?.trim() || undefined,
      };
      const { data: updated, error } = await sb
        .from("profiles")
        .update(profileToRow(patch))
        .eq("id", userId)
        .select()
        .single();
      if (error || !updated) throw new AuthError("generic", error?.message);
      const profile = rowToProfile(updated);
      persistLocal(profile);
      return profile;
    },
    [persistLocal],
  );

  const signUp = useCallback<AuthCtx["signUp"]>(
    async ({ name, email, password, role, company, phone }) => {
      if (!name.trim()) throw new AuthError("name");
      if (!isEmail(email)) throw new AuthError("email");
      if (password.length < 6) throw new AuthError("password");

      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: name.trim() } } });
        if (error) throw new AuthError("generic", error.message);
        if (!data.user) throw new AuthError("generic", "Não foi possível criar a conta.");
        if (!data.session) {
          // Confirmação de e-mail ligada: o Supabase acabou de mandar o código de 6 dígitos.
          // Quem chamou abre a tela de código e volta aqui via `verifyEmailCode`.
          return { status: "needs-code", email: email.trim().toLowerCase() };
        }
        const profile = await completeSignupProfile(sb, data.user.id, { name, email, role, company, phone });
        return { status: "signed-in", profile };
      }
      // Demo: sem servidor pra mandar e-mail, o código é simulado na própria tela de cadastro.
      return { status: "needs-code", email: email.trim().toLowerCase() };
    },
    [completeSignupProfile],
  );

  const verifyEmailCode = useCallback<AuthCtx["verifyEmailCode"]>(
    async (code, pending) => {
      const token = code.replace(/D/g, "");
      if (token.length !== 6) throw new AuthError("code", "Digite os 6 dígitos do código.");

      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.auth.verifyOtp({
          email: pending.email,
          token,
          type: "signup",
        });
        if (error || !data.user) throw new AuthError("code", error?.message ?? "Código inválido ou expirado.");
        return completeSignupProfile(sb, data.user.id, pending);
      }
      // Demo: qualquer código de 6 dígitos passa — não há e-mail de verdade pra conferir.
      const u = makeUser(pending);
      persistLocal(u);
      return u;
    },
    [completeSignupProfile, persistLocal],
  );

  const resendEmailCode = useCallback<AuthCtx["resendEmailCode"]>(async (email) => {
    const sb = getSupabase();
    if (!sb) {
      await new Promise((r) => setTimeout(r, 600));
      return;
    }
    const { error } = await sb.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
    if (error) throw new AuthError("generic", error.message);
  }, []);

  const signInWithGoogle = useCallback<AuthCtx["signInWithGoogle"]>(
    async (role) => {
      const sb = getSupabase();
      if (sb) {
        await sb.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${location.origin}/` },
        });
        return;
      }
      // Demo: simula conta Google
      const u = makeUser({
        email: "voce@gmail.com",
        name: "Convidado Google",
        role,
      });
      persistLocal(u);
    },
    [persistLocal],
  );

  const resetPassword = useCallback<AuthCtx["resetPassword"]>(async (email) => {
    if (!isEmail(email)) throw new AuthError("email");
    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/login`,
      });
      if (error) throw new AuthError("generic", error.message);
      return;
    }
    // Demo: apenas simula o envio
    await new Promise((r) => setTimeout(r, 700));
  }, []);

  const signOut = useCallback<AuthCtx["signOut"]>(async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    persistLocal(null);
  }, [persistLocal]);

  const updateProfile = useCallback<AuthCtx["updateProfile"]>(
    async (patch) => {
      const id = userRef.current?.id ?? null;
      setUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch, updatedAt: new Date().toISOString() };
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        return next;
      });
      const sb = getSupabase();
      if (!sb || !id) return;
      const row = profileToRow(patch);
      if (Object.keys(row).length === 0) return;
      // Aguarda o banco de verdade: quem chama (ex.: o onboarding) precisa saber se gravou,
      // senão a pessoa "conclui" o formulário e ele volta no próximo login.
      const { error } = await sb.from("profiles").update(row).eq("id", id);
      if (error) throw new AuthError("generic", error.message);
    },
    [],
  );

  const switchRole = useCallback<AuthCtx["switchRole"]>((role) => {
    setUser((prev) => {
      if (!prev) return prev;
      if (!prev.enabledRoles.includes(role)) return prev;
      const next = { ...prev, role, updatedAt: new Date().toISOString() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      const sb = getSupabase();
      if (sb) sb.from("profiles").update(profileToRow({ role })).eq("id", prev.id).then(() => {});
      return next;
    });
  }, []);

  const rateProfile = useCallback<AuthCtx["rateProfile"]>((stars) => {
    setUser((prev) => {
      if (!prev) return prev;
      const count = (prev.ratingCount ?? 0) + 1;
      const avg = ((prev.ratingAvg ?? 0) * (prev.ratingCount ?? 0) + stars) / count;
      const next = { ...prev, ratingAvg: avg, ratingCount: count, updatedAt: new Date().toISOString() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      const sb = getSupabase();
      if (sb) sb.from("profiles").update(profileToRow({ ratingAvg: avg, ratingCount: count })).eq("id", prev.id).then(() => {});
      return next;
    });
  }, []);

  const claimAdmin = useCallback<AuthCtx["claimAdmin"]>((email) => {
    const target = email.trim().toLowerCase();
    if (!ADMIN_EMAILS.includes(target)) return false;
    let ok = false;
    setUser((prev) => {
      // Só promove a própria conta logada — nunca outra, mesmo acertando o e-mail de ADM.
      if (!prev || prev.email.toLowerCase() !== target) return prev;
      ok = true;
      const enabledRoles = Array.from(new Set<Role>([...prev.enabledRoles, "admin"]));
      const next = { ...prev, role: "admin" as Role, enabledRoles, updatedAt: new Date().toISOString() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      const sb = getSupabase();
      if (sb) {
        sb.from("profiles")
          .update(profileToRow({ role: "admin", enabledRoles }))
          .eq("id", prev.id)
          .then(() => {});
      }
      return next;
    });
    return ok;
  }, []);

  const getPublicProfile = useCallback<AuthCtx["getPublicProfile"]>(async (userId) => {
    const sb = getSupabase();
    if (!sb) {
      // Modo demo: o único perfil que existe de verdade é o de quem está logado.
      const me = userRef.current;
      if (!me || me.id !== userId) return null;
      return {
        id: me.id,
        name: me.name,
        restricted: me.visibility === "private",
        avatarUrl: me.avatarUrl,
        company: me.company,
        position: me.position,
        country: me.country,
        bio: me.bio,
        ratingAvg: me.ratingAvg ?? 0,
        ratingCount: me.ratingCount ?? 0,
        createdAt: me.createdAt,
      };
    }
    const { data, error } = await sb.from("profiles").select("*").eq("id", userId).single();
    if (error || !data) return null;
    const prof = rowToProfile(data);
    const restricted = prof.visibility === "private";
    return {
      id: prof.id,
      name: prof.name,
      restricted,
      // Perfil privado só entrega reputação e negócios — o resto nem sai daqui.
      avatarUrl: restricted ? undefined : prof.avatarUrl,
      company: restricted ? undefined : prof.company,
      position: restricted ? undefined : prof.position,
      country: restricted ? undefined : prof.country,
      bio: restricted ? undefined : prof.bio,
      ratingAvg: prof.ratingAvg ?? 0,
      ratingCount: prof.ratingCount ?? 0,
      createdAt: restricted ? undefined : prof.createdAt,
    };
  }, []);

  const listNetworkProfiles = useCallback<AuthCtx["listNetworkProfiles"]>(async () => {
    const sb = getSupabase();
    // Modo demo: a única conta que existe de fato é a de quem está logado.
    if (!sb) {
      const me = userRef.current;
      return me
        ? [{
            id: me.id,
            name: me.name,
            restricted: me.visibility === "private",
            avatarUrl: me.avatarUrl,
            company: me.company,
            position: me.position,
            country: me.country,
            bio: me.bio,
            ratingAvg: me.ratingAvg ?? 0,
            ratingCount: me.ratingCount ?? 0,
            createdAt: me.createdAt,
          }]
        : [];
    }
    const { data, error } = await sb.from("profiles").select("*").order("name");
    if (error || !data) return [];
    return data.map(rowToProfile).map((prof) => {
      const restricted = prof.visibility === "private";
      return {
        id: prof.id,
        name: prof.name,
        restricted,
        avatarUrl: restricted ? undefined : prof.avatarUrl,
        company: restricted ? undefined : prof.company,
        position: restricted ? undefined : prof.position,
        country: restricted ? undefined : prof.country,
        bio: restricted ? undefined : prof.bio,
        ratingAvg: prof.ratingAvg ?? 0,
        ratingCount: prof.ratingCount ?? 0,
        createdAt: restricted ? undefined : prof.createdAt,
      };
    });
  }, []);

  const adminListUsers = useCallback<AuthCtx["adminListUsers"]>(async () => {
    const sb = getSupabase();
    if (!sb) return [];
    const { data, error } = await sb.from("profiles").select("*").order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map(rowToProfile);
  }, []);

  const adminUpdateUser = useCallback<AuthCtx["adminUpdateUser"]>(async (userId, patch) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from("profiles").update(profileToRow(patch)).eq("id", userId);
    if (error) throw new AuthError("generic", error.message);
  }, []);

  const adminDeleteUser = useCallback<AuthCtx["adminDeleteUser"]>(async (userId) => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new AuthError("generic", "Sessão expirada.");
    const res = await fetch("/api/admin/delete-user", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new AuthError("generic", body.error ?? "Falha ao remover usuário.");
    }
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      loading,
      supabaseEnabled,
      signIn,
      signUp,
      verifyEmailCode,
      resendEmailCode,
      signInWithGoogle,
      resetPassword,
      signOut,
      updateProfile,
      switchRole,
      rateProfile,
      claimAdmin,
      getPublicProfile,
      listNetworkProfiles,
      adminListUsers,
      adminUpdateUser,
      adminDeleteUser,
    }),
    [
      user,
      loading,
      signIn,
      signUp,
      verifyEmailCode,
      resendEmailCode,
      signInWithGoogle,
      resetPassword,
      signOut,
      updateProfile,
      switchRole,
      rateProfile,
      claimAdmin,
      getPublicProfile,
      listNetworkProfiles,
      adminListUsers,
      adminUpdateUser,
      adminDeleteUser,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return c;
}
