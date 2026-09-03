"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  Star,
  Globe,
  Handshake,
  Search,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Lock,
  Unlock,
  Trash2,
  Pencil,
  BadgeCheck,
  Ban,
  PauseCircle,
  FlaskConical,
  Receipt,
  X,
  Plus,
  Crown,
  Users,
  UserPlus,
  Mail,
  Phone,
  Briefcase,
  Sparkles,
  ChevronLeft,
  Tags,
  CalendarClock,
  Clock,
  Check,
  XCircle,
} from "lucide-react";
import { PageHeader, KpiCard, Timestamps, RatingBadge } from "@/components/common";
import { UsersPanel } from "@/components/admin/users-panel";
import { InternalStaffPanel } from "@/components/admin/internal-staff-panel";
import { Input, Badge, Field, Select, Switch, ConfirmDialog, Textarea, Avatar, buttonCls } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { familyCover, familyList, familyMeta, planMeta, PLAN_TOOLS } from "@/lib/meta";
import { navItems } from "@/lib/nav";
import { useNotifications } from "@/lib/notifications";
import { compact, cn, timeAgo, formatDateTime } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { AccountStatus, Company, CompanyClient, CompanyStatus, CompanyType, Lang, MaterialFamily, Opportunity, Plan, TeamMember, ToolKey } from "@/lib/types";

const pageChoices = navItems.filter((i) => !i.alwaysVisible && (i.roles.includes("buyer") || i.roles.includes("seller")));
const allToolKeys: ToolKey[] = ["crm", "ai", "metrics"];
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

const statusMeta: Record<CompanyStatus, { icon: typeof ShieldCheck; cls: string; key: DictKey }> = {
  verificada: { icon: ShieldCheck, cls: "text-lime-soft bg-lime/10 ring-lime/30", key: "comp.status.verificada" },
  validacao: { icon: ShieldAlert, cls: "text-amber-300 bg-amber-500/10 ring-amber-500/30", key: "comp.status.validacao" },
  suspensa: { icon: ShieldX, cls: "text-rose-300 bg-rose-500/10 ring-rose-500/30", key: "comp.status.suspensa" },
};

const accountMeta: Record<AccountStatus, { icon: typeof BadgeCheck; cls: string; key: DictKey }> = {
  ativo: { icon: BadgeCheck, cls: "text-lime-soft bg-lime/10 ring-lime/30", key: "comp.account.ativo" },
  bloqueado: { icon: Ban, cls: "text-rose-300 bg-rose-500/10 ring-rose-500/30", key: "comp.account.bloqueado" },
  suspenso: { icon: PauseCircle, cls: "text-amber-300 bg-amber-500/10 ring-amber-500/30", key: "comp.account.suspenso" },
  teste: { icon: FlaskConical, cls: "text-sky-300 bg-sky-500/10 ring-sky-500/30", key: "comp.account.teste" },
  inativo: { icon: Receipt, cls: "text-rose-300 bg-rose-500/10 ring-rose-500/30", key: "comp.account.inativo" },
};

export default function CompaniesPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === "admin";

  const { companies: list, toggleCompanyAccess, updateCompany, deleteCompany } = useData();
  const [view, setView] = useState<"companies" | "users" | "staff">("companies");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | CompanyStatus | "pendentes">("all");
  const [editing, setEditing] = useState<Company | null>(null);
  const [expelling, setExpelling] = useState<Company | null>(null);
  const [viewing, setViewing] = useState<Company | null>(null);

  const pendingCount = list.filter((c) => c.accountStatus === "teste").length;

  const filtered = useMemo(
    () =>
      list.filter(
        (c) =>
          (filter === "all"
            ? true
            : filter === "pendentes"
              ? c.accountStatus === "teste"
              : c.status === filter) &&
          (c.name.toLowerCase().includes(q.toLowerCase()) ||
            c.country.toLowerCase().includes(q.toLowerCase())),
      ),
    [list, q, filter],
  );

  const countries = new Set(list.map((c) => c.country)).size;
  const verified = list.filter((c) => c.status === "verificada").length;
  const capacity = list.reduce((a, c) => a + c.capacityTonYear, 0);

  function toggleAccess(c: Company) {
    toggleCompanyAccess(c.id);
    toast(c.accessGranted ? t("comp.revoke") : t("comp.grant"), c.accessGranted ? "error" : "success");
  }

  function toggleAdmin(c: Company) {
    updateCompany(c.id, { isNetworkAdmin: !c.isNetworkAdmin });
    toast(c.isNetworkAdmin ? t("comp.removeAdmin") : t("comp.makeAdmin"), c.isNetworkAdmin ? "info" : "success");
  }

  function approve(c: Company) {
    updateCompany(c.id, { accountStatus: "ativo", accessGranted: true });
    toast(t("comp.approved"), "success");
  }

  function remove(c: Company) {
    const removedDeals = deleteCompany(c.id);
    toast(
      removedDeals > 0
        ? `${t("comp.expelled")}: ${removedDeals} ${t("nav.pipeline").toLowerCase()}`
        : t("comp.expelled"),
      "error",
    );
    setExpelling(null);
  }

  return (
    <div>
      <PageHeader title={t("comp.title")} subtitle={t("comp.subtitle")} />

      {isAdmin && (
        <div className="mb-5 inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-line-2 bg-surface-2 p-1">
          {(["companies", "users", "staff"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[0.82rem] font-medium transition-colors",
                view === v ? "bg-lime text-lime-ink" : "text-muted hover:text-text",
              )}
            >
              {v === "companies" ? <Building2 className="h-3.5 w-3.5" /> : v === "users" ? <Users className="h-3.5 w-3.5" /> : <Briefcase className="h-3.5 w-3.5" />}
              {v === "companies" ? t("comp.title") : v === "users" ? t("users.tab") : "Equipe interna"}
            </button>
          ))}
        </div>
      )}

      {isAdmin && view === "users" && <UsersPanel />}
      {isAdmin && view === "staff" && <InternalStaffPanel />}

      {view === "companies" && (
        <>
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <KpiCard label={t("comp.title")} value={String(list.length)} icon={<Building2 className="h-[18px] w-[18px]" />} info={t("tip.comp.total")} />
        <KpiCard label={t("comp.status.verificada")} value={String(verified)} icon={<ShieldCheck className="h-[18px] w-[18px]" />} accent="sky" info={t("tip.comp.verified")} />
        <KpiCard label="Países" value={String(countries)} icon={<Globe className="h-[18px] w-[18px]" />} accent="violet" info={t("tip.comp.countries")} />
        <KpiCard label={t("comp.capacity")} value={`${compact(capacity, lang)} t/a`} icon={<Handshake className="h-[18px] w-[18px]" />} accent="amber" info={t("tip.comp.capacity")} />
      </div>

      {/* filtros */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 sm:w-72">
          <Search className="h-4 w-4 text-dim" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "verificada", "validacao", "suspensa"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-pill px-3 py-1.5 text-[0.78rem] transition-colors",
                filter === f ? "bg-text text-bg font-medium" : "border border-line-2 bg-surface-2 text-muted hover:text-text",
              )}
            >
              {f === "all" ? t("common.all") : t(statusMeta[f].key)}
            </button>
          ))}
          <button
            onClick={() => setFilter("pendentes")}
            className={cn(
              "rounded-pill px-3 py-1.5 text-[0.78rem] transition-colors",
              filter === "pendentes" ? "bg-text text-bg font-medium" : "border border-sky-500/30 bg-sky-500/10 text-sky-300 hover:text-sky-200",
            )}
          >
            {t("comp.pending")} ({pendingCount})
          </button>
        </div>
      </div>

      {/* grade de cards quadrados */}
      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((c) => {
          const St = statusMeta[c.status];
          const Ac = accountMeta[c.accountStatus];
          return (
            <motion.div
              key={c.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => setViewing(c)}
              className="card-surface spot flex cursor-pointer flex-col p-4 transition-colors hover:border-lime/30"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface-3 font-display text-base text-lime-soft">
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="flex flex-col items-end gap-1.5">
                  <Badge className={cn("ring-1", St.cls)}><St.icon className="h-3 w-3" />{t(St.key)}</Badge>
                  <Badge className={cn("ring-1", Ac.cls)}><Ac.icon className="h-3 w-3" />{t(Ac.key)}</Badge>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5">
                <p className="truncate font-medium text-text">{c.name}</p>
                {!c.accessGranted && <Lock className="h-3.5 w-3.5 shrink-0 text-dim" />}
                {c.isNetworkAdmin && (
                  <span title={t("comp.networkAdmin")}>
                    <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  </span>
                )}
              </div>
              <p className="truncate text-[0.78rem] text-dim">
                {c.city ? `${c.city} · ` : ""}{c.country} · {t(`comp.type.${c.type}` as DictKey)}
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1">
                {c.families.slice(0, 4).map((f) => (
                  <span key={f} className="grid h-7 w-7 place-items-center rounded-lg bg-surface-2 ring-1 ring-inset ring-line-2" title={t(familyMeta[f].key as DictKey)} style={{ color: familyMeta[f].accent }}>
                    <FamilyIcon family={f} className="h-3.5 w-3.5" />
                  </span>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
                  <div className="flex items-center justify-center"><RatingBadge rating={c.rating} size="sm" /></div>
                  <div className="mt-1 text-[0.58rem] text-dim">{t("comp.rating")}</div>
                </div>
                <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
                  <div className="text-[0.8rem] font-medium text-text">{c.dealsCount}</div>
                  <div className="text-[0.58rem] text-dim">{t("comp.deals")}</div>
                </div>
                <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
                  <div className="text-[0.8rem] font-medium text-text">{compact(c.capacityTonYear, lang)}</div>
                  <div className="text-[0.58rem] text-dim">t/ano</div>
                </div>
              </div>

              <div className="mt-3 border-t border-line pt-2.5">
                <Timestamps createdAt={c.createdAt} updatedAt={c.updatedAt} compact />
              </div>

              {isAdmin && c.accountStatus === "teste" && (
                <div onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => approve(c)}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-lime px-3 py-2 text-[0.82rem] font-semibold text-lime-ink transition-all hover:brightness-110"
                  >
                    <BadgeCheck className="h-4 w-4" /> {t("comp.approve")}
                  </button>
                </div>
              )}

              {isAdmin && (
                <div className="mt-2.5 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <IconBtn onClick={() => toggleAccess(c)} title={c.accessGranted ? t("comp.revoke") : t("comp.grant")} className="flex-1">
                    {c.accessGranted ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                  </IconBtn>
                  <IconBtn onClick={() => toggleAdmin(c)} title={c.isNetworkAdmin ? t("comp.removeAdmin") : t("comp.makeAdmin")} active={c.isNetworkAdmin} className="flex-1">
                    <Crown className="h-4 w-4" />
                  </IconBtn>
                  <IconBtn onClick={() => setEditing(c)} title={t("common.edit")} className="flex-1">
                    <Pencil className="h-4 w-4" />
                  </IconBtn>
                  <IconBtn onClick={() => setExpelling(c)} title={t("comp.expel")} danger className="flex-1">
                    <Trash2 className="h-4 w-4" />
                  </IconBtn>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {!isAdmin && (
        <p className="mt-5 text-center text-[0.78rem] text-dim">
          {t("admin.desc")}
        </p>
      )}
        </>
      )}

      <AnimatePresence>
        {viewing && (
          <CompanyDrawer
            company={viewing}
            onClose={() => setViewing(null)}
            onEdit={() => {
              setEditing(viewing);
              setViewing(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editing && <CompanyModal company={editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {expelling && (
          <ConfirmDialog
            title={t("comp.expel")}
            description={t("comp.expel.confirm").replace("{name}", expelling.name)}
            confirmLabel={t("comp.expel")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => remove(expelling)}
            onCancel={() => setExpelling(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function IconBtn({ children, onClick, title, danger, active, className }: { children: React.ReactNode; onClick: () => void; title: string; danger?: boolean; active?: boolean; className?: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={cn(
        "grid h-8 place-items-center rounded-lg border transition-colors",
        danger
          ? "border-line-2 bg-surface-2 text-dim hover:text-rose-300 hover:border-rose-500/40"
          : active
            ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
            : "border-line-2 bg-surface-2 text-muted hover:text-lime-soft hover:border-lime/40",
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ---------------- Modal de edição ---------------- */
function CompanyModal({ company: c, onClose }: { company: Company; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { updateCompany } = useData();

  const [name, setName] = useState(c.name);
  const [type, setType] = useState<CompanyType>(c.type);
  const [status, setStatus] = useState<CompanyStatus>(c.status);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>(c.accountStatus);
  const [country, setCountry] = useState(c.country);
  const [city, setCity] = useState(c.city ?? "");
  const [capacityTonYear, setCapacityTonYear] = useState(String(c.capacityTonYear));
  const [contactName, setContactName] = useState(c.contactName ?? "");
  const [contactEmail, setContactEmail] = useState(c.contactEmail ?? "");
  const [rating, setRating] = useState(String(c.rating));
  const [families, setFamilies] = useState<MaterialFamily[]>(c.families);
  const [plan, setPlan] = useState<Plan>(c.plan);
  const [pages, setPages] = useState<string[]>(c.permissions?.pages ?? pageChoices.map((i) => i.href));
  const [tools, setTools] = useState<ToolKey[]>(c.permissions?.tools ?? PLAN_TOOLS[c.plan]);

  function toggleFamily(f: MaterialFamily) {
    setFamilies((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  }

  function togglePage(href: string) {
    setPages((prev) => (prev.includes(href) ? prev.filter((x) => x !== href) : [...prev, href]));
  }

  function changePlan(next: Plan) {
    setPlan(next);
    setTools(PLAN_TOOLS[next]);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast(t("comp.title"), "error");
    const allPages = pageChoices.map((i) => i.href);
    updateCompany(c.id, {
      name: name.trim(),
      type,
      status,
      accountStatus,
      country,
      city: city.trim() || undefined,
      capacityTonYear: Number(capacityTonYear) || 0,
      contactName: contactName.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
      rating: Number(rating) || 0,
      families,
      plan,
      permissions: {
        pages: sameSet(pages, allPages) ? undefined : pages,
        tools: sameSet(tools, PLAN_TOOLS[plan]) ? undefined : tools,
      },
    });
    toast(`${t("common.edit")} ✓`, "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{t("common.edit")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("comp.title")}><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label={t("common.status")}>
              <Select value={type} onChange={(e) => setType(e.target.value as CompanyType)}>
                <option value="comprador">{t("comp.type.comprador")}</option>
                <option value="vendedor">{t("comp.type.vendedor")}</option>
                <option value="ambos">{t("comp.type.ambos")}</option>
                <option value="parceiro">{t("comp.type.parceiro")}</option>
              </Select>
            </Field>
            <Field label={t("comp.access")}>
              <Select value={status} onChange={(e) => setStatus(e.target.value as CompanyStatus)}>
                <option value="verificada">{t("comp.status.verificada")}</option>
                <option value="validacao">{t("comp.status.validacao")}</option>
                <option value="suspensa">{t("comp.status.suspensa")}</option>
              </Select>
            </Field>
            <Field label={t("comp.accountStatus")}>
              <Select value={accountStatus} onChange={(e) => setAccountStatus(e.target.value as AccountStatus)}>
                <option value="ativo">{t("comp.account.ativo")}</option>
                <option value="bloqueado">{t("comp.account.bloqueado")}</option>
                <option value="suspenso">{t("comp.account.suspenso")}</option>
                <option value="teste">{t("comp.account.teste")}</option>
                <option value="inativo">{t("comp.account.inativo")}</option>
              </Select>
            </Field>
            <Field label={t("comp.plan")}>
              <Select value={plan} onChange={(e) => changePlan(e.target.value as Plan)}>
                <option value="standard">{t(planMeta.standard.labelKey)}</option>
                <option value="inteligencia">{t(planMeta.inteligencia.labelKey)}</option>
                <option value="max">{t(planMeta.max.labelKey)}</option>
              </Select>
            </Field>
            <Field label={t("opp.field.value")}><Input type="number" min={0} value={capacityTonYear} onChange={(e) => setCapacityTonYear(e.target.value)} /></Field>
            <Field label={t("opp.field.country")}><Input value={country} onChange={(e) => setCountry(e.target.value)} /></Field>
            <Field label="Cidade"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Field>
            <Field label={t("opp.field.contact")}><Input value={contactName} onChange={(e) => setContactName(e.target.value)} /></Field>
            <Field label="E-mail"><Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} /></Field>
            <Field label={t("comp.rating")}><Input type="number" min={0} max={5} step={0.1} value={rating} onChange={(e) => setRating(e.target.value)} /></Field>
          </div>

          <div>
            <span className="mb-2 block text-[0.78rem] font-medium text-muted">{t("opp.field.assetType")}</span>
            <div className="flex flex-wrap gap-1.5">
              {familyList.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleFamily(f)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-pill border px-3 py-1.5 text-[0.78rem] transition-colors",
                    families.includes(f) ? "border-lime/40 bg-lime/10 text-lime-soft" : "border-line-2 bg-surface-2 text-muted",
                  )}
                >
                  <FamilyIcon family={f} className="h-3.5 w-3.5" />
                  {t(familyMeta[f].key as DictKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
            <p className="text-[0.82rem] font-medium text-text">{t("comp.permissions")}</p>
            <p className="mt-0.5 text-[0.72rem] text-dim">{t("comp.permissions.hint")}</p>

            <span className="mt-3 block text-[0.72rem] font-medium uppercase tracking-wide text-dim">{t("comp.permissions.pages")}</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {pageChoices.map((item) => (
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

            <span className="mt-3.5 block text-[0.72rem] font-medium uppercase tracking-wide text-dim">{t("comp.permissions.tools")}</span>
            <div className="mt-1.5 space-y-2">
              {allToolKeys.map((tool) => (
                <div key={tool} className="flex items-center justify-between">
                  <span className="text-[0.82rem] text-text">{t(`tool.${tool}` as DictKey)}</span>
                  <Switch
                    checked={tools.includes(tool)}
                    onChange={(v) => setTools((prev) => (v ? [...prev, tool] : prev.filter((x) => x !== tool)))}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="inline-flex items-center gap-2 rounded-pill bg-lime px-5 py-2.5 text-[0.92rem] font-semibold text-lime-ink"><Plus className="h-4 w-4" /> {t("common.save")}</button>
            <button type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-pill px-5 py-2.5 text-[0.92rem] text-muted hover:bg-surface-2">{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- Drawer da empresa (Visão geral / Equipe / Clientes) ---------------- */
type CompanyTab = "overview" | "team" | "clients" | "review";

function CompanyDrawer({ company: c, onClose, onEdit }: { company: Company; onClose: () => void; onEdit: () => void }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === "admin";
  const {
    teamMembers, addTeamMember, updateTeamMember, deleteTeamMember,
    clients, addClient, updateClient, deleteClient,
    opportunities, approveOpportunity, rejectOpportunity,
    restoreTrashItem,
  } = useData();
  const { push } = useNotifications();

  const [tab, setTab] = useState<CompanyTab>("overview");
  const [memberModal, setMemberModal] = useState<TeamMember | "new" | null>(null);
  const [deletingMember, setDeletingMember] = useState<TeamMember | null>(null);
  const [clientModal, setClientModal] = useState<CompanyClient | "new" | null>(null);
  const [deletingClient, setDeletingClient] = useState<CompanyClient | null>(null);
  const [viewingClient, setViewingClient] = useState<CompanyClient | null>(null);
  const [analysis, setAnalysis] = useState<string[] | null>(null);
  const [alertingMember, setAlertingMember] = useState<TeamMember | null>(null);
  const [rejecting, setRejecting] = useState<Opportunity | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const St = statusMeta[c.status];
  const Ac = accountMeta[c.accountStatus];
  const myTeam = teamMembers.filter((m) => m.companyId === c.id);
  const myClients = clients.filter((cl) => cl.companyId === c.id);
  const myOpportunities = opportunities.filter((o) => o.company === c.name);
  const pendingReview = myOpportunities.filter((o) => o.approval === "pendente");
  const rejectedReview = myOpportunities.filter((o) => o.approval === "recusado");
  const pages = c.permissions?.pages ?? pageChoices.map((i) => i.href);
  const tools = c.permissions?.tools ?? PLAN_TOOLS[c.plan];

  function handleApprove(o: Opportunity) {
    approveOpportunity(o.id, user?.name ?? "ADM");
    push(`${o.title} entrou no Mercado`, "create", o.id, "/mercado");
    toast("Ativo aprovado e publicado no Mercado", "success");
  }

  function handleReject(o: Opportunity) {
    if (!rejectNote.trim()) return;
    rejectOpportunity(o.id, user?.name ?? "ADM", rejectNote.trim());
    push(`${o.title} foi recusado na moderação`, "admin", o.id, "/projetos");
    toast("Ativo recusado", "info");
    setRejecting(null);
    setRejectNote("");
  }

  function openClient(cl: CompanyClient) {
    setViewingClient(cl);
    setAnalysis(null);
  }

  function removeMember(m: TeamMember) {
    const trashId = deleteTeamMember(m.id);
    toast(t("comp.team.deleted"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
    setDeletingMember(null);
  }

  function removeClient(cl: CompanyClient) {
    const trashId = deleteClient(cl.id);
    toast(t("comp.client.deleted"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
    setDeletingClient(null);
    if (viewingClient?.id === cl.id) setViewingClient(null);
  }

  return (
    <Overlay onClose={onClose} align="right">
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-line-2 bg-surface"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-3 font-display text-sm text-lime-soft">
              {c.name.slice(0, 2).toUpperCase()}
            </span>
            <p className="truncate font-medium text-text">{c.name}</p>
          </div>
          <div className="flex items-center gap-1">
            {isAdmin && (
              <IconBtn onClick={onEdit} title={t("common.edit")}>
                <Pencil className="h-4 w-4" />
              </IconBtn>
            )}
            <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-dim hover:text-text">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 border-b border-line px-5 pt-3">
          <DrawerTabBtn active={tab === "overview"} onClick={() => setTab("overview")} label={t("comp.tabs.overview")} />
          <DrawerTabBtn active={tab === "team"} onClick={() => setTab("team")} label={`${t("comp.tabs.team")} (${myTeam.length})`} />
          <DrawerTabBtn
            active={tab === "clients"}
            onClick={() => { setTab("clients"); setViewingClient(null); }}
            label={`${t("comp.tabs.clients")} (${myClients.length})`}
          />
          {isAdmin && (
            <DrawerTabBtn
              active={tab === "review"}
              onClick={() => setTab("review")}
              label={`Revisão${pendingReview.length > 0 ? ` (${pendingReview.length})` : ""}`}
            />
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {tab === "overview" && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-1.5">
                <Badge className={cn("ring-1", St.cls)}><St.icon className="h-3 w-3" />{t(St.key)}</Badge>
                <Badge className={cn("ring-1", Ac.cls)}><Ac.icon className="h-3 w-3" />{t(Ac.key)}</Badge>
                {c.isNetworkAdmin && (
                  <Badge className="ring-1 text-amber-300 bg-amber-500/10 ring-amber-500/30"><Crown className="h-3 w-3" />{t("comp.networkAdmin")}</Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <DrawerStat icon={<Building2 className="h-4 w-4" />} label={t("common.status")} value={t(`comp.type.${c.type}` as DictKey)} />
                <DrawerStat icon={<Globe className="h-4 w-4" />} label={t("opp.field.country")} value={[c.city, c.country].filter(Boolean).join(", ")} />
                <DrawerStat icon={<Sparkles className="h-4 w-4" />} label={t("comp.plan")} value={t(planMeta[c.plan].labelKey)} />
                <DrawerStat icon={<Handshake className="h-4 w-4" />} label={t("comp.capacity")} value={`${compact(c.capacityTonYear, lang)} t/a`} />
                <DrawerStat icon={<Star className="h-4 w-4" />} label={t("comp.rating")} value={String(c.rating)} />
                <DrawerStat icon={<Briefcase className="h-4 w-4" />} label={t("comp.deals")} value={String(c.dealsCount)} />
              </div>

              {(c.contactName || c.contactEmail) && (
                <div>
                  <p className="mb-2 flex items-center gap-2 text-[0.78rem] font-medium text-muted"><Mail className="h-4 w-4 text-lime-soft" /> {t("opp.field.contact")}</p>
                  <div className="rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3">
                    <p className="text-[0.85rem] text-text">{c.contactName || t("common.noInfo")}</p>
                    <p className="text-[0.76rem] text-dim">{c.contactEmail || t("common.noInfo")}</p>
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-medium text-muted">{t("opp.field.assetType")}</p>
                <div className="flex flex-wrap gap-1.5">
                  {c.families.map((f) => (
                    <span key={f} className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-2.5 py-1 text-[0.74rem]" style={{ color: familyMeta[f].accent }}>
                      <FamilyIcon family={f} className="h-3.5 w-3.5" />{t(familyMeta[f].key as DictKey)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
                <p className="text-[0.82rem] font-medium text-text">{t("comp.permissions")}</p>
                <span className="mt-3 block text-[0.7rem] font-medium uppercase tracking-wide text-dim">{t("comp.permissions.pages")}</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {pageChoices.filter((i) => pages.includes(i.href)).map((i) => (
                    <Badge key={i.href} className="bg-surface-3 text-muted ring-line-2">{t(i.labelKey)}</Badge>
                  ))}
                </div>
                <span className="mt-3 block text-[0.7rem] font-medium uppercase tracking-wide text-dim">{t("comp.permissions.tools")}</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {tools.length === 0 && <span className="text-[0.76rem] text-dim">{t("common.none")}</span>}
                  {tools.map((tool) => (
                    <Badge key={tool} className="bg-surface-3 text-muted ring-line-2">{t(`tool.${tool}` as DictKey)}</Badge>
                  ))}
                </div>
              </div>

              <Timestamps createdAt={c.createdAt} updatedAt={c.updatedAt} />
            </div>
          )}

          {tab === "team" && (
            <div>
              {isAdmin && (
                <button
                  onClick={() => setMemberModal("new")}
                  className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-2 bg-surface-2 px-3 py-2.5 text-[0.82rem] text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
                >
                  <UserPlus className="h-4 w-4" /> {t("comp.team.add")}
                </button>
              )}
              {myTeam.length === 0 ? (
                <p className="text-[0.82rem] text-dim">{t("comp.team.empty")}</p>
              ) : (
                <div className="space-y-2">
                  {myTeam.map((m) => (
                    <div key={m.id} className="flex items-center gap-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3">
                      <Avatar name={m.name} size={34} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-[0.85rem] text-text">{m.name}</p>
                          {m.isOwner && <Badge className="shrink-0 bg-amber-500/10 text-amber-300 ring-amber-500/30">{t("comp.team.owner")}</Badge>}
                        </div>
                        <p className="truncate text-[0.74rem] text-dim">{m.role} · {m.email}</p>
                      </div>
                      {isAdmin && (
                        <div className="flex shrink-0 items-center gap-1">
                          <IconBtn onClick={() => setAlertingMember(m)} title={t("alert.send")}><ShieldAlert className="h-3.5 w-3.5" /></IconBtn>
                          <IconBtn onClick={() => setMemberModal(m)} title={t("common.edit")}><Pencil className="h-3.5 w-3.5" /></IconBtn>
                          <IconBtn onClick={() => setDeletingMember(m)} title={t("common.delete")} danger><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "clients" && (
            viewingClient ? (
              <div>
                <button onClick={() => setViewingClient(null)} className="mb-3 flex items-center gap-1.5 text-[0.8rem] text-muted hover:text-text">
                  <ChevronLeft className="h-4 w-4" /> {t("comp.client.back")}
                </button>

                <div className="flex items-center gap-3">
                  <Avatar name={viewingClient.name} size={44} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-text">{viewingClient.name}</p>
                    {viewingClient.segment && <p className="truncate text-[0.78rem] text-dim">{viewingClient.segment}</p>}
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.82rem] text-muted">
                    <Mail className="h-4 w-4 shrink-0 text-lime-soft" /> {viewingClient.email || t("common.noInfo")}
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.82rem] text-muted">
                    <Phone className="h-4 w-4 shrink-0 text-lime-soft" /> {viewingClient.phone || t("common.noInfo")}
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.82rem] text-muted">
                    <Tags className="h-4 w-4 shrink-0 text-lime-soft" /> {viewingClient.segment || t("common.noInfo")}
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5 text-[0.82rem] text-muted">
                    <CalendarClock className="h-4 w-4 shrink-0 text-lime-soft" /> {t("comp.client.since")}: {formatDateTime(viewingClient.createdAt, lang)}
                  </div>
                  {viewingClient.notes && (
                    <div className="rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5">
                      <p className="mb-1 text-[0.68rem] uppercase tracking-wide text-dim">{t("comp.client.field.notes")}</p>
                      <p className="text-[0.82rem] leading-relaxed text-muted">{viewingClient.notes}</p>
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="mt-3 flex items-center gap-1.5">
                    <IconBtn onClick={() => setClientModal(viewingClient)} title={t("common.edit")} className="flex-1">
                      <Pencil className="h-4 w-4" />
                    </IconBtn>
                    <IconBtn onClick={() => setDeletingClient(viewingClient)} title={t("common.delete")} danger className="flex-1">
                      <Trash2 className="h-4 w-4" />
                    </IconBtn>
                  </div>
                )}

                <button
                  onClick={() => setAnalysis(analyzeClient(viewingClient, lang, t))}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-lime px-3 py-2.5 text-[0.85rem] font-semibold text-lime-ink transition-all hover:brightness-110"
                >
                  <Sparkles className="h-4 w-4" /> {t("comp.client.analyze")}
                </button>

                {analysis && (
                  <div className="mt-3 rounded-xl border border-line-2 bg-surface-2 p-3.5">
                    <p className="text-[0.78rem] font-medium text-text">{t("comp.client.analysis.title")}</p>
                    <ul className="mt-2 space-y-1.5">
                      {analysis.map((line, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-[0.8rem] leading-relaxed text-muted">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-lime-soft" />{line}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2.5 text-[0.68rem] italic text-dim">{t("comp.client.analysis.disclaimer")}</p>
                  </div>
                )}
              </div>
            ) : (
              <div>
                {isAdmin && (
                  <button
                    onClick={() => setClientModal("new")}
                    className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-2 bg-surface-2 px-3 py-2.5 text-[0.82rem] text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
                  >
                    <UserPlus className="h-4 w-4" /> {t("comp.client.add")}
                  </button>
                )}
                {myClients.length === 0 ? (
                  <p className="text-[0.82rem] text-dim">{t("comp.client.empty")}</p>
                ) : (
                  <div className="space-y-2">
                    {myClients.map((cl) => (
                      <button
                        key={cl.id}
                        onClick={() => openClient(cl)}
                        className="flex w-full items-center gap-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3 text-left transition-colors hover:border-lime/30"
                      >
                        <Avatar name={cl.name} size={34} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.85rem] text-text">{cl.name}</p>
                          <p className="truncate text-[0.74rem] text-dim">{cl.segment || t("comp.client.field.segment")}</p>
                        </div>
                        <ChevronLeft className="h-4 w-4 shrink-0 rotate-180 text-dim" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {tab === "review" && (
            <div className="space-y-5">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-medium text-muted">
                  <Clock className="h-3.5 w-3.5 text-amber-300" /> Aguardando aprovação ({pendingReview.length})
                </p>
                {pendingReview.length === 0 ? (
                  <p className="rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3 text-[0.8rem] text-dim">
                    Nenhum ativo desta empresa esperando revisão.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {pendingReview.map((o) => (
                      <div key={o.id} className="overflow-hidden rounded-xl border border-line-2 bg-surface-2">
                        <div className="flex gap-3 p-3">
                          <img src={o.imageUrl ?? familyCover(o.family)} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[0.84rem] font-medium text-text">{o.title}</p>
                            <p className="truncate text-[0.72rem] text-dim">
                              {t(familyMeta[o.family].key as DictKey)} · enviado {timeAgo(o.createdAt, lang)}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2 border-t border-line px-3 py-2.5">
                          <button onClick={() => handleApprove(o)} className={buttonCls("lime", "sm")}>
                            <Check className="h-3.5 w-3.5" /> Aprovar
                          </button>
                          <button onClick={() => { setRejecting(o); setRejectNote(""); }} className={buttonCls("ghost", "sm")}>
                            <X className="h-3.5 w-3.5" /> Recusar
                          </button>
                        </div>
                        {rejecting?.id === o.id && (
                          <div className="space-y-2 border-t border-line bg-surface p-3">
                            <Textarea
                              value={rejectNote}
                              onChange={(e) => setRejectNote(e.target.value)}
                              placeholder="Motivo da recusa. Quem cadastrou vai ler isso em Projetos."
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button onClick={() => handleReject(o)} disabled={!rejectNote.trim()} className={buttonCls("ghost", "sm", "border-rose-500/40 text-rose-300")}>
                                Confirmar recusa
                              </button>
                              <button onClick={() => { setRejecting(null); setRejectNote(""); }} className={buttonCls("dark", "sm")}>
                                {t("common.cancel")}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {rejectedReview.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-medium text-muted">
                    <XCircle className="h-3.5 w-3.5 text-rose-300" /> Recusados ({rejectedReview.length})
                  </p>
                  <div className="space-y-2">
                    {rejectedReview.map((o) => (
                      <div key={o.id} className="rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3">
                        <p className="text-[0.84rem] text-text">{o.title}</p>
                        <p className="mt-0.5 text-[0.72rem] text-dim">
                          Recusado {o.reviewedAt ? timeAgo(o.reviewedAt, lang) : ""} · {o.reviewedBy ?? t("common.noInfo")}
                        </p>
                        {o.reviewNote && <p className="mt-1.5 text-[0.78rem] italic text-muted">"{o.reviewNote}"</p>}
                        <p className="mt-2 text-[0.72rem] text-dim">O dono pode editar e reenviar, ou excluir, em Projetos.</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {memberModal && (
          <TeamMemberModal
            companyId={c.id}
            member={memberModal === "new" ? null : memberModal}
            onSave={(input) => {
              if (memberModal === "new") addTeamMember(input);
              else updateTeamMember(memberModal.id, input);
              toast(t("comp.team.saved"), "success");
              setMemberModal(null);
            }}
            onClose={() => setMemberModal(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deletingMember && (
          <ConfirmDialog
            title={t("common.delete")}
            description={t("comp.team.delete.confirm").replace("{name}", deletingMember.name)}
            confirmLabel={t("common.delete")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => removeMember(deletingMember)}
            onCancel={() => setDeletingMember(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {clientModal && (
          <ClientModal
            companyId={c.id}
            client={clientModal === "new" ? null : clientModal}
            onSave={(input) => {
              if (clientModal === "new") {
                addClient(input);
              } else {
                updateClient(clientModal.id, input);
                setViewingClient((v) => (v ? { ...v, ...input } : v));
              }
              toast(t("comp.client.saved"), "success");
              setClientModal(null);
            }}
            onClose={() => setClientModal(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deletingClient && (
          <ConfirmDialog
            title={t("common.delete")}
            description={t("comp.client.delete.confirm").replace("{name}", deletingClient.name)}
            confirmLabel={t("common.delete")}
            cancelLabel={t("common.cancel")}
            danger
            onConfirm={() => removeClient(deletingClient)}
            onCancel={() => setDeletingClient(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {alertingMember && (
          <MemberAlertModal
            member={alertingMember}
            onClose={() => setAlertingMember(null)}
          />
        )}
      </AnimatePresence>
    </Overlay>
  );
}

/* ---------------- Alerta personalizado para um membro/usuário ---------------- */
function MemberAlertModal({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { addAlert } = useData();
  const [kind, setKind] = useState<"bloqueio" | "personalizado">("personalizado");
  const [message, setMessage] = useState("");

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    addAlert({ targetEmail: member.email, targetName: member.name, kind, message: message.trim() });
    toast(t("alert.sent"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[180] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <ShieldAlert className="h-5 w-5 text-rose-300" /> {t("alert.send")}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <p className="mb-4 text-[0.82rem] text-dim">{member.name} · {member.email}</p>
        <form onSubmit={send} className="space-y-4">
          <Field label={t("alert.field.kind")}>
            <Select value={kind} onChange={(e) => setKind(e.target.value as "bloqueio" | "personalizado")}>
              <option value="personalizado">{t("alert.kind.personalizado")}</option>
              <option value="bloqueio">{t("alert.kind.bloqueio")}</option>
            </Select>
          </Field>
          <Field label={t("alert.field.message")}>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} required autoFocus />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={buttonCls("danger", "md")}>{t("alert.send")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function DrawerTabBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "-mb-px rounded-t-lg border-b-2 px-3 py-2 text-[0.8rem] font-medium transition-colors",
        active ? "border-lime text-lime-soft" : "border-transparent text-dim hover:text-muted",
      )}
    >
      {label}
    </button>
  );
}

function DrawerStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
      <div className="flex items-center gap-1.5 text-dim">{icon}<span className="text-[0.66rem] uppercase tracking-wide">{label}</span></div>
      <div className="mt-1 truncate text-[0.85rem] font-medium text-text">{value || "Sem informação"}</div>
    </div>
  );
}

/** Resumo determinístico calculado localmente a partir dos dados cadastrados — não é IA. */
function analyzeClient(cl: CompanyClient, lang: Lang, t: (key: DictKey) => string): string[] {
  const lines: string[] = [];
  const days = Math.max(0, Math.floor((Date.now() - new Date(cl.createdAt).getTime()) / 86400000));

  if (lang === "pt") {
    lines.push(days < 30 ? `Cliente recente, cadastrado há ${days} dia(s).` : `${t("comp.client.since")} ${formatDateTime(cl.createdAt, lang).split(" ")[0]} (${Math.floor(days / 30)} mês(es) de relacionamento).`);
  } else if (lang === "es") {
    lines.push(days < 30 ? `Cliente reciente, registrado hace ${days} día(s).` : `${t("comp.client.since")} ${formatDateTime(cl.createdAt, lang).split(" ")[0]} (${Math.floor(days / 30)} mes(es) de relación).`);
  } else {
    lines.push(days < 30 ? `Recent client, registered ${days} day(s) ago.` : `${t("comp.client.since")} ${formatDateTime(cl.createdAt, lang).split(" ")[0]} (${Math.floor(days / 30)} month(s) of relationship).`);
  }

  const fields: [boolean, string][] = [
    [Boolean(cl.email), "e-mail"],
    [Boolean(cl.phone), lang === "pt" ? "telefone" : lang === "es" ? "teléfono" : "phone"],
    [Boolean(cl.segment), lang === "pt" ? "segmento" : lang === "es" ? "segmento" : "segment"],
    [Boolean(cl.notes), lang === "pt" ? "observações" : lang === "es" ? "notas" : "notes"],
  ];
  const filled = fields.filter(([ok]) => ok).length;
  const pct = Math.round((filled / fields.length) * 100);
  lines.push(
    lang === "pt"
      ? `Cadastro ${pct}% completo (${filled}/${fields.length} campos preenchidos).`
      : lang === "es"
        ? `Registro ${pct}% completo (${filled}/${fields.length} campos completados).`
        : `Profile ${pct}% complete (${filled}/${fields.length} fields filled).`,
  );

  const missing = fields.filter(([ok]) => !ok).map(([, label]) => label);
  if (missing.length > 0) {
    lines.push(lang === "pt" ? `Faltam: ${missing.join(", ")}.` : lang === "es" ? `Faltan: ${missing.join(", ")}.` : `Missing: ${missing.join(", ")}.`);
  }

  if (cl.segment) {
    lines.push(lang === "pt" ? `Segmento de atuação: ${cl.segment}.` : lang === "es" ? `Segmento de actuación: ${cl.segment}.` : `Business segment: ${cl.segment}.`);
  }

  if (!cl.email && !cl.phone) {
    lines.push(
      lang === "pt"
        ? "Sem contato direto cadastrado. Considere completar e-mail ou telefone."
        : lang === "es"
          ? "Sin contacto directo registrado. Considere completar el correo o teléfono."
          : "No direct contact on file. Consider adding an email or phone number.",
    );
  }

  return lines;
}

/* ---------------- Modal de membro da equipe ---------------- */
function TeamMemberModal({
  companyId,
  member,
  onSave,
  onClose,
}: {
  companyId: string;
  member: TeamMember | null;
  onSave: (input: Omit<TeamMember, "id" | "createdAt">) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [role, setRole] = useState(member?.role ?? "");
  const [isOwner, setIsOwner] = useState(member?.isOwner ?? false);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return toast(t("comp.team.field.role"), "error");
    onSave({ companyId, name: name.trim(), email: email.trim(), role: role.trim(), isOwner });
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[180] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-lg text-text">{member ? t("common.edit") : t("comp.team.add")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-3.5">
          <Field label={t("comp.title")}><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <Field label="E-mail"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label={t("comp.team.field.role")}><Input value={role} onChange={(e) => setRole(e.target.value)} /></Field>
          <div className="flex items-center justify-between rounded-xl border border-line-2 bg-surface-2 px-3.5 py-2.5">
            <span className="text-[0.82rem] text-text">{t("comp.team.owner")}</span>
            <Switch checked={isOwner} onChange={setIsOwner} />
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="inline-flex items-center gap-2 rounded-pill bg-lime px-5 py-2.5 text-[0.9rem] font-semibold text-lime-ink">{t("common.save")}</button>
            <button type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-pill px-5 py-2.5 text-[0.9rem] text-muted hover:bg-surface-2">{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- Modal de cliente ---------------- */
function ClientModal({
  companyId,
  client,
  onSave,
  onClose,
}: {
  companyId: string;
  client: CompanyClient | null;
  onSave: (input: Omit<CompanyClient, "id" | "createdAt">) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [name, setName] = useState(client?.name ?? "");
  const [email, setEmail] = useState(client?.email ?? "");
  const [phone, setPhone] = useState(client?.phone ?? "");
  const [segment, setSegment] = useState(client?.segment ?? "");
  const [notes, setNotes] = useState(client?.notes ?? "");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast(t("comp.title"), "error");
    onSave({
      companyId,
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      segment: segment.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[180] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-lg text-text">{client ? t("common.edit") : t("comp.client.add")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-3.5">
          <Field label={t("comp.title")}><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <Field label="E-mail"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label={t("comp.client.field.phone")}><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label={t("comp.client.field.segment")}><Input value={segment} onChange={(e) => setSegment(e.target.value)} /></Field>
          <Field label={t("comp.client.field.notes")}><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="inline-flex items-center gap-2 rounded-pill bg-lime px-5 py-2.5 text-[0.9rem] font-semibold text-lime-ink">{t("common.save")}</button>
            <button type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-pill px-5 py-2.5 text-[0.9rem] text-muted hover:bg-surface-2">{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- Overlay ---------------- */
function Overlay({ children, onClose, align = "center" }: { children: React.ReactNode; onClose: () => void; align?: "center" | "right" }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className={cn("fixed inset-0 z-[150] flex bg-black/60 backdrop-blur-sm", align === "right" ? "justify-end" : "items-center justify-center p-4")}>
      {children}
    </motion.div>
  );
}
