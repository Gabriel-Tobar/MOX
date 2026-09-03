"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Boxes,
  Check,
  Eye,
  MessageCircle,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Tag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/common";
import { Avatar, ConfirmDialog, Field, Input, TagInput, buttonCls } from "@/components/ui";
import { PublicProfileModal } from "@/components/public-profile-modal";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { useNetworkPeople, type NetworkPerson } from "@/lib/people";
import { ProfileRequiredScreen } from "@/components/shell/profile-required";
import { canTradeAssets } from "@/lib/profile-gate";
import { Mark } from "@/components/brand";
import { cn, timeAgo, formatDateTime } from "@/lib/utils";
import type { ChatMessage, Conversation } from "@/lib/types";

/** Limite dos anexos no modo demo — tudo vira base64 no localStorage. */
const MAX_ATTACH_MB = 8;

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><Mark className="h-8 w-8 animate-pulse" /></div>}>
      <ChatView />
    </Suspense>
  );
}

/**
 * Conversas entre comprador e vendedor, dentro do sistema.
 *
 * Cada conta vê as próprias conversas; o ADM vê todas (inclusive as que não são dele)
 * em modo leitura — ele fiscaliza, não participa. Apelido e etiquetas são anotações
 * privadas de quem escreve: o outro lado nunca vê o nome que você deu pra ele.
 */
function ChatView() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const {
    conversations,
    conversationsFor,
    messagesOf,
    sendChatMessage,
    markConversationRead,
    unreadCountFor,
    openConversation,
    deleteConversation,
    contactSettingsFor,
    contactDisplayName,
    setContactSettings,
    contactTagsOf,
  } = useData();
  const people = useNetworkPeople();

  const isAdmin = user?.role === "admin";
  /** ADM alterna entre as próprias conversas e a fiscalização de todas. */
  const [adminScope, setAdminScope] = useState<"minhas" | "todas">("minhas");
  const [selectedId, setSelectedId] = useState<string | null>(params.get("c"));
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<string | null>(null);
  const [deletingConv, setDeletingConv] = useState<Conversation | null>(null);
  const [profileOf, setProfileOf] = useState<{ id: string; name: string } | null>(null);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<ChatMessage["attachment"] | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const myConversations = useMemo(
    () => (user ? conversationsFor(user.id) : []),
    [user, conversationsFor],
  );
  const allConversations = useMemo(
    () =>
      [...conversations].sort(
        (a, b) =>
          new Date(b.lastMessageAt ?? b.updatedAt).getTime() -
          new Date(a.lastMessageAt ?? a.updatedAt).getTime(),
      ),
    [conversations],
  );
  const scoped = isAdmin && adminScope === "todas" ? allConversations : myConversations;

  /** Quem é o outro lado da conversa, na visão de quem está lendo. */
  function otherOf(c: Conversation) {
    if (!user) return { id: "", name: "Contato" };
    const otherId = c.participantIds.find((p) => p !== user.id) ?? c.participantIds[0];
    return { id: otherId, name: c.participantNames[otherId] ?? "Contato" };
  }

  /** Nome exibido: o apelido que EU dei, senão o nome real. */
  function displayNameOf(c: Conversation) {
    const other = otherOf(c);
    if (!user) return other.name;
    return contactDisplayName(user.id, other.id, other.name);
  }

  const availableTags = user ? contactTagsOf(user.id) : [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped.filter((c) => {
      const other = otherOf(c);
      const settings = user ? contactSettingsFor(user.id, other.id) : undefined;
      const name = displayNameOf(c).toLowerCase();
      const matchesQuery =
        !q ||
        name.includes(q) ||
        other.name.toLowerCase().includes(q) ||
        (c.lastMessage ?? "").toLowerCase().includes(q) ||
        (c.opportunityTitle ?? "").toLowerCase().includes(q) ||
        (settings?.tags ?? []).some((tg) => tg.toLowerCase().includes(q));
      const matchesTag = !tagFilter || (settings?.tags ?? []).includes(tagFilter);
      return matchesQuery && matchesTag;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, query, tagFilter, user, contactSettingsFor, contactDisplayName]);

  // Conversa fixada sobe pro topo, o resto segue a ordem por atividade.
  const ordered = useMemo(() => {
    if (!user) return filtered;
    return [...filtered].sort((a, b) => {
      const pa = contactSettingsFor(user.id, otherOf(a).id)?.pinned ? 1 : 0;
      const pb = contactSettingsFor(user.id, otherOf(b).id)?.pinned ? 1 : 0;
      return pb - pa;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, user, contactSettingsFor]);

  const selected = ordered.find((c) => c.id === selectedId) ?? ordered[0] ?? null;
  const messages = useMemo(() => (selected ? messagesOf(selected.id) : []), [selected, messagesOf]);
  // ADM olhando conversa alheia lê sem participar: não escreve nem marca como lida.
  const isParticipant = !!user && !!selected && selected.participantIds.includes(user.id);
  const readOnly = !!selected && !isParticipant;

  // Abrir a conversa é o que marca as mensagens como lidas.
  // As deps são só os ids: `selected`, `user` e `markConversationRead` são recriados a
  // cada render do provider, e tê-los aqui refazia o efeito sem parar.
  const selectedIdForRead = selected?.id;
  const userIdForRead = user?.id;
  useEffect(() => {
    if (selectedIdForRead && userIdForRead && isParticipant) {
      markConversationRead(selectedIdForRead, userIdForRead);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIdForRead, userIdForRead, isParticipant]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, selected?.id]);

  // Link com ?c=<id> abre direto naquela conversa (é o que os botões de "conversar" usam).
  useEffect(() => {
    const c = params.get("c");
    if (c) setSelectedId(c);
  }, [params]);

  async function pickAttachment(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_ATTACH_MB * 1024 * 1024) {
      setAttachError(`Arquivo muito grande. Limite de ${MAX_ATTACH_MB}MB.`);
      return;
    }
    setAttachError(null);
    const url = await fileToDataUrl(file);
    const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "file";
    setAttachment({ kind, url, name: file.name });
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !selected || readOnly) return;
    if (!draft.trim() && !attachment) return;
    sendChatMessage({
      conversationId: selected.id,
      senderId: user.id,
      senderName: user.name,
      body: draft.trim(),
      attachment: attachment ?? undefined,
    });
    setDraft("");
    setAttachment(null);
  }

  function startWith(person: NetworkPerson) {
    if (!user) return;
    const conversation = openConversation({
      me: { id: user.id, name: user.name },
      other: { id: person.id, name: person.name },
    });
    setNewChatOpen(false);
    setSelectedId(conversation.id);
    router.replace(`/chat?c=${conversation.id}`);
  }

  if (!user) {
    return <div className="grid min-h-[40vh] place-items-center"><Mark className="h-8 w-8 animate-pulse" /></div>;
  }

  // Conversar é negociar: vale o mesmo cadastro exigido pra abrir um ativo.
  if (!canTradeAssets(user)) {
    return <ProfileRequiredScreen action="abrir" />;
  }

  const totalUnread = unreadCountFor(user.id);

  return (
    <div>
      <PageHeader
        title="Conversas"
        subtitle="Fale direto com quem compra e quem vende, sem sair do MOX."
        actions={
          <button onClick={() => setNewChatOpen(true)} className={buttonCls("lime", "md")}>
            <Plus className="h-4 w-4" /> Nova conversa
          </button>
        }
      />

      {isAdmin && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {([
            { key: "minhas", label: "Minhas conversas", count: myConversations.length },
            { key: "todas", label: "Todas do sistema", count: allConversations.length },
          ] as const).map((f) => (
            <button
              key={f.key}
              onClick={() => { setAdminScope(f.key); setSelectedId(null); }}
              className={cn(
                "rounded-pill px-3 py-1.5 text-[0.78rem] transition-colors",
                adminScope === f.key ? "bg-text font-medium text-bg" : "border border-line-2 bg-surface-2 text-muted hover:text-text",
              )}
            >
              {f.label} <span className="opacity-60">{f.count}</span>
            </button>
          ))}
          <p className="ml-1 inline-flex items-center gap-1.5 text-[0.72rem] text-dim">
            <ShieldCheck className="h-3.5 w-3.5 text-lime-soft" />
            Como ADM você lê todas as conversas do sistema.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[330px_1fr]">
        {/* ---------------- lista de contatos ---------------- */}
        <div className="rounded-2xl border border-line-2 bg-surface">
          <div className="border-b border-line-2 p-3">
            <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 focus-within:border-lime/40">
              <Search className="h-4 w-4 shrink-0 text-dim" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar contato, etiqueta ou mensagem"
                className="w-full bg-transparent text-[0.82rem] text-text outline-none placeholder:text-dim"
              />
              {query && (
                <button onClick={() => setQuery("")} className="text-dim hover:text-text"><X className="h-3.5 w-3.5" /></button>
              )}
            </div>

            {availableTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  onClick={() => setTagFilter(null)}
                  className={cn(
                    "rounded-pill px-2.5 py-1 text-[0.72rem] transition-colors",
                    !tagFilter ? "bg-text font-medium text-bg" : "border border-line-2 bg-surface-2 text-dim hover:text-text",
                  )}
                >
                  Todas
                </button>
                {availableTags.map((tg) => (
                  <button
                    key={tg}
                    onClick={() => setTagFilter(tagFilter === tg ? null : tg)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[0.72rem] transition-colors",
                      tagFilter === tg
                        ? "bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/40"
                        : "border border-line-2 bg-surface-2 text-dim hover:text-text",
                    )}
                  >
                    <Tag className="h-2.5 w-2.5" /> {tg}
                  </button>
                ))}
              </div>
            )}

            {totalUnread > 0 && (
              <p className="mt-2 text-[0.72rem] text-lime-soft">
                {totalUnread} {totalUnread === 1 ? "mensagem nova" : "mensagens novas"}
              </p>
            )}
          </div>

          <div className="max-h-[62vh] space-y-1 overflow-y-auto p-2">
            {ordered.length === 0 ? (
              <p className="px-3 py-8 text-center text-[0.8rem] text-dim">
                {scoped.length === 0 ? "Nenhuma conversa ainda." : "Nada encontrado com esse filtro."}
              </p>
            ) : (
              ordered.map((c) => {
                const other = otherOf(c);
                const settings = contactSettingsFor(user.id, other.id);
                const unread = c.participantIds.includes(user.id) ? unreadCountFor(user.id, c.id) : 0;
                const mineToo = c.participantIds.includes(user.id);
                return (
                  <button
                    key={c.id}
                    onClick={() => { setSelectedId(c.id); router.replace(`/chat?c=${c.id}`); }}
                    className={cn(
                      "block w-full rounded-xl border p-3 text-left transition-colors",
                      selected?.id === c.id ? "border-lime/40 bg-lime/[0.06]" : "border-line-2 bg-surface-2 hover:bg-surface-3",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar name={other.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {settings?.pinned && <Pin className="h-3 w-3 shrink-0 text-lime-soft" />}
                          <p className="truncate text-[0.84rem] font-medium text-text">
                            {mineToo ? contactDisplayName(user.id, other.id, other.name) : other.name}
                          </p>
                          {unread > 0 && (
                            <span className="ml-auto grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-lime px-1 text-[0.6rem] font-semibold text-lime-ink">
                              {unread > 9 ? "9+" : unread}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[0.74rem] text-dim">{c.lastMessage || "Conversa criada"}</p>
                        {!mineToo && (
                          <p className="truncate text-[0.68rem] text-dim">
                            entre {Object.values(c.participantNames).join(" e ")}
                          </p>
                        )}
                      </div>
                    </div>
                    {(settings?.tags?.length ?? 0) > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {settings!.tags!.slice(0, 3).map((tg) => (
                          <span key={tg} className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[0.66rem] text-violet-300">
                            <Tag className="h-2.5 w-2.5" /> {tg}
                          </span>
                        ))}
                      </div>
                    )}
                    {c.lastMessageAt && (
                      <p className="mt-1 text-[0.66rem] text-dim">{timeAgo(c.lastMessageAt, lang)}</p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ---------------- conversa ---------------- */}
        {selected ? (
          <div className="flex min-h-[62vh] flex-col rounded-2xl border border-line-2 bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-2 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={otherOf(selected).name} size={38} />
                <div className="min-w-0">
                  <button
                    onClick={() => setProfileOf(otherOf(selected))}
                    className="truncate text-[0.92rem] font-medium text-text transition-colors hover:text-lime-soft"
                  >
                    {displayNameOf(selected)}
                  </button>
                  {/* Apelido não pode esconder com quem você está falando de verdade. */}
                  {isParticipant && displayNameOf(selected) !== otherOf(selected).name && (
                    <p className="truncate text-[0.7rem] text-dim">{otherOf(selected).name}</p>
                  )}
                  {selected.opportunityTitle && (
                    <p className="flex items-center gap-1 truncate text-[0.72rem] text-dim">
                      <Boxes className="h-3 w-3" />
                      {selected.opportunityId ? (
                        <Link href={`/mercado/${selected.opportunityId}`} className="truncate hover:text-lime-soft">
                          {selected.opportunityTitle}
                        </Link>
                      ) : (
                        selected.opportunityTitle
                      )}
                    </p>
                  )}
                  {selected.companyName && !selected.opportunityTitle && (
                    <p className="truncate text-[0.72rem] text-dim">{selected.companyName}</p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {readOnly && (
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-amber-500/10 px-2.5 py-1 text-[0.7rem] text-amber-300">
                    <Eye className="h-3 w-3" /> Somente leitura (ADM)
                  </span>
                )}
                {isParticipant && (
                  <>
                    <button
                      onClick={() => {
                        const other = otherOf(selected);
                        const current = contactSettingsFor(user.id, other.id);
                        setContactSettings(user.id, other.id, { pinned: !current?.pinned });
                      }}
                      title={contactSettingsFor(user.id, otherOf(selected).id)?.pinned ? "Desafixar" : "Fixar no topo"}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-lime-soft"
                    >
                      {contactSettingsFor(user.id, otherOf(selected).id)?.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => setEditingContact(otherOf(selected).id)}
                      title="Apelido e etiquetas"
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-lime-soft"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => setProfileOf(otherOf(selected))}
                  title="Ver perfil"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-lime-soft"
                >
                  <UserRound className="h-4 w-4" />
                </button>
                {(isParticipant || isAdmin) && (
                  <button
                    onClick={() => setDeletingConv(selected)}
                    title="Excluir conversa"
                    className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* mensagens */}
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4" style={{ maxHeight: "52vh" }}>
              {messages.length === 0 ? (
                <div className="grid h-full place-items-center py-10 text-center">
                  <div>
                    <MessageCircle className="mx-auto h-7 w-7 text-dim" />
                    <p className="mt-2 text-[0.82rem] text-dim">
                      {readOnly ? "Esta conversa ainda não tem mensagens." : "Escreva a primeira mensagem."}
                    </p>
                  </div>
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === user.id;
                  return (
                    <div key={m.id} className={cn("flex", isMine ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[78%] rounded-2xl px-3.5 py-2.5",
                          isMine
                            ? "bg-lime/15 text-text ring-1 ring-lime/25"
                            : "border border-line-2 bg-surface-2 text-text",
                        )}
                      >
                        {/* Na fiscalização o ADM precisa saber quem falou o quê. */}
                        {!isMine && readOnly && (
                          <p className="mb-0.5 text-[0.68rem] font-medium text-dim">{m.senderName}</p>
                        )}
                        {m.attachment && (
                          <div className="mb-1.5 overflow-hidden rounded-lg border border-line-2">
                            {m.attachment.kind === "image" ? (
                              <img src={m.attachment.url} alt={m.attachment.name} className="max-h-64 w-full object-cover" />
                            ) : m.attachment.kind === "video" ? (
                              <video src={m.attachment.url} controls playsInline className="max-h-64 w-full object-cover" />
                            ) : (
                              <a
                                href={m.attachment.url}
                                download={m.attachment.name}
                                className="flex items-center gap-2 bg-surface-2 px-3 py-2 text-[0.8rem] text-lime-soft hover:underline"
                              >
                                <Paperclip className="h-3.5 w-3.5" /> {m.attachment.name}
                              </a>
                            )}
                          </div>
                        )}
                        {m.body && <p className="whitespace-pre-wrap text-[0.85rem] leading-relaxed">{m.body}</p>}
                        <p className={cn("mt-1 flex items-center gap-1 text-[0.64rem]", isMine ? "text-lime-soft/70" : "text-dim")}>
                          {formatDateTime(m.at, lang)}
                          {isMine && (m.readBy ?? []).length > 1 && <Check className="h-3 w-3" />}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* escrever */}
            {readOnly ? (
              <div className="border-t border-line-2 px-4 py-3 text-center text-[0.78rem] text-dim">
                Você está lendo uma conversa entre outras contas. O ADM acompanha, mas não escreve por elas.
              </div>
            ) : (
              <form onSubmit={send} className="border-t border-line-2 p-3">
                {attachment && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2">
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-lime-soft" />
                    <span className="min-w-0 flex-1 truncate text-[0.78rem] text-muted">{attachment.name}</span>
                    <button type="button" onClick={() => setAttachment(null)} className="text-dim hover:text-rose-300">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                {attachError && <p className="mb-2 text-[0.74rem] text-rose-300">{attachError}</p>}
                <div className="flex items-end gap-2">
                  <label
                    className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-line-2 bg-surface-2 text-dim transition-colors hover:text-lime-soft"
                    title="Anexar arquivo"
                  >
                    <Paperclip className="h-4 w-4" />
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => { void pickAttachment(e.target.files?.[0]); e.target.value = ""; }}
                    />
                  </label>
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      // Enter envia; Shift+Enter quebra linha — o que se espera de um chat.
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        send(e as unknown as React.FormEvent);
                      }
                    }}
                    rows={1}
                    placeholder="Escreva sua mensagem…"
                    className="max-h-32 min-h-[40px] flex-1 resize-y rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.85rem] text-text outline-none placeholder:text-dim focus:border-lime/40"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() && !attachment}
                    className={cn(buttonCls("lime", "md"), "h-10 shrink-0 px-4 disabled:opacity-40")}
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="grid min-h-[50vh] place-items-center rounded-2xl border border-line-2 bg-surface p-6 text-center">
            <div>
              <MessageCircle className="mx-auto h-8 w-8 text-dim" />
              <p className="mt-2.5 text-[0.9rem] text-text">Nenhuma conversa aberta</p>
              <p className="mt-1 max-w-[42ch] text-[0.82rem] text-dim">
                Comece por aqui, ou pelo botão &ldquo;Falar com o vendedor&rdquo; dentro de um ativo.
              </p>
              <button onClick={() => setNewChatOpen(true)} className={cn(buttonCls("lime", "sm"), "mt-3.5")}>
                <Plus className="h-3.5 w-3.5" /> Nova conversa
              </button>
            </div>
          </div>
        )}
      </div>

      {/* nova conversa */}
      <AnimatePresence>
        {newChatOpen && (
          <NewChatModal people={people} onPick={startWith} onClose={() => setNewChatOpen(false)} />
        )}
      </AnimatePresence>

      {/* apelido + etiquetas */}
      <AnimatePresence>
        {editingContact && selected && (
          <ContactSettingsModal
            contactId={editingContact}
            realName={otherOf(selected).name}
            current={contactSettingsFor(user.id, editingContact)}
            suggestions={availableTags}
            onSave={(patch) => {
              setContactSettings(user.id, editingContact, patch);
              setEditingContact(null);
              toast("Contato atualizado", "success");
            }}
            onClose={() => setEditingContact(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {profileOf && (
          <PublicProfileModal
            userId={profileOf.id}
            fallbackName={profileOf.name}
            onClose={() => setProfileOf(null)}
          />
        )}
      </AnimatePresence>

      {deletingConv && (
        <ConfirmDialog
          title="Excluir conversa"
          description="A conversa e todas as mensagens dela são apagadas para os dois lados. Não dá pra desfazer."
          confirmLabel="Excluir"
          cancelLabel="Cancelar"
          danger
          onConfirm={() => {
            deleteConversation(deletingConv.id);
            setDeletingConv(null);
            setSelectedId(null);
            toast("Conversa excluída", "error");
          }}
          onCancel={() => setDeletingConv(null)}
        />
      )}
    </div>
  );
}

/* ---------------- nova conversa ---------------- */
function NewChatModal({
  people,
  onPick,
  onClose,
}: {
  people: NetworkPerson[];
  onPick: (person: NetworkPerson) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return people.slice(0, 40);
    return people
      .filter((p) => p.name.toLowerCase().includes(query) || (p.company ?? "").toLowerCase().includes(query))
      .slice(0, 40);
  }, [q, people]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[200] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-line-2 bg-surface p-5 shadow-card"
      >
        <div className="mb-3.5 flex items-center justify-between">
          <h3 className="display text-lg text-text">Nova conversa</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 focus-within:border-lime/40">
          <Search className="h-4 w-4 shrink-0 text-dim" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
            placeholder="Buscar pessoa ou empresa"
            className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
          />
        </div>

        <div className="mt-2.5 max-h-[50vh] space-y-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-[0.8rem] text-dim">Ninguém encontrado.</p>
          ) : (
            filtered.map((p) => (
              <button
                key={p.id}
                onClick={() => onPick(p)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
              >
                <Avatar name={p.name} url={p.avatarUrl} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.85rem] text-text">{p.name}</span>
                  <span className="block truncate text-[0.72rem] text-dim">
                    {p.company ?? p.position ?? `${p.assetsCount} ativo(s) anunciado(s)`}
                  </span>
                </span>
                <MessageCircle className="h-4 w-4 shrink-0 text-dim" />
              </button>
            ))
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- apelido e etiquetas ---------------- */
function ContactSettingsModal({
  contactId,
  realName,
  current,
  suggestions,
  onSave,
  onClose,
}: {
  contactId: string;
  realName: string;
  current?: { nickname?: string; tags?: string[]; pinned?: boolean };
  suggestions: string[];
  onSave: (patch: { nickname?: string; tags?: string[] }) => void;
  onClose: () => void;
}) {
  const [nickname, setNickname] = useState(current?.nickname ?? "");
  const [tags, setTags] = useState<string[]>(current?.tags ?? []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[200] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-line-2 bg-surface p-5 shadow-card"
      >
        <div className="mb-3.5 flex items-center justify-between">
          <h3 className="display text-lg text-text">Como você chama esse contato</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>

        <p className="mb-3.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.78rem] text-dim">
          Apelido e etiquetas são só seus: <span className="text-muted">{realName}</span> nunca vê como você o chamou aqui.
        </p>

        <div className="space-y-4">
          <Field label="Apelido" hint="Fica no lugar do nome na sua lista de conversas.">
            <Input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={realName} autoFocus />
          </Field>

          <Field label="Etiquetas" hint="Enter ou vírgula adiciona. Servem pra filtrar a lista.">
            <TagInput value={tags} onChange={setTags} placeholder="Comprador, urgente, cobre…" />
          </Field>

          {suggestions.filter((s) => !tags.includes(s)).length > 0 && (
            <div>
              <p className="mb-1.5 text-[0.72rem] text-dim">Etiquetas que você já usa:</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions
                  .filter((s) => !tags.includes(s))
                  .map((s) => (
                    <button
                      key={s}
                      onClick={() => setTags([...tags, s])}
                      className="inline-flex items-center gap-1 rounded-pill border border-line-2 bg-surface-2 px-2.5 py-1 text-[0.72rem] text-dim transition-colors hover:text-text"
                    >
                      <Plus className="h-2.5 w-2.5" /> {s}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex gap-2">
          <button onClick={() => onSave({ nickname: nickname.trim(), tags })} className={buttonCls("lime", "md")}>
            Salvar
          </button>
          <button onClick={onClose} className={buttonCls("ghost", "md")}>Cancelar</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
