"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LifeBuoy, Send, X } from "lucide-react";
import { Mark } from "@/components/brand";
import { Field, Input, Textarea, buttonCls } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { timeAgo, cn } from "@/lib/utils";

/**
 * Botão flutuante de Suporte MOX — canto inferior direito, visível pra qualquer conta logada,
 * inclusive ADM (a equipe interna usa a própria conta pra registrar problema do sistema; esses
 * chamados aparecem marcados como "Interno" em /suporte).
 * Abre a thread mais recente do usuário (ou um formulário novo). ADM responde em /suporte.
 * `SupportMessage.from` já suporta "ai" — quando a IA de suporte entrar, ela só precisa
 * chamar `replySupportTicket(ticketId, body, "MIE", "ai")`, sem mudar nada aqui.
 */
export function SupportWidget() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { supportTickets, addSupportTicket, replySupportTicket } = useData();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");

  // Outras telas podem pedir pra abrir o suporte via evento global.
  useEffect(() => {
    function onOpen() { setOpen(true); }
    window.addEventListener("mox:open-support", onOpen);
    return () => window.removeEventListener("mox:open-support", onOpen);
  }, []);

  const myTicket = useMemo(() => {
    if (!user) return null;
    const mine = supportTickets.filter((tk) => tk.userEmail === user.email);
    if (!mine.length) return null;
    return [...mine].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
  }, [supportTickets, user]);

  if (!user) return null;

  function startTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !subject.trim() || !message.trim()) return;
    addSupportTicket({ userEmail: user.email, userName: user.name, userRole: user.role, subject: subject.trim(), message: message.trim() });
    setSubject("");
    setMessage("");
    toast(t("support.sent"), "success");
  }

  function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!myTicket || !reply.trim() || !user) return;
    replySupportTicket(myTicket.id, reply.trim(), user.name, "user");
    setReply("");
  }

  return (
    <>
      <div className="fixed bottom-5 right-5 z-[140]">
        {!open && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full bg-lime/25"
            animate={{ scale: [1, 1.4, 1], opacity: [0.45, 0, 0.45] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
          />
        )}
        <button
          onClick={() => setOpen((v) => !v)}
          title={t("support.tooltip")}
          className="group relative flex h-[52px] items-center overflow-hidden rounded-full border border-line-2 bg-surface px-[14px] shadow-card transition-all duration-300 hover:pr-5 hover:shadow-glow"
        >
          <Mark className="h-6 w-6 shrink-0" />
          <span className="max-w-0 overflow-hidden whitespace-nowrap text-[0.82rem] font-medium text-text opacity-0 transition-all duration-300 group-hover:ml-2.5 group-hover:max-w-[160px] group-hover:opacity-100">
            {t("support.tooltip")}
          </span>
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: "spring", damping: 26, stiffness: 300 }}
            className="fixed bottom-[84px] right-5 z-[140] flex max-h-[70vh] w-[min(92vw,360px)] flex-col overflow-hidden rounded-2xl border border-line-2 bg-surface shadow-card"
          >
            <div className="flex items-center justify-between border-b border-line-2 bg-surface-2 px-4 py-3">
              <span className="flex items-center gap-2 text-[0.86rem] font-medium text-text">
                <LifeBuoy className="h-4 w-4 text-lime-soft" /> {t("support.title")}
              </span>
              <button onClick={() => setOpen(false)} className="text-dim hover:text-text"><X className="h-4 w-4" /></button>
            </div>

            {!myTicket ? (
              <form onSubmit={startTicket} className="space-y-3 overflow-y-auto p-4">
                <p className="text-[0.78rem] text-muted">{t("support.intro")}</p>
                <Field label={t("support.field.subject")}><Input value={subject} onChange={(e) => setSubject(e.target.value)} required autoFocus /></Field>
                <Field label={t("support.field.message")}><Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} required /></Field>
                <button type="submit" className={cn(buttonCls("lime", "md"), "w-full")}>
                  <Send className="h-4 w-4" /> {t("support.send")}
                </button>
              </form>
            ) : (
              <>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
                  <p className="text-[0.8rem] font-medium text-text">{myTicket.subject}</p>
                  {myTicket.messages.map((m) => (
                    <div key={m.id} className={cn("max-w-[85%] rounded-xl px-3 py-2 text-[0.8rem]", m.from === "user" ? "ml-auto bg-lime/10 text-text" : "bg-surface-2 text-muted")}>
                      <p className="leading-relaxed">{m.body}</p>
                      <p className="mt-1 text-[0.66rem] text-dim">{m.authorName} · {timeAgo(m.at, lang)}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendReply} className="flex items-center gap-2 border-t border-line-2 p-3">
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={t("support.field.reply")}
                    className="w-full rounded-xl border border-line-2 bg-surface-2 px-3 py-2 text-[0.82rem] text-text outline-none placeholder:text-dim"
                  />
                  <button type="submit" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime text-lime-ink"><Send className="h-4 w-4" /></button>
                </form>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
