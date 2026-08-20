"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type NotificationKind = "move" | "create" | "delete" | "overdue" | "system" | "event" | "admin";

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  message: string;
  read: boolean;
  at: string;
  /** referência (ex: id do deal) — usada para não duplicar avisos automáticos. */
  refId?: string;
  /**
   * Página a que o aviso pertence (ex.: "/mercado"). É o que faz o item brilhar na barra
   * lateral: enquanto houver aviso não lido dessa rota, ela pulsa — e o brilho apaga sozinho
   * quando a pessoa abre a página.
   */
  href?: string;
}

const STORAGE_KEY = "elementos.notifications.v1";

function uid() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

const seedNotifications: NotificationItem[] = [
  { id: uid(), kind: "move", message: "Baterias BESS de lítio → Conectado (Li-Cycle Nordics)", read: true, at: new Date(Date.now() - 60 * 60000).toISOString() },
  { id: uid(), kind: "create", message: "Novo negócio criado: Andes Metals", read: true, at: new Date(Date.now() - 90 * 60000).toISOString() },
  { id: uid(), kind: "system", message: "Preço de referência de Solar atualizado", read: false, at: new Date(Date.now() - 15 * 60000).toISOString() },
];

interface NotifCtx {
  items: NotificationItem[];
  unreadCount: number;
  enabled: boolean;
  push: (message: string, kind?: NotificationKind, refId?: string, href?: string) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  clear: () => void;
  toggleEnabled: () => void;
  hasRef: (refId: string, kind: NotificationKind) => boolean;
  /** Quantos avisos não lidos pertencem a uma página — é o que acende o brilho na barra lateral. */
  unreadForHref: (href: string) => number;
  /** Apaga o brilho de uma página: marca como lidos os avisos dela (chamado ao abrir a rota). */
  markHrefSeen: (href: string) => void;
}

const Ctx = createContext<NotifCtx | null>(null);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<NotificationItem[]>(seedNotifications);
  const [enabled, setEnabled] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (Array.isArray(s.items)) setItems(s.items);
        if (typeof s.enabled === "boolean") setEnabled(s.enabled);
      }
    } catch {
      /* mantém seed */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, enabled }));
  }, [hydrated, items, enabled]);

  const push = useCallback<NotifCtx["push"]>(
    (message, kind = "system", refId, href) => {
      if (!enabled) return;
      setItems((prev) =>
        [
          { id: uid(), kind, message, read: false, at: new Date().toISOString(), refId, href },
          ...prev,
        ].slice(0, 60),
      );
    },
    [enabled],
  );

  const markAllRead = useCallback(() => {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const markRead = useCallback((id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const toggleEnabled = useCallback(() => setEnabled((v) => !v), []);

  const hasRef = useCallback(
    (refId: string, kind: NotificationKind) =>
      items.some((n) => n.refId === refId && n.kind === kind),
    [items],
  );

  const unreadForHref = useCallback(
    (href: string) => items.filter((n) => !n.read && n.href === href).length,
    [items],
  );

  const markHrefSeen = useCallback((href: string) => {
    setItems((prev) => {
      // Só cria lista nova se havia mesmo algo pra apagar — senão o efeito de rota
      // re-renderizaria em loop a cada navegação.
      if (!prev.some((n) => !n.read && n.href === href)) return prev;
      return prev.map((n) => (n.href === href ? { ...n, read: true } : n));
    });
  }, []);

  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items]);

  const value = useMemo<NotifCtx>(
    () => ({ items, unreadCount, enabled, push, markAllRead, markRead, clear, toggleEnabled, hasRef, unreadForHref, markHrefSeen }),
    [items, unreadCount, enabled, push, markAllRead, markRead, clear, toggleEnabled, hasRef, unreadForHref, markHrefSeen],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useNotifications precisa estar dentro de <NotificationsProvider>");
  return c;
}
