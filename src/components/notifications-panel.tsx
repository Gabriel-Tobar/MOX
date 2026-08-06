"use client";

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
        {items.length === 0 && <p className="py-8 text-center text-[0.8rem] text-dim">{t("notif.empty")}</p>}
        {items.map((n) => (
          <button
            key={n.id}
            onClick={() => markRead(n.id)}
            className={cn(
              "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-colors",
              n.read ? "hover:bg-surface-3" : "bg-lime/[0.06] hover:bg-lime/[0.1]",
            )}
          >
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-3 text-lime-soft">
              {notifIcon[n.kind]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.8rem] text-text">{n.message}</span>
              <span className="block text-[0.68rem] text-dim">{timeAgo(n.at, lang)}</span>
            </span>
            {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-lime" aria-hidden />}
          </button>
        ))}
      </div>
    </div>
  );
}
