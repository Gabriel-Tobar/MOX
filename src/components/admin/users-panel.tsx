"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BadgeCheck, Ban, FlaskConical, PauseCircle, Pencil, Receipt, Search, ShieldAlert, Trash2, UserCog, UserPlus, Users2, X } from "lucide-react";
import { Avatar, Badge, ConfirmDialog, Field, Input, Select, Textarea, buttonCls } from "@/components/ui";
import { EmptyState } from "@/components/common";
import { InternalStaffModal } from "@/components/admin/internal-staff-panel";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { cn, timeAgo } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { AccountStatus, CompanyStatus, CompanyType, InternalStaffMember, Plan, ProfileVisibility, Role, UserProfile } from "@/lib/types";

const roleTone: Record<Role, string> = {
  admin: "bg-lime/10 text-lime-soft ring-lime/25",
  seller: "bg-sky-500/10 text-sky-300 ring-sky-500/25",
  buyer: "bg-violet-500/10 text-violet-300 ring-violet-500/25",
};

const statusMeta: Record<AccountStatus, { icon: typeof BadgeCheck; cls: string; key: DictKey }> = {
  ativo: { icon: BadgeCheck, cls: "text-lime-soft bg-lime/10 ring-lime/30", key: "comp.account.ativo" },
  bloqueado: { icon: Ban, cls: "text-rose-300 bg-rose-500/10 ring-rose-500/30", key: "comp.account.bloqueado" },
  suspenso: { icon: PauseCircle, cls: "text-amber-300 bg-amber-500/10 ring-amber-500/30", key: "comp.account.suspenso" },
  teste: { icon: FlaskConical, cls: "text-sky-300 bg-sky-500/10 ring-sky-500/30", key: "comp.account.teste" },
  inativo: { icon: Receipt, cls: "text-rose-300 bg-rose-500/10 ring-rose-500/30", key: "comp.account.inativo" },
};

/** Só 2 papéis ficam escolhíveis pelo ADM — "buyer" é reaproveitado como o valor interno de "Comum" (mesmo default usado no cadastro desde que a distinção comprador/vendedor saiu da UX). */
const roleOptions: Role[] = ["buyer", "admin"];
const statusOptions: AccountStatus[] = ["ativo", "teste", "suspenso", "bloqueado", "inativo"];

function roleLabel(t: (k: DictKey) => string, r: Role) {
  return r === "buyer" ? t("role.common") : t(`role.${r}` as DictKey);
}

/**
 * Ficha de empresa saindo do modal de usuário. `existingId` nulo = criar do zero,
 * que é o caminho de transformar uma conta comum em empresa.
 */
interface CompanyEdit {
  existingId: string | null;
  name: string;
  type: CompanyType;
  country: string;
  city?: string;
  status: CompanyStatus;
  accessGranted: boolean;
  plan: Plan;
  contactName: string;
  contactEmail: string;
}

const companyTypeOptions: CompanyType[] = ["comprador", "vendedor", "ambos", "parceiro"];
const companyStatusOptions: CompanyStatus[] = ["verificada", "validacao", "suspensa"];
const planOptions: Plan[] = ["standard", "inteligencia", "max"];

/**
 * Gestão de usuários dentro do Banco das Empresas (só ADM): lista todas as contas
 * do banco e permite mudar papel, status de acesso e editar o perfil inteiro.
 * Depende do backend real (Supabase) — em modo demo não existe lista compartilhada.
 */
export function UsersPanel() {
  const { t, lang } = useI18n();
  const { user, supabaseEnabled, adminListUsers, adminUpdateUser, adminDeleteUser } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [expelling, setExpelling] = useState<UserProfile | null>(null);
  /** Promover conta pra Equipe interna (ou editar o cargo/páginas de quem já está). */
  const { internalStaff, deleteInternalStaff, teamMembers, addCompany, updateCompany } = useData();
  const [staffModal, setStaffModal] = useState<
    { member: InternalStaffMember | null; prefill?: { name: string; email: string; avatarUrl?: string } } | null
  >(null);
  const staffByEmail = useMemo(
    () => new Map(internalStaff.map((m) => [m.email.toLowerCase(), m])),
    [internalStaff],
  );

  /** Modo demo: as "contas" disponíveis são o próprio ADM logado + as pessoas cadastradas nas empresas. */
  const demoPeople = useMemo(() => {
    const list = teamMembers.map((m) => ({ name: m.name, email: m.email, cargo: m.role }));
    if (user && !list.some((x) => x.email.toLowerCase() === user.email.toLowerCase())) {
      list.unshift({ name: user.name, email: user.email, cargo: "Administrador" });
    }
    return list;
  }, [teamMembers, user]);

  useEffect(() => {
    if (!supabaseEnabled) {
      setLoading(false);
      return;
    }
    adminListUsers().then((list) => {
      setUsers(list);
      setLoading(false);
    });
  }, [supabaseEnabled, adminListUsers]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return users;
    return users.filter((u) => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term));
  }, [users, q]);

  const save = useCallback(
    async (u: UserProfile, patch: Partial<UserProfile>) => {
      setSavingId(u.id);
      try {
        await adminUpdateUser(u.id, patch);
        setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, ...patch } : x)));
        toast(t("users.saved"), "success");
      } catch {
        toast(t("login.err.generic"), "error");
      } finally {
        setSavingId(null);
      }
    },
    [adminUpdateUser, toast, t],
  );

  function changeRole(u: UserProfile, role: Role) {
    const enabledRoles = Array.from(new Set<Role>([...u.enabledRoles, role]));
    save(u, { role, enabledRoles });
  }

  async function expel(u: UserProfile) {
    setSavingId(u.id);
    setExpelling(null);
    try {
      await adminDeleteUser(u.id);
      setUsers((list) => list.filter((x) => x.id !== u.id));
      toast(t("users.expelled"), "error");
    } catch (e) {
      toast(e instanceof Error ? e.message : t("login.err.generic"), "error");
    } finally {
      setSavingId(null);
    }
  }

  // Sem backend real não existe lista de contas de verdade — mas dá pra montar a Equipe interna
  // a partir das pessoas cadastradas nas empresas, que é o que essa tela precisa oferecer.
  if (!supabaseEnabled) {
    return (
      <div className="mt-5">
        <div className="card-surface flex items-start gap-3 p-4">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div>
            <p className="text-[0.88rem] font-medium text-text">{t("users.demo.title")}</p>
            <p className="mt-1 text-[0.82rem] text-dim">
              {t("users.demo.body")} Enquanto isso, dá pra montar a Equipe interna com as pessoas já cadastradas nas empresas.
            </p>
          </div>
        </div>

        <div className="mt-3.5 space-y-2.5">
          {demoPeople.map((u) => {
            const staff = staffByEmail.get(u.email.toLowerCase());
            return (
              <div key={u.email} className="card-surface flex flex-wrap items-center gap-3 p-3.5">
                <Avatar name={u.name} size={38} />
                <div className="min-w-[170px] flex-1">
                  <p className="text-[0.86rem] font-medium text-text">{u.name}</p>
                  <p className="truncate text-[0.76rem] text-dim">{u.email}</p>
                </div>
                <Badge className="bg-surface-3 text-muted ring-line-2">{u.cargo}</Badge>
                {staff && (
                  <Badge className="bg-lime/10 text-lime-soft ring-lime/25" dot="bg-lime">
                    {staff.cargo || "Equipe interna"}
                  </Badge>
                )}
                {staff ? (
                  <>
                    <button
                      onClick={() => setStaffModal({ member: staff })}
                      title="Editar cargo e páginas na Equipe interna"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-lime/30 bg-lime/[0.07] text-lime-soft transition-colors hover:border-lime/50"
                    >
                      <Users2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        deleteInternalStaff(staff.id);
                        toast(`${u.name} saiu da Equipe interna`, "error");
                      }}
                      title="Tirar da Equipe interna"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted transition-colors hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <UserPlus className="h-4 w-4 rotate-45" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setStaffModal({ member: null, prefill: { name: u.name, email: u.email } })}
                    title="Colocar na Equipe interna"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
                  >
                    <UserPlus className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <AnimatePresence>
          {staffModal && (
            <InternalStaffModal
              member={staffModal.member}
              prefill={staffModal.prefill}
              onClose={() => setStaffModal(null)}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 sm:w-72">
        <Search className="h-4 w-4 text-dim" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("common.search")}
          className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
        />
      </div>

      {loading ? (
        <p className="mt-4 text-[0.86rem] text-dim">{t("common.loading")}</p>
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState label={t("users.empty")} />
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {filtered.map((u) => {
            const St = statusMeta[u.status ?? "ativo"];
            const isSelf = u.id === user?.id;
            const staff = staffByEmail.get(u.email.toLowerCase());
            return (
              <motion.div
                key={u.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("card-surface flex flex-wrap items-center gap-3 p-3.5", savingId === u.id && "opacity-60")}
              >
                <Avatar name={u.name} url={u.avatarUrl} size={38} />
                <div className="min-w-[170px] flex-1">
                  <p className="flex items-center gap-2 text-[0.86rem] font-medium text-text">
                    {u.name}
                    {isSelf && <Badge className="bg-surface-3 text-dim ring-line-2">{t("users.you")}</Badge>}
                  </p>
                  <p className="truncate text-[0.76rem] text-dim">{u.email}</p>
                </div>

                <Badge className={cn("ring-1", St.cls)}>
                  <St.icon className="h-3 w-3" />
                  {t(St.key)}
                </Badge>
                <Badge className={roleTone[u.role]}>{roleLabel(t, u.role)}</Badge>
                {staff && (
                  <Badge className="bg-lime/10 text-lime-soft ring-lime/25" dot="bg-lime">
                    {staff.cargo || "Equipe interna"}
                  </Badge>
                )}
                <p className="hidden w-24 shrink-0 text-[0.72rem] text-dim lg:block">{timeAgo(u.createdAt, lang)}</p>

                <Select
                  value={u.role}
                  disabled={isSelf || savingId === u.id}
                  onChange={(e) => changeRole(u, e.target.value as Role)}
                  className="w-36 shrink-0"
                  title={t("users.role")}
                >
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {roleLabel(t, r)}
                    </option>
                  ))}
                </Select>

                <Select
                  value={u.status ?? "ativo"}
                  disabled={isSelf || savingId === u.id}
                  onChange={(e) => save(u, { status: e.target.value as AccountStatus })}
                  className="w-36 shrink-0"
                  title={t("users.status")}
                >
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {t(statusMeta[s].key)}
                    </option>
                  ))}
                </Select>

                {staff ? (
                  <>
                    <button
                      onClick={() => setStaffModal({ member: staff })}
                      title="Editar cargo e páginas na Equipe interna"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-lime/30 bg-lime/[0.07] text-lime-soft transition-colors hover:border-lime/50"
                    >
                      <Users2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        deleteInternalStaff(staff.id);
                        toast(`${u.name} saiu da Equipe interna`, "error");
                      }}
                      title="Tirar da Equipe interna"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted transition-colors hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <UserPlus className="h-4 w-4 rotate-45" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setStaffModal({ member: null, prefill: { name: u.name, email: u.email, avatarUrl: u.avatarUrl } })}
                    title="Colocar na Equipe interna"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
                  >
                    <UserPlus className="h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={() => setEditing(u)}
                  title={t("common.edit")}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setExpelling(u)}
                  disabled={isSelf || savingId === u.id}
                  title={t("users.expel")}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-muted transition-colors hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-40 disabled:hover:border-line-2 disabled:hover:text-muted"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {expelling && (
          <ConfirmDialog
            title={t("users.expel")}
            description={t("users.expel.confirm").replace("{name}", expelling.name)}
            confirmLabel={t("users.expel")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => expel(expelling)}
            onCancel={() => setExpelling(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {staffModal && (
          <InternalStaffModal
            member={staffModal.member}
            prefill={staffModal.prefill}
            onClose={() => setStaffModal(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editing && (
          <UserEditModal
            user={editing}
            onClose={() => setEditing(null)}
            onSave={(patch, companyPatch) => {
              // A ficha da empresa é gravada antes do perfil: se ela for nova, o id só
              // existe depois de criada, e é ele que o perfil precisa guardar em companyId.
              let finalPatch = patch;
              if (companyPatch) {
                const { existingId, ...fields } = companyPatch;
                if (existingId) {
                  updateCompany(existingId, fields);
                  finalPatch = { ...patch, companyId: existingId };
                } else {
                  const created = addCompany({
                    name: fields.name,
                    type: fields.type,
                    country: fields.country,
                    contactName: fields.contactName,
                    contactEmail: fields.contactEmail,
                  });
                  // addCompany nasce com os defaults de conta nova (em validação, sem
                  // acesso): o que o ADM escolheu no formulário entra logo em seguida.
                  updateCompany(created.id, {
                    city: fields.city,
                    status: fields.status,
                    accessGranted: fields.accessGranted,
                    plan: fields.plan,
                  });
                  finalPatch = { ...patch, companyId: created.id };
                }
              }
              save(editing, finalPatch);
              setEditing(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/** Modal de edição completa do perfil de um usuário (ADM). */
function UserEditModal({
  user,
  onClose,
  onSave,
}: {
  user: UserProfile;
  onClose: () => void;
  onSave: (patch: Partial<UserProfile>, companyPatch: CompanyEdit | null) => void;
}) {
  const { t } = useI18n();
  const { companies } = useData();
  const [name, setName] = useState(user.name);
  const [company, setCompany] = useState(user.company ?? "");
  const [position, setPosition] = useState(user.position ?? "");
  const [country, setCountry] = useState(user.country ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [role, setRole] = useState<Role>(user.role);
  const [status, setStatus] = useState<AccountStatus>(user.status ?? "ativo");
  const [visibility, setVisibility] = useState<ProfileVisibility>(user.visibility);

  /* ---------- Ficha de empresa ---------- */
  const linked = companies.find((c) => c.id === user.companyId) ?? null;
  // Conta é empresa quando tem ficha ligada; sem ficha, o ADM pode criar uma aqui —
  // é o que transforma um perfil comum em empresa sem sair da tela de usuários.
  const [isCompany, setIsCompany] = useState(!!linked);
  const [cName, setCName] = useState(linked?.name ?? user.company ?? "");
  const [cType, setCType] = useState<CompanyType>(linked?.type ?? "ambos");
  const [cCountry, setCCountry] = useState(linked?.country ?? user.country ?? "Brasil");
  const [cCity, setCCity] = useState(linked?.city ?? "");
  const [cStatus, setCStatus] = useState<CompanyStatus>(linked?.status ?? "validacao");
  const [cAccess, setCAccess] = useState(linked?.accessGranted ?? false);
  const [cPlan, setCPlan] = useState<Plan>(linked?.plan ?? "standard");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const companyName = cName.trim();
    // Marcar "é empresa" sem dar nome não cria ficha nenhuma — melhor não gravar
    // uma empresa sem nome no banco do que aceitar o formulário pela metade.
    const companyPatch: CompanyEdit | null =
      isCompany && companyName
        ? {
            existingId: linked?.id ?? null,
            name: companyName,
            type: cType,
            country: cCountry,
            city: cCity.trim() || undefined,
            status: cStatus,
            accessGranted: cAccess,
            plan: cPlan,
            contactName: name.trim() || user.name,
            contactEmail: user.email,
          }
        : null;

    onSave(
      {
        name: name.trim() || user.name,
        // O texto livre "empresa" do perfil acompanha a ficha, pra não ficarem divergentes.
        company: companyPatch ? companyPatch.name : company.trim() || undefined,
        position: position.trim() || undefined,
        country: country.trim() || undefined,
        phone: phone.trim() || undefined,
        bio: bio.trim() || undefined,
        role,
        enabledRoles: Array.from(new Set<Role>([...user.enabledRoles, role])),
        status,
        visibility,
        noCompany: companyPatch ? false : user.noCompany,
      },
      companyPatch,
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[170] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <UserCog className="h-5 w-5 text-lime-soft" /> {t("users.edit.title")}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 truncate text-[0.8rem] text-dim">{user.email}</p>

        <form onSubmit={submit} className="space-y-4">
          <Field label={t("login.name")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("users.role")}>
              <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {t(`role.${r}` as DictKey)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("users.status")} hint={t("users.status.hint")}>
              <Select value={status} onChange={(e) => setStatus(e.target.value as AccountStatus)}>
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {t(statusMeta[s].key)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("login.company")}>
              <Input value={company} onChange={(e) => setCompany(e.target.value)} />
            </Field>
            <Field label={t("profile.position")}>
              <Input value={position} onChange={(e) => setPosition(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("opp.field.country")}>
              <Input value={country} onChange={(e) => setCountry(e.target.value)} />
            </Field>
            <Field label={t("opp.field.contactPhone")}>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
          </div>
          <Field label={t("profile.bio")}>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} />
          </Field>
          <Field label={t("profile.visibility")}>
            <Select value={visibility} onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}>
              <option value="public">{t("profile.vis.public")}</option>
              <option value="private">{t("profile.vis.private")}</option>
            </Select>
          </Field>

          {/* ---------- Empresa ---------- */}
          <div className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={isCompany}
                onChange={(e) => setIsCompany(e.target.checked)}
                className="mt-0.5 accent-lime"
              />
              <span>
                <span className="block text-[0.84rem] font-medium text-text">
                  Esta conta é uma empresa
                </span>
                <span className="block text-[0.74rem] leading-snug text-dim">
                  {linked
                    ? "Editar a ficha da empresa no Banco das Empresas."
                    : "Marque para criar a ficha e transformar este perfil comum em empresa."}
                </span>
              </span>
            </label>

            {isCompany && (
              <div className="mt-3.5 space-y-4 border-t border-line pt-3.5">
                <Field label="Nome da empresa">
                  <Input
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="Ex: FKF Materiais Ltda"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Atuação">
                    <Select value={cType} onChange={(e) => setCType(e.target.value as CompanyType)}>
                      {companyTypeOptions.map((ct) => (
                        <option key={ct} value={ct}>
                          {t(`comp.type.${ct}` as DictKey)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Situação na rede">
                    <Select value={cStatus} onChange={(e) => setCStatus(e.target.value as CompanyStatus)}>
                      {companyStatusOptions.map((cs) => (
                        <option key={cs} value={cs}>
                          {t(`comp.status.${cs}` as DictKey)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t("opp.field.country")}>
                    <Input value={cCountry} onChange={(e) => setCCountry(e.target.value)} />
                  </Field>
                  <Field label="Cidade">
                    <Input value={cCity} onChange={(e) => setCCity(e.target.value)} />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Plano">
                    <Select value={cPlan} onChange={(e) => setCPlan(e.target.value as Plan)}>
                      {planOptions.map((p) => (
                        <option key={p} value={p}>
                          {t(`plan.${p}` as DictKey)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Acesso liberado">
                    <Select
                      value={cAccess ? "sim" : "nao"}
                      onChange={(e) => setCAccess(e.target.value === "sim")}
                    >
                      <option value="sim">Liberado</option>
                      <option value="nao">Bloqueado</option>
                    </Select>
                  </Field>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={cn(buttonCls("ghost", "sm"))}>
              {t("common.cancel")}
            </button>
            <button type="submit" className={cn(buttonCls("lime", "sm"))}>
              {t("common.save")}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
