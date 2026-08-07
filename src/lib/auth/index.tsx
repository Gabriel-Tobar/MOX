"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Role, UserProfile, ProfileVisibility } from "@/lib/types";
import { getSupabase, supabaseEnabled } from "@/lib/supabase/client";

type SupabaseClient = NonNullable<ReturnType<typeof getSupabase>>;

const SESSION_KEY = "elementos.session";
/** E-mails tratados como ADM — em modo real, o perfil no banco é promovido automaticamente ao entrar/cadastrar. */
const ADMIN_EMAILS = ["tobar.s.gabriell@gmail.com"];

export class AuthError extends Error {
  code: "email" | "password" | "name" | "credentials" | "generic";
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
    company: row.company ?? undefined,
    position: row.position ?? undefined,
    country: row.country ?? undefined,
    phone: row.phone ?? undefined,
    bio: row.bio ?? undefined,
    visibility: row.visibility ?? "public",
    sellerVerified: Boolean(row.seller_verified),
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
  if (patch.position !== undefined) row.position = patch.position;
  if (patch.country !== undefined) row.country = patch.country;
  if (patch.phone !== undefined) row.phone = patch.phone;
  if (patch.bio !== undefined) row.bio = patch.bio;
  if (patch.visibility !== undefined) row.visibility = patch.visibility;
  if (patch.sellerVerified !== undefined) row.seller_verified = patch.sellerVerified;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.ratingAvg !== undefined) row.rating_avg = patch.ratingAvg;
  if (patch.ratingCount !== undefined) row.rating_count = patch.ratingCount;
  return row;
}

/** Modo demo (sem Supabase): fabrica um perfil só em memória/localStorage. */
function makeUser(opts: {
  name?: string;
  email: string;
  role: Role;
  company?: string;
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
    role,
    enabledRoles: enabled,
    company: opts.company,
    country: "Brasil",
    visibility: "public" as ProfileVisibility,
    sellerVerified: isAdmin,
    status: "ativo",
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now,
  };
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
  }) => Promise<UserProfile>;
  signInWithGoogle: (role: Role) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => void;
  switchRole: (role: Role) => void;
  verifySeller: () => void;
  /** Simula uma avaliação recebida no perfil (demo: soma à média pública). */
  rateProfile: (stars: number) => void;
  /** Tenta virar ADM informando o e-mail de ADM cadastrado — só funciona se for o e-mail da própria conta logada. */
  claimAdmin: (email: string) => boolean;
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
        sellerVerified: true,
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
      // Demo: cria/retoma perfil local.
      const u = makeUser({ email, role });
      persistLocal(u);
      return u;
    },
    [loadProfile, persistLocal],
  );

  const signUp = useCallback<AuthCtx["signUp"]>(
    async ({ name, email, password, role, company }) => {
      if (!name.trim()) throw new AuthError("name");
      if (!isEmail(email)) throw new AuthError("email");
      if (password.length < 6) throw new AuthError("password");

      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: name.trim() } } });
        if (error) throw new AuthError("generic", error.message);
        if (!data.user || !data.session) {
          // Confirmação de e-mail habilitada no projeto — sem sessão ainda pra completar o perfil.
          throw new AuthError("generic", "Cadastro criado! Confira seu e-mail pra confirmar a conta antes de entrar.");
        }
        const isAdmin = ADMIN_EMAILS.includes(email.toLowerCase());
        const enabledRoles: Role[] = isAdmin ? ["admin", "buyer", "seller"] : role === "seller" ? ["buyer", "seller"] : ["buyer"];
        const patch: Partial<UserProfile> = {
          name: name.trim(),
          role: isAdmin ? "admin" : role,
          enabledRoles,
          company: company?.trim() || undefined,
          sellerVerified: isAdmin,
        };
        const { data: updated, error: updErr } = await sb
          .from("profiles")
          .update(profileToRow(patch))
          .eq("id", data.user.id)
          .select()
          .single();
        if (updErr || !updated) throw new AuthError("generic", updErr?.message);
        const profile = rowToProfile(updated);
        persistLocal(profile);
        return profile;
      }
      const u = makeUser({ name, email, role, company });
      persistLocal(u);
      return u;
    },
    [persistLocal],
  );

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
    (patch) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch, updatedAt: new Date().toISOString() };
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        const sb = getSupabase();
        if (sb) sb.from("profiles").update(profileToRow(patch)).eq("id", prev.id).then(() => {});
        return next;
      });
    },
    [],
  );

  const switchRole = useCallback<AuthCtx["switchRole"]>((role) => {
    setUser((prev) => {
      if (!prev) return prev;
      if (!prev.enabledRoles.includes(role)) return prev;
      if (role === "seller" && !prev.sellerVerified) return prev;
      const next = { ...prev, role, updatedAt: new Date().toISOString() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      const sb = getSupabase();
      if (sb) sb.from("profiles").update(profileToRow({ role })).eq("id", prev.id).then(() => {});
      return next;
    });
  }, []);

  const verifySeller = useCallback<AuthCtx["verifySeller"]>(() => {
    setUser((prev) => {
      if (!prev) return prev;
      const enabledRoles = Array.from(new Set<Role>([...prev.enabledRoles, "seller"]));
      const next = {
        ...prev,
        sellerVerified: true,
        enabledRoles,
        role: "seller" as Role,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      const sb = getSupabase();
      if (sb) {
        sb.from("profiles")
          .update(profileToRow({ sellerVerified: true, enabledRoles, role: "seller" }))
          .eq("id", prev.id)
          .then(() => {});
      }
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
      const next = { ...prev, role: "admin" as Role, enabledRoles, sellerVerified: true, updatedAt: new Date().toISOString() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      const sb = getSupabase();
      if (sb) {
        sb.from("profiles")
          .update(profileToRow({ role: "admin", enabledRoles, sellerVerified: true }))
          .eq("id", prev.id)
          .then(() => {});
      }
      return next;
    });
    return ok;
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
      signInWithGoogle,
      resetPassword,
      signOut,
      updateProfile,
      switchRole,
      verifySeller,
      rateProfile,
      claimAdmin,
      adminListUsers,
      adminUpdateUser,
      adminDeleteUser,
    }),
    [
      user,
      loading,
      signIn,
      signUp,
      signInWithGoogle,
      resetPassword,
      signOut,
      updateProfile,
      switchRole,
      verifySeller,
      rateProfile,
      claimAdmin,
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
