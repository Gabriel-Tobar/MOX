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

const SESSION_KEY = "elementos.session";
/** E-mails tratados como ADM no modo demo (ADM não é acessível por link comum). */
const ADMIN_EMAILS = ["admin@elementos.com", "adm@elementos.com"];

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
  /** Tenta virar ADM informando o e-mail de ADM cadastrado. Retorna false se o e-mail não for de ADM. */
  claimAdmin: (email: string) => boolean;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const persist = useCallback((u: UserProfile | null) => {
    setUser(u);
    if (u) localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    else localStorage.removeItem(SESSION_KEY);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) setUser(JSON.parse(raw));
    } catch {
      /* ignora sessão corrompida */
    }
    setLoading(false);
  }, []);

  const signIn = useCallback<AuthCtx["signIn"]>(
    async (email, password, role) => {
      if (!isEmail(email)) throw new AuthError("email");
      if (password.length < 6) throw new AuthError("password");

      const sb = getSupabase();
      if (sb) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new AuthError("credentials", error.message);
      }
      // Demo (ou fallback): cria/retoma perfil local
      const u = makeUser({ email, role });
      persist(u);
      return u;
    },
    [persist],
  );

  const signUp = useCallback<AuthCtx["signUp"]>(
    async ({ name, email, password, role, company }) => {
      if (!name.trim()) throw new AuthError("name");
      if (!isEmail(email)) throw new AuthError("email");
      if (password.length < 6) throw new AuthError("password");

      const sb = getSupabase();
      if (sb) {
        const { error } = await sb.auth.signUp({ email, password });
        if (error) throw new AuthError("generic", error.message);
      }
      const u = makeUser({ name, email, role, company });
      persist(u);
      return u;
    },
    [persist],
  );

  const signInWithGoogle = useCallback<AuthCtx["signInWithGoogle"]>(
    async (role) => {
      const sb = getSupabase();
      if (sb) {
        await sb.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${location.origin}/dashboard` },
        });
        return;
      }
      // Demo: simula conta Google
      const u = makeUser({
        email: "voce@gmail.com",
        name: "Convidado Google",
        role,
      });
      persist(u);
    },
    [persist],
  );

  const resetPassword = useCallback<AuthCtx["resetPassword"]>(async (email) => {
    if (!isEmail(email)) throw new AuthError("email");
    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/login`,
      });
      if (error) throw new AuthError("generic", error.message);
    }
    // Demo: apenas simula o envio
    await new Promise((r) => setTimeout(r, 700));
  }, []);

  const signOut = useCallback<AuthCtx["signOut"]>(async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    persist(null);
  }, [persist]);

  const updateProfile = useCallback<AuthCtx["updateProfile"]>(
    (patch) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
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
      return next;
    });
  }, []);

  const verifySeller = useCallback<AuthCtx["verifySeller"]>(() => {
    setUser((prev) => {
      if (!prev) return prev;
      const enabledRoles = Array.from(
        new Set<Role>([...prev.enabledRoles, "seller"]),
      );
      const next = {
        ...prev,
        sellerVerified: true,
        enabledRoles,
        role: "seller" as Role,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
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
      return next;
    });
  }, []);

  const claimAdmin = useCallback<AuthCtx["claimAdmin"]>((email) => {
    if (!ADMIN_EMAILS.includes(email.trim().toLowerCase())) return false;
    setUser((prev) => {
      if (!prev) return prev;
      const enabledRoles = Array.from(new Set<Role>([...prev.enabledRoles, "admin"]));
      const next = { ...prev, role: "admin" as Role, enabledRoles, updatedAt: new Date().toISOString() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      return next;
    });
    return true;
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
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return c;
}
