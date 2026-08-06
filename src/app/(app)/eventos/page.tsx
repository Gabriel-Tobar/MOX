"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Users2, X } from "lucide-react";
import { PageHeader, KpiCard, EmptyState } from "@/components/common";
import { Field, Input, Textarea, Select, Badge, TagInput, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { formatDateTime, localeOf, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { AdminEvent, EventType } from "@/lib/types";

const typeMeta: Record<EventType, { icon: typeof CalendarClock; cls: string }> = {
  reuniao: { icon: Users2, cls: "text-sky-300 bg-sky-500/10 ring-sky-500/30" },
  evento: { icon: CalendarDays, cls: "text-violet-300 bg-violet-500/10 ring-violet-500/30" },
};

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function dayKey(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function EventsPage() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { events, deleteEvent, restoreTrashItem } = useData();
  const [filter, setFilter] = useState<"all" | EventType>("all");
  const [editing, setEditing] = useState<AdminEvent | "new" | null>(null);
  const [presetDate, setPresetDate] = useState<Date | null>(null);
  const [monthCursor, setMonthCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...events].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [events],
  );
  const filtered = useMemo(
    () =>
      sorted
        .filter((ev) => filter === "all" || ev.type === filter)
        .filter((ev) => !selectedDay || dayKey(new Date(ev.startAt)) === selectedDay),
    [sorted, filter, selectedDay],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, AdminEvent[]>();
    events.forEach((ev) => {
      const k = dayKey(new Date(ev.startAt));
      map.set(k, [...(map.get(k) ?? []), ev]);
    });
    return map;
  }, [events]);

  function openNewOn(day: Date) {
    setPresetDate(day);
    setEditing("new");
  }

  const now = Date.now();
  const startOfDay = new Date(new Date().setHours(0, 0, 0, 0)).getTime();
  const endOfDay = new Date(new Date().setHours(23, 59, 59, 999)).getTime();
  const today = events.filter((ev) => {
    const t0 = new Date(ev.startAt).getTime();
    return t0 >= startOfDay && t0 <= endOfDay;
  }).length;
  const upcoming = events.filter((ev) => {
    const t0 = new Date(ev.startAt).getTime();
    return t0 >= now && t0 <= now + 7 * 24 * 60 * 60000;
  }).length;
  const meetings = events.filter((ev) => ev.type === "reuniao").length;
  const evCount = events.filter((ev) => ev.type === "evento").length;

  function remove(ev: AdminEvent) {
    const trashId = deleteEvent(ev.id);
    toast(t("event.deleted"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId); toast(t("common.restored"), "success"); } });
  }

  return (
    <div>
      <PageHeader
        title={t("event.title")}
        subtitle={t("event.subtitle")}
        actions={
          <button onClick={() => setEditing("new")} className={buttonCls("lime", "md")}>
            <Plus className="h-4 w-4" /> {t("event.new")}
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <KpiCard label={t("event.kpi.today")} value={String(today)} icon={<CalendarClock className="h-[18px] w-[18px]" />} accent="lime" />
        <KpiCard label={t("event.kpi.upcoming")} value={String(upcoming)} icon={<CalendarDays className="h-[18px] w-[18px]" />} accent="sky" />
        <KpiCard label={t("event.kpi.meetings")} value={String(meetings)} icon={<Users2 className="h-[18px] w-[18px]" />} accent="violet" />
        <KpiCard label={t("event.kpi.events")} value={String(evCount)} icon={<CalendarDays className="h-[18px] w-[18px]" />} accent="amber" />
      </div>

      <MonthCalendar
        cursor={monthCursor}
        onCursorChange={setMonthCursor}
        eventsByDay={eventsByDay}
        selectedDay={selectedDay}
        onSelectDay={(k) => setSelectedDay((cur) => (cur === k ? null : k))}
        onAddOnDay={openNewOn}
      />

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {selectedDay && (
          <button
            onClick={() => setSelectedDay(null)}
            className="rounded-pill border border-lime/40 bg-lime/10 px-3 py-1.5 text-[0.78rem] font-medium text-lime-soft"
          >
            {new Date(selectedDay).toLocaleDateString(localeOf(lang))} ✕
          </button>
        )}
        {(["all", "reuniao", "evento"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-pill px-3 py-1.5 text-[0.78rem] transition-colors",
              filter === f ? "bg-text text-bg font-medium" : "border border-line-2 bg-surface-2 text-muted hover:text-text",
            )}
          >
            {f === "all" ? t("common.all") : t(`event.type.${f}` as DictKey)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4"><EmptyState label={t("event.empty")} /></div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {filtered.map((ev) => {
            const meta = typeMeta[ev.type];
            const past = new Date(ev.startAt).getTime() < now;
            return (
              <motion.div
                key={ev.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center", past && "opacity-60")}
              >
                <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1", meta.cls)}>
                  <meta.icon className="h-5 w-5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-medium text-text">{ev.title}</p>
                    <Badge className={cn("ring-1", meta.cls)}>{t(`event.type.${ev.type}` as DictKey)}</Badge>
                    {past && <Badge className="bg-surface-3 text-dim ring-line-2">{t("event.past")}</Badge>}
                  </div>
                  {ev.description && <p className="mt-1 line-clamp-2 text-[0.8rem] text-muted">{ev.description}</p>}
                  {ev.attendees && ev.attendees.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {ev.attendees.map((a) => (
                        <span key={a} className="rounded-pill border border-line-2 bg-surface-2 px-2 py-0.5 text-[0.7rem] text-muted">{a}</span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                  <p className="text-[0.8rem] text-text">
                    {formatDateTime(ev.startAt, lang)}{ev.endAt ? ` – ${formatDateTime(ev.endAt, lang).split(" ").slice(-1)[0]}` : ""}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => setEditing(ev)} className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted hover:text-lime-soft" title={t("common.edit")}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => remove(ev)} className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim hover:text-rose-300" title={t("common.delete")}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {editing && (
          <EventModal
            event={editing === "new" ? null : editing}
            defaultDate={editing === "new" ? presetDate : null}
            onClose={() => { setEditing(null); setPresetDate(null); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Calendário mensal ---------------- */
function MonthCalendar({
  cursor,
  onCursorChange,
  eventsByDay,
  selectedDay,
  onSelectDay,
  onAddOnDay,
}: {
  cursor: Date;
  onCursorChange: (d: Date) => void;
  eventsByDay: Map<string, AdminEvent[]>;
  selectedDay: string | null;
  onSelectDay: (key: string) => void;
  onAddOnDay: (day: Date) => void;
}) {
  const { t, lang } = useI18n();
  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = (firstOfMonth.getDay() + 6) % 7; // segunda = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = dayKey(new Date());

  const cells: (Date | null)[] = [
    ...Array.from({ length: startWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthLabel = cursor.toLocaleDateString(localeOf(lang), { month: "long", year: "numeric" });
  const weekdayLabels =
    lang === "pt" ? ["S", "T", "Q", "Q", "S", "S", "D"] : lang === "es" ? ["D", "L", "M", "M", "J", "V", "S"] : ["M", "T", "W", "T", "F", "S", "S"];

  return (
    <div className="card-surface mt-4 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-[0.92rem] font-medium capitalize text-text">
          <CalendarDays className="h-4 w-4 text-lime-soft" /> {monthLabel}
        </h3>
        <div className="flex items-center gap-1">
          <button onClick={() => onCursorChange(new Date(year, month - 1, 1))} className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted hover:text-text">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button onClick={() => onCursorChange(new Date())} className="rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1 text-[0.72rem] text-muted hover:text-text">
            {t("event.kpi.today")}
          </button>
          <button onClick={() => onCursorChange(new Date(year, month + 1, 1))} className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted hover:text-text">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[0.68rem] text-dim">
        {weekdayLabels.map((w, i) => <div key={i} className="py-1">{w}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />;
          const k = dayKey(day);
          const dayEvents = eventsByDay.get(k) ?? [];
          const isToday = k === todayKey;
          const isSelected = k === selectedDay;
          return (
            <button
              key={i}
              onClick={() => onSelectDay(k)}
              onDoubleClick={() => onAddOnDay(day)}
              title={dayEvents.length ? dayEvents.map((e) => e.title).join(", ") : t("event.calendar.addOnDay")}
              className={cn(
                "group relative flex h-16 flex-col items-center justify-start gap-1 rounded-lg border p-1 text-[0.76rem] transition-colors",
                isSelected ? "border-lime/50 bg-lime/[0.08]" : "border-line-2 bg-surface-2 hover:border-lime/30",
              )}
            >
              <span className={cn("mt-0.5 grid h-5 w-5 place-items-center rounded-full", isToday ? "bg-lime text-lime-ink font-medium" : "text-muted")}>
                {day.getDate()}
              </span>
              {dayEvents.length > 0 && (
                <span className="flex gap-0.5">
                  {dayEvents.slice(0, 3).map((ev) => (
                    <span key={ev.id} className={cn("h-1.5 w-1.5 rounded-full", ev.type === "reuniao" ? "bg-sky-400" : "bg-violet-400")} />
                  ))}
                </span>
              )}
              <Plus
                className="absolute right-0.5 top-0.5 h-3 w-3 text-dim opacity-0 transition-opacity group-hover:opacity-100"
                onClick={(e) => { e.stopPropagation(); onAddOnDay(day); }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EventModal({ event: ev, defaultDate, onClose }: { event: AdminEvent | null; defaultDate?: Date | null; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { addEvent, updateEvent } = useData();

  const [title, setTitle] = useState(ev?.title ?? "");
  const [description, setDescription] = useState(ev?.description ?? "");
  const [type, setType] = useState<EventType>(ev?.type ?? "reuniao");
  const [startAt, setStartAt] = useState(
    ev ? toLocalInput(ev.startAt) : defaultDate ? toLocalInput(defaultDate.toISOString()) : toLocalInput(new Date().toISOString()),
  );
  const [endAt, setEndAt] = useState(ev?.endAt ? toLocalInput(ev.endAt) : "");
  const [attendees, setAttendees] = useState<string[]>(ev?.attendees ?? []);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startAt) return;
    const patch = {
      title: title.trim(),
      description: description.trim() || undefined,
      type,
      startAt: new Date(startAt).toISOString(),
      endAt: endAt ? new Date(endAt).toISOString() : undefined,
      attendees: attendees.length > 0 ? attendees : undefined,
    };
    if (ev) updateEvent(ev.id, patch);
    else addEvent(patch);
    toast(t("event.saved"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <CalendarClock className="h-5 w-5 text-lime-soft" /> {ev ? t("common.edit") : t("event.new")}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("event.field.title")}><Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus /></Field>
          <Field label={t("event.field.description")}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label={t("event.field.type")}>
              <Select value={type} onChange={(e) => setType(e.target.value as EventType)}>
                <option value="reuniao">{t("event.type.reuniao")}</option>
                <option value="evento">{t("event.type.evento")}</option>
              </Select>
            </Field>
            <Field label={t("event.field.startAt")}><Input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} required /></Field>
          </div>

          <Field label={t("event.field.endAt")}><Input type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} /></Field>

          <Field label={t("event.field.attendees")}>
            <TagInput value={attendees} onChange={setAttendees} placeholder={t("event.field.attendees.placeholder")} />
          </Field>

          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
