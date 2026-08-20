"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Bell, BellOff, CalendarClock, GitBranch, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { Switch, buttonCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useNotifications, type NotificationKind } from "@/lib/notifications";
import { timeAgo, cn } from "@/lib/utils";

const notifIcon: Record<NotificationKind, React.ReactNode> = {
  move: <GitBranch className="h-3.5 w-3.5" />,
  create: <Plus className="h-3.5 w-3.5" />,
  delete: <Trash2 className="h-3.5 w-3.5" />,
  overdue: <AlertCircle className="h-3.5 w-3.5" />,
  system: <Bell className="h-3.5 w-3.5" />,
  event: <CalendarClock className="h-3.5 w-3.5" />,
  admin: <ShieldAlert className="h-3.5 w-3.5" />,
};

/** Cor por tipo de aviso — o ícone deixa de ser tudo verde e passa a dizer algo sozinho. */
const notifTone: Record<NotificationKind, string> = {
  move: "bg-violet-500/12 text-violet-300",
  create: "bg-lime/12 text-lime-soft",
  delete: "bg-rose-500/12 text-rose-300",
  overdue: "bg-amber-500/12 text-amber-300",
  system: "bg-sky-500/12 text-sky-300",
  event: "bg-sky-500/12 text-sky-300",
  admin: "bg-amber-500/12 text-amber-300",
};

/** Conteúdo do mini painel de notificações — usado no dropdown do sino da navbar. */
export function NotificationsPanel() {
  const { t, lang } = useI18n();
  const { items, unreadCount, enabled, markAllRead, markRead, clear, toggleEnabled } = useNotifications();

  return (
    <div className="w-[320px]">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          {enabled ? <Bell className="h-4 w-4 text-lime-soft" /> : <BellOff className="h-4 w-4 text-dim" />}
          <h3 className="text-[0.9rem] font-medium text-text">{t("notif.title")}</h3>
          {unreadCount > 0 && (
            <span className="grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[0.6rem] font-semibold text-white">
              {unreadCount}
            </span>
          )}
        </div>
        <Switch checked={enabled} onChange={toggleEnabled} />
      </div>

      {!enabled && (
        <p className="mx-4 mt-3 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-[0.72rem] text-amber-300">
          {t("notif.disabled")}
        </p>
      )}

      <div className="flex items-center gap-2 px-4 py-2.5">
        <button onClick={markAllRead} disabled={items.length === 0} className={buttonCls("dark", "sm", "flex-1 disabled:opacity-40")}>
          {t("notif.markAll")}
        </button>
        <button onClick={clear} disabled={items.length === 0} className={buttonCls("ghost", "sm", "flex-1 disabled:opacity-40")}>
          {t("notif.clear")}
        </button>
      </div>

      <div className="max-h-80 space-y-1 overflow-y-auto px-2 pb-2">
        {items.length === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-2 py-8 text-center"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-surface-3 text-dim">
              <Bell className="h-4 w-4" />
            </span>
            <p className="text-[0.8rem] text-dim">{t("notif.empty")}</p>
          </motion.div>
        )}
        <AnimatePresence initial={false}>
          {items.map((n, i) => {
            // Aviso ligado a uma página vira link: clicar leva pra lá (e a rota apaga o brilho do menu).
            const Wrapper: React.ElementType = n.href ? Link : "button";
            return (
              <motion.div
                key={n.id}
                layout
                initial={{ opacity: 0, x: 24, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -24, scale: 0.96, transition: { duration: 0.16 } }}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 34,
                  // Cascata só nos primeiros: a lista inteira escalonada demoraria demais a assentar.
                  delay: Math.min(i, 6) * 0.035,
                }}
              >
                <Wrapper
                  {...(n.href ? { href: n.href } : { type: "button" })}
                  onClick={() => markRead(n.id)}
                  className={cn(
                    "group flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-colors",
                    n.read ? "hover:bg-surface-3" : "bg-lime/[0.06] hover:bg-lime/[0.1]",
                  )}
                >
                  <motion.span
                    whileHover={{ scale: 1.08, rotate: -4 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18 }}
                    className={cn(
                      "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg",
                      notifTone[n.kind],
                    )}
                  >
                    {notifIcon[n.kind]}
                  </motion.span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.8rem] text-text">{n.message}</span>
                    <span className="block text-[0.68rem] text-dim">{timeAgo(n.at, lang)}</span>
                  </span>
                  {!n.read && (
                    <motion.span
                      layout
                      className="nav-dot mt-1.5 h-2 w-2 shrink-0 rounded-full bg-lime"
                      aria-hidden
                    />
                  )}
                </Wrapper>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
