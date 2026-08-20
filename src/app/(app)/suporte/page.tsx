"use client";

import { useMemo, useState } from "react";
import { Bot, Check, LifeBuoy, RotateCcw, Send, Trash2, User as UserIcon } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Badge, buttonCls, ConfirmDialog } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { SupportTicket, SupportTicketStatus } from "@/lib/types";

const statusTone: Record<SupportTicketStatus, string> = {
  aberto: "bg-amber-500/10 text-amber-300 ring-amber-500/25",
  respondido: "bg-sky-500/10 text-sky-300 ring-sky-500/25",
  resolvido: "bg-lime/10 text-lime-soft ring-lime/25",
};

/**
 * Painel de Suporte MOX (ADM) — responde as threads abertas pelos usuários no widget flutuante.
 * Estruturado pra uma futura IA assumir: basta chamar `replySupportTicket(ticket.id, body, "MIE", "ai")`
 * em vez do handler `sendReply` daqui — o modelo de dados (`SupportMessage.from`) já suporta.
 */
export default function SupportPage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { supportTickets, replySupportTicket, updateSupportTicketStatus, deleteSupportTicket, restoreTrashItem } = useData();
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [deletingTicket, setDeletingTicket] = useState<SupportTicket | null>(null);
  /** Chamado aberto por uma conta ADM é da própria equipe MOX reclamando do sistema, não de cliente. */
  const [origin, setOrigin] = useState<"todos" | "interno" | "externo">("todos");

  const sorted = useMemo(
    () =>
      [...supportTickets]
        .filter((tk) => origin === "todos" || (origin === "interno" ? tk.userRole === "admin" : tk.userRole !== "admin"))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [supportTickets, origin],
  );
  const selected = sorted.find((tk) => tk.id === selectedId) ?? sorted[0] ?? null;
  const internalCount = supportTickets.filter((tk) => tk.userRole === "admin").length;

  function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !reply.trim() || !user) return;
    replySupportTicket(selected.id, reply.trim(), user.name, "admin");
    setReply("");
    toast(t("common.save"), "success");
  }

  return (
    <div>
      <PageHeader title={t("support.admin.title")} subtitle={t("support.admin.subtitle")} />

      {supportTickets.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {([
            { key: "todos", label: t("common.all"), count: supportTickets.length },
            { key: "interno", label: "Interno", count: internalCount },
            { key: "externo", label: "Externo", count: supportTickets.length - internalCount },
          ] as const).map((f) => (
            <button
              key={f.key}
              onClick={() => setOrigin(f.key)}
              className={cn(
                "rounded-pill px-3 py-1.5 text-[0.78rem] transition-colors",
                origin === f.key ? "bg-text font-medium text-bg" : "border border-line-2 bg-surface-2 text-muted hover:text-text",
              )}
            >
              {f.label} <span className="opacity-60">{f.count}</span>
            </button>
          ))}
          <p className="ml-1 text-[0.72rem] text-dim">Interno = chamado aberto pela própria equipe MOX.</p>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-line-2 bg-surface-2 py-16 text-center">
          <LifeBuoy className="h-8 w-8 text-dim" />
          <p className="text-[0.86rem] text-dim">{t("support.admin.empty")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2 lg:max-h-[70vh] lg:overflow-y-auto">
            {sorted.map((tk) => (
              <button
                key={tk.id}
                onClick={() => setSelectedId(tk.id)}
                className={cn(
                  "block w-full rounded-xl border p-3.5 text-left transition-colors",
                  selected?.id === tk.id ? "border-lime/40 bg-lime/[0.06]" : "border-line-2 bg-surface-2 hover:bg-surface-3",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[0.84rem] font-medium text-text">{tk.subject}</p>
                  <Badge className={statusTone[tk.status]}>{t(`support.status.${tk.status}` as DictKey)}</Badge>
                </div>
                {tk.userRole === "admin" && (
                  <Badge className="mt-1.5 bg-violet-500/10 text-violet-300 ring-violet-500/25" dot="bg-violet-400">Interno</Badge>
                )}
                <p className="mt-1 truncate text-[0.76rem] text-dim">{tk.userName} · {tk.userEmail}</p>
                <p className="mt-1 text-[0.7rem] text-dim">{timeAgo(tk.updatedAt, lang)}</p>
              </button>
            ))}
          </div>

          {selected ? (
            <div className="flex flex-col rounded-2xl border border-line-2 bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-2 px-4 py-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[0.9rem] font-medium text-text">{selected.subject}</p>
                    {selected.userRole === "admin" && (
                      <Badge className="bg-violet-500/10 text-violet-300 ring-violet-500/25" dot="bg-violet-400">Interno</Badge>
                    )}
                  </div>
                  <p className="text-[0.76rem] text-dim">{selected.userName} · {selected.userEmail} · {t(`role.${selected.userRole}` as DictKey)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateSupportTicketStatus(selected.id, selected.status === "resolvido" ? "aberto" : "resolvido")}
                    className={buttonCls(selected.status === "resolvido" ? "ghost" : "lime", "sm")}
                  >
                    {selected.status === "resolvido" ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                    {selected.status === "resolvido" ? t("support.admin.reopen") : t("support.admin.markResolved")}
                  </button>
                  <button
                    onClick={() => setDeletingTicket(selected)}
                    title={t("support.admin.delete")}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line-2 text-dim transition-colors hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-h-[50vh] flex-1 space-y-3 overflow-y-auto p-4">
                {selected.messages.map((m) => (
                  <div key={m.id} className={cn("flex max-w-[80%] flex-col gap-1", m.from === "user" ? "" : "ml-auto items-end")}>
                    <div className={cn("rounded-xl px-3.5 py-2.5 text-[0.84rem] leading-relaxed", m.from === "user" ? "bg-surface-2 text-text" : "bg-lime/10 text-text")}>
                      {m.body}
                    </div>
                    <p className="flex items-center gap-1.5 text-[0.68rem] text-dim">
                      {m.from === "ai" ? <Bot className="h-3 w-3" /> : <UserIcon className="h-3 w-3" />}
                      {m.authorName} · {timeAgo(m.at, lang)}
                    </p>
                  </div>
                ))}
              </div>

              <form onSubmit={sendReply} className="flex items-center gap-2 border-t border-line-2 p-3.5">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder={t("support.field.reply")}
                  className="w-full rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.86rem] text-text outline-none placeholder:text-dim"
                />
                <button type="submit" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime text-lime-ink"><Send className="h-4 w-4" /></button>
              </form>
            </div>
          ) : (
            <div className="grid place-items-center rounded-2xl border border-line-2 bg-surface-2 py-16 text-[0.84rem] text-dim">
              {t("support.admin.selectTicket")}
            </div>
          )}
        </div>
      )}

      {deletingTicket && (
        <ConfirmDialog
          title={t("support.admin.delete")}
          description={deletingTicket.subject}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          danger
          onConfirm={() => {
            const trashId = deleteSupportTicket(deletingTicket.id);
            if (selectedId === deletingTicket.id) setSelectedId(null);
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
            setDeletingTicket(null);
          }}
          onCancel={() => setDeletingTicket(null)}
        />
      )}
    </div>
  );
}
