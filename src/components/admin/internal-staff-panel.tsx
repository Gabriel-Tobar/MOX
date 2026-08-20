"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Pencil, Trash2, UserPlus, X } from "lucide-react";
import { Avatar, Badge, ConfirmDialog, Field, Input, buttonCls } from "@/components/ui";
import { EmptyState } from "@/components/common";
import { useToast } from "@/components/toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { navItems } from "@/lib/nav";
import { cn } from "@/lib/utils";
import type { InternalStaffMember } from "@/lib/types";

const staffPageChoices = navItems.filter((i) => !i.alwaysVisible);

/**
 * Equipe interna da MOX — cadastro/roster organizacional (não são clientes/empresas).
 * Cargo livre + checklist de páginas que a pessoa pode acessar. Não é login de verdade
 * (o app não tem backend de auth pra essas pessoas) — é um registro de quem faz o quê.
 */
export function InternalStaffPanel() {
  const { t } = useI18n();
  const toast = useToast();
  const { internalStaff, deleteInternalStaff, restoreTrashItem } = useData();
  const [editing, setEditing] = useState<InternalStaffMember | "new" | null>(null);
  const [deleting, setDeleting] = useState<InternalStaffMember | null>(null);

  function remove(m: InternalStaffMember) {
    const trashId = deleteInternalStaff(m.id);
    toast("Removido da equipe interna", "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
    setDeleting(null);
  }

  return (
    <div className="mt-5">
      <button
        onClick={() => setEditing("new")}
        className="mb-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-2 bg-surface-2 px-3 py-3 text-[0.84rem] text-muted transition-colors hover:border-lime/40 hover:text-lime-soft sm:w-auto sm:px-6"
      >
        <UserPlus className="h-4 w-4" /> Adicionar pessoa da equipe
      </button>

      {internalStaff.length === 0 ? (
        <EmptyState label="Ninguém cadastrado na equipe interna ainda." />
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {internalStaff.map((m) => (
            <div key={m.id} className="card-surface flex items-start gap-3 p-4">
              <Avatar name={m.name} url={m.avatarUrl} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.88rem] font-medium text-text">{m.name}</p>
                <p className="truncate text-[0.76rem] text-dim">{m.email}</p>
                <Badge className="mt-1.5 bg-lime/10 text-lime-soft ring-lime/25">{m.cargo}</Badge>
                <p className="mt-1.5 text-[0.7rem] text-dim">
                  {m.permissions.pages.length} {m.permissions.pages.length === 1 ? "página liberada" : "páginas liberadas"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button onClick={() => setEditing(m)} title={t("common.edit")} className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => setDeleting(m)} title={t("common.delete")} className="grid h-8 w-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:border-rose-500/40 hover:text-rose-300">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {editing && <InternalStaffModal member={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {deleting && (
          <ConfirmDialog
            title={t("common.delete")}
            description={deleting.name}
            confirmLabel={t("common.delete")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => remove(deleting)}
            onCancel={() => setDeleting(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Modal de cadastro/edição de alguém da equipe interna.
 * `prefill` vem da lista de usuários do Banco das Empresas (promover uma conta existente
 * pra equipe) — nesses casos nome e e-mail já chegam preenchidos e travados.
 */
export function InternalStaffModal({
  member: m,
  prefill,
  onClose,
}: {
  member: InternalStaffMember | null;
  prefill?: { name: string; email: string; avatarUrl?: string };
  onClose: () => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const { addInternalStaff, updateInternalStaff } = useData();
  const [name, setName] = useState(m?.name ?? prefill?.name ?? "");
  const [email, setEmail] = useState(m?.email ?? prefill?.email ?? "");
  const [cargo, setCargo] = useState(m?.cargo ?? "");
  const [pages, setPages] = useState<string[]>(m?.permissions.pages ?? []);
  const locked = !!prefill && !m;

  function togglePage(href: string) {
    setPages((prev) => (prev.includes(href) ? prev.filter((x) => x !== href) : [...prev, href]));
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !cargo.trim()) return toast("Preencha nome, e-mail e cargo", "error");
    const input = {
      name: name.trim(),
      email: email.trim(),
      cargo: cargo.trim(),
      avatarUrl: m?.avatarUrl ?? prefill?.avatarUrl,
      permissions: { pages },
    };
    if (m) updateInternalStaff(m.id, input);
    else addInternalStaff(input);
    toast(t("common.save"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[170] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{m ? t("common.edit") : "Adicionar pessoa da equipe"}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("login.name")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} disabled={locked} autoFocus={!locked} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="E-mail"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={locked} /></Field>
            <Field label="Cargo"><Input value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ex: Analista de Operações" autoFocus={locked} /></Field>
          </div>

          <div className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
            <p className="text-[0.82rem] font-medium text-text">Páginas que essa pessoa pode acessar</p>
            <p className="mt-0.5 text-[0.72rem] text-dim">Registro organizacional — ajuda a equipe a saber o que cada pessoa faz no sistema.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {staffPageChoices.map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => togglePage(item.href)}
                  className={cn(
                    "rounded-pill border px-3 py-1.5 text-[0.76rem] transition-colors",
                    pages.includes(item.href) ? "border-lime/40 bg-lime/10 text-lime-soft" : "border-line-2 bg-surface-3 text-muted",
                  )}
                >
                  {t(item.labelKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
