"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useData } from "@/lib/store";
import { useNotifications } from "@/lib/notifications";
import { useI18n } from "@/lib/i18n";

const SOON_WINDOW_MS = 60 * 60000; // 1h

export function EventReminderBanner() {
  const { events } = useData();
  const { push, hasRef } = useNotifications();
  const { t } = useI18n();

  // Reavalia a cada minuto — sem isso, uma aba aberta parada nunca notaria um evento "ficando próximo".
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const now = nowTick;
  const startOfDay = new Date(new Date(now).setHours(0, 0, 0, 0)).getTime();
  const endOfDay = new Date(new Date(now).setHours(23, 59, 59, 999)).getTime();

  const dueSoon = useMemo(
    () =>
      events.filter((ev) => {
        const t0 = new Date(ev.startAt).getTime();
        return t0 >= now - 5 * 60000 && t0 <= now + SOON_WINDOW_MS;
      }),
    [events, now],
  );

  const today = useMemo(
    () =>
      events.filter((ev) => {
        const t0 = new Date(ev.startAt).getTime();
        return t0 >= startOfDay && t0 <= endOfDay;
      }),
    [events, startOfDay, endOfDay],
  );

  useEffect(() => {
    dueSoon.forEach((ev) => {
      if (!hasRef(ev.id, "event")) push(`${ev.title} — ${t("event.banner.soon")}`, "event", ev.id);
    });
  }, [dueSoon, hasRef, push, t]);

  if (today.length === 0) return null;

  return (
    <div className="mx-auto mt-4 max-w-[1240px] px-4 sm:px-6">
      <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-3 text-[0.84rem] text-amber-200">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          <b>{today.length}</b> {today.length === 1 ? t("event.banner.today.one") : t("event.banner.today.many")}:{" "}
          {today.map((ev) => ev.title).join(", ")}
        </span>
      </div>
    </div>
  );
}
