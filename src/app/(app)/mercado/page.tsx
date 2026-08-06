"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, Heart, MessageCircle, Pencil, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import { PageHeader, StageBadge, EmptyState, RatingBadge } from "@/components/common";
import { Select, Field, Input, Textarea, ConfirmDialog, buttonCls } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { Mark } from "@/components/brand";
import { BannerFormModal } from "@/components/shell/banner-modal";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { familyList, familyMeta } from "@/lib/meta";
import { compact, money, timeAgo, formatDateTime, localeOf, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { LeadStage, MaterialFamily, Opportunity, SystemBanner } from "@/lib/types";

type Tab = "ativos" | "empresas";
const closedStages = ["fechado", "perdido"];
const leadStages: LeadStage[] = ["novo", "caracterizacao", "qualificado", "conectado", "negociacao", "fechado", "perdido"];

export default function MercadoPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const { opportunities, companies, deleteOpportunity, toggleFavorite, isFavorite, registerOpportunityInterest, banners, addBanner, updateBanner, deleteBanner, restoreTrashItem } = useData();
  const toast = useToast();
  const isAdmin = user?.role === "admin";
  const myCompany = companies.find((c) => c.id === user?.companyId);

  function handleToggleFavorite(o: Opportunity) {
    const willFavorite = !isFavorite(o.id);
    toggleFavorite(o.id);
    if (willFavorite && myCompany) {
      registerOpportunityInterest({ opportunity: o, companyId: myCompany.id, companyName: myCompany.name, kind: "favorito" });
    }
  }

  function handleContact(o: Opportunity) {
    if (!o.contactPhone) return;
    const digits = o.contactPhone.replace(/\D/g, "");
    const message = t("market.whatsapp.message")
      .replace("{title}", o.title)
      .replace("{name}", user?.name ?? "");
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    if (myCompany) {
      registerOpportunityInterest({ opportunity: o, companyId: myCompany.id, companyName: myCompany.name, kind: "contato" });
    }
  }
  const [tab, setTab] = useState<Tab>("ativos");
  const [q, setQ] = useState("");
  const [aiSearch, setAiSearch] = useState(false);
  const [family, setFamily] = useState<MaterialFamily | "all">("all");
  const [country, setCountry] = useState("all");
  const [showClosed, setShowClosed] = useState(false);
  const [viewing, setViewing] = useState<Opportunity | null>(null);
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const [deleting, setDeleting] = useState<Opportunity | null>(null);
  const [bannerModal, setBannerModal] = useState<"new" | SystemBanner | null>(null);
  const [deletingBanner, setDeletingBanner] = useState<SystemBanner | null>(null);
  const mercadoBanners = banners.filter((b) => b.placement === "mercado");
  const heroBanner = isAdmin
    ? mercadoBanners[0]
    : mercadoBanners.find((b) => !b.roles || (user && b.roles.includes(user.role)));

  const countries = useMemo(
    () => Array.from(new Set([...opportunities.map((o) => o.country), ...companies.map((c) => c.country)])).sort(),
    [opportunities, companies],
  );

  const filteredOpps = useMemo(
    () =>
      opportunities.filter(
        (o) =>
          (showClosed || !closedStages.includes(o.stage)) &&
          (family === "all" || o.family === family) &&
          (country === "all" || o.country === country) &&
          (o.title.toLowerCase().includes(q.toLowerCase()) ||
            (o.company ?? "").toLowerCase().includes(q.toLowerCase()) ||
            o.location.toLowerCase().includes(q.toLowerCase())),
      ),
    [opportunities, q, family, country, showClosed],
  );

  const filteredCompanies = useMemo(
    () =>
      companies.filter(
        (c) =>
          (family === "all" || c.families.includes(family)) &&
          (country === "all" || c.country === country) &&
          (c.name.toLowerCase().includes(q.toLowerCase()) || c.country.toLowerCase().includes(q.toLowerCase())),
      ),
    [companies, q, family, country],
  );

  return (
    <div>
      <PageHeader title={t("market.title")} subtitle={t("market.subtitle")} />

      {/* Banner do Mercado — conteúdo gerenciado pelo ADM (imagem quando houver) + marca em destaque + CTA */}
      <div className="relative mb-5 overflow-hidden rounded-2xl border border-line-2 bg-surface-2 p-5 sm:p-7">
        {heroBanner?.imageUrl ? (
          <>
            <img src={heroBanner.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/10" />
          </>
        ) : (
          <div className="pointer-events-none absolute -right-10 -top-10 opacity-[0.07]">
            <Mark className="h-56 w-56" />
          </div>
        )}
        {isAdmin && (
          <div className="relative mb-3 flex justify-end gap-1.5">
            {heroBanner ? (
              <>
                <button onClick={() => setBannerModal(heroBanner)} className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface text-dim hover:text-lime-soft" title={t("common.edit")}>
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => setDeletingBanner(heroBanner)} className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface text-dim hover:text-rose-300" title={t("common.delete")}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button onClick={() => setBannerModal("new")} className="inline-flex items-center gap-1.5 rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-[0.76rem] font-medium text-muted hover:border-lime/40 hover:text-lime-soft">
                <Plus className="h-3.5 w-3.5" /> {t("banner.new")}
              </button>
            )}
          </div>
        )}
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 text-[0.68rem] font-medium uppercase tracking-[0.18em] text-lime-soft">
              <Mark className="h-4 w-4" /> MOX
            </span>
            <h2 className={cn("display mt-1.5 text-xl leading-tight sm:text-2xl", heroBanner?.imageUrl ? "text-white" : "text-text")}>
              {t("market.banner.title")}
            </h2>
            <p className={cn("mt-1.5 text-[0.86rem]", heroBanner?.imageUrl ? "text-white/80" : "text-muted")}>
              {t("market.banner.subtitle")}
            </p>
          </div>
          {user?.role !== "admin" && (
            <button
              onClick={() => router.push(user?.role === "buyer" ? "/perfil?verify=seller" : "/oportunidade")}
              className={cn(buttonCls("lime", "md"), "shrink-0")}
            >
              {t("market.wantToSell")}
            </button>
          )}
        </div>

        {/* Busca principal — visual em destaque + toggle de busca com IA (futuro) */}
        <div className="relative mt-4 flex flex-col gap-2 sm:max-w-lg">
          <div className="flex items-center gap-2.5 rounded-2xl border border-line-2 bg-surface p-1.5 pl-4 shadow-card">
            <Search className="h-4 w-4 shrink-0 text-dim" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("market.banner.searchPlaceholder")}
              className="w-full bg-transparent text-[0.88rem] text-text outline-none placeholder:text-dim"
            />
            <button
              type="button"
              onClick={() => setAiSearch((v) => !v)}
              title={t("market.search.aiHint")}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[0.72rem] font-medium transition-colors",
                aiSearch ? "bg-lime/15 text-lime-soft" : "bg-surface-2 text-dim hover:text-muted",
              )}
            >
              <Sparkles className="h-3.5 w-3.5" /> IA
            </button>
          </div>
          {aiSearch && (
            <p className="flex items-center gap-1.5 pl-1 text-[0.72rem] text-dim">
              <Sparkles className="h-3 w-3 text-lime-soft" /> {t("market.search.aiComingSoon")}
            </p>
          )}
        </div>
      </div>

      <AnimatePresence>
        {bannerModal && (
          <BannerFormModal
            placement="mercado"
            banner={bannerModal === "new" ? null : bannerModal}
            onClose={() => setBannerModal(null)}
            onSave={(input) => {
              if (bannerModal === "new") { addBanner(input); toast(t("common.save"), "success"); }
              else { updateBanner(bannerModal.id, input); toast(t("common.save"), "success"); }
            }}
          />
        )}
      </AnimatePresence>

      {deletingBanner && (
        <ConfirmDialog
          title={t("common.delete")}
          description={deletingBanner.title}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          danger
          onConfirm={() => {
            const trashId = deleteBanner(deletingBanner.id);
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId); toast(t("common.restored"), "success"); } });
            setDeletingBanner(null);
          }}
          onCancel={() => setDeletingBanner(null)}
        />
      )}

      <div className="inline-flex items-center gap-0.5 rounded-xl border border-line-2 bg-surface-2 p-1">
        <TabBtn active={tab === "ativos"} onClick={() => setTab("ativos")} label={t("market.tab.assets")} />
        <TabBtn active={tab === "empresas"} onClick={() => setTab("empresas")} label={t("market.tab.companies")} />
      </div>

      {/* Filtros — enxuto: 2 selects + checkbox (busca já vive no banner) */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <Select value={family} onChange={(e) => setFamily(e.target.value as MaterialFamily | "all")} className="w-44 shrink-0">
          <option value="all">{t("common.all")}</option>
          {familyList.map((f) => (
            <option key={f} value={f}>{t(familyMeta[f].key as DictKey)}</option>
          ))}
        </Select>

        <Select value={country} onChange={(e) => setCountry(e.target.value)} className="w-44 shrink-0">
          <option value="all">{t("market.allCountries")}</option>
          {countries.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>

        {tab === "ativos" && (
          <label className="flex shrink-0 items-center gap-1.5 text-[0.78rem] text-muted">
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-lime" />
            {t("market.showClosed")}
          </label>
        )}
      </div>

      {tab === "ativos" ? (
        filteredOpps.length === 0 ? (
          <div className="mt-4"><EmptyState label={t("market.empty.assets")} /></div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredOpps.map((o) => {
              const meta = familyMeta[o.family];
              return (
                <div key={o.id} className="card-surface spot flex flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
                      <FamilyIcon family={o.family} className="h-5 w-5" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleToggleFavorite(o)}
                        title={isFavorite(o.id) ? t("market.favorite.remove") : t("market.favorite.add")}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-dim transition-colors hover:text-rose-300"
                      >
                        <Heart className={cn("h-4 w-4", isFavorite(o.id) && "fill-rose-400 text-rose-400")} />
                      </button>
                      <StageBadge stage={o.stage} />
                    </div>
                  </div>
                  <h3 className="mt-3 line-clamp-2 text-[0.95rem] font-medium leading-snug text-text">{o.title}</h3>
                  <p className="mt-1 truncate text-[0.78rem] text-dim">{o.location} · {o.country}</p>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
                      <div className="text-[0.86rem] font-medium text-text">{compact(o.volumeTon, lang)} t</div>
                      <div className="text-[0.6rem] text-dim">Volume</div>
                    </div>
                    <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
                      <div className="text-[0.86rem] font-medium text-lime-soft">{money(o.estValue, lang)}</div>
                      <div className="text-[0.6rem] text-dim">Valor est.</div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[0.72rem] text-dim">
                    <span className="truncate">{o.company ?? "—"}</span>
                    <span className="shrink-0">{timeAgo(o.updatedAt, lang)}</span>
                  </div>

                  <div className="mt-3 flex gap-1.5">
                    <button
                      onClick={() => setViewing(o)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 py-1.5 text-[0.76rem] font-medium text-muted transition-colors hover:text-lime-soft"
                    >
                      <Eye className="h-3.5 w-3.5" /> {t("common.view")}
                    </button>
                    {!isAdmin && o.contactPhone && (
                      <button
                        onClick={() => handleContact(o)}
                        title={t("market.contact")}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-lime/30 bg-lime/10 text-lime-soft transition-colors hover:bg-lime/15"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {isAdmin && (
                      <>
                        <button
                          onClick={() => setEditing(o)}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-lime-soft"
                          title={t("common.edit")}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleting(o)}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-rose-300"
                          title={t("common.delete")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredCompanies.length === 0 ? (
        <div className="mt-4"><EmptyState label={t("market.empty.companies")} /></div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCompanies.map((c) => (
            <div key={c.id} className="card-surface spot flex flex-col p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-3 font-display text-sm text-lime-soft">
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-text">{c.name}</p>
                  <p className="truncate text-[0.74rem] text-dim">
                    {[c.city, c.country].filter(Boolean).join(", ")} · {t(`comp.type.${c.type}` as DictKey)}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1">
                {c.families.slice(0, 5).map((f) => (
                  <span key={f} className="grid h-7 w-7 place-items-center rounded-lg bg-surface-2 ring-1 ring-inset ring-line-2" title={t(familyMeta[f].key as DictKey)} style={{ color: familyMeta[f].accent }}>
                    <FamilyIcon family={f} className="h-3.5 w-3.5" />
                  </span>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
                  <div className="flex items-center justify-center"><RatingBadge rating={c.rating} size="sm" /></div>
                  <div className="mt-1 text-[0.58rem] text-dim">Avaliação</div>
                </div>
                <div className="rounded-lg border border-line-2 bg-surface-2 py-1.5">
                  <div className="text-[0.8rem] font-medium text-text">{c.dealsCount}</div>
                  <div className="text-[0.58rem] text-dim">Negócios</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {viewing && (
          <AssetDrawer
            opportunity={viewing}
            onClose={() => setViewing(null)}
            onEdit={
              isAdmin
                ? () => { setEditing(viewing); setViewing(null); }
                : undefined
            }
            onContact={!isAdmin && viewing.contactPhone ? () => handleContact(viewing) : undefined}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editing && <AssetEditModal opportunity={editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>

      {deleting && (
        <ConfirmDialog
          title={t("common.delete")}
          description={deleting.title}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          danger
          onConfirm={() => {
            const trashId = deleteOpportunity(deleting.id);
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId); toast(t("common.restored"), "success"); } });
            setDeleting(null);
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/* ---------------- Drawer de visualização do ativo ---------------- */
function AssetDrawer({ opportunity: o, onClose, onEdit, onContact }: { opportunity: Opportunity; onClose: () => void; onEdit?: () => void; onContact?: () => void }) {
  const { t, lang } = useI18n();
  const meta = familyMeta[o.family];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] flex justify-end bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 260 }}
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-md overflow-y-auto border-l border-line-2 bg-surface p-6 shadow-card"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
              <FamilyIcon family={o.family} className="h-5 w-5" />
            </span>
            <div>
              <h3 className="display text-lg leading-tight text-text">{o.title}</h3>
              <p className="text-[0.78rem] text-dim">{o.location} · {o.country}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>

        <div className="mb-4"><StageBadge stage={o.stage} /></div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
            <div className="text-[0.95rem] font-medium text-text">{compact(o.volumeTon, lang)} t</div>
            <div className="text-[0.66rem] text-dim">Volume</div>
          </div>
          <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
            <div className="text-[0.95rem] font-medium text-lime-soft">{money(o.estValue, lang)}</div>
            <div className="text-[0.66rem] text-dim">Valor estimado</div>
          </div>
          <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
            <div className="text-[0.95rem] font-medium text-text">{o.qualityScore}</div>
            <div className="text-[0.66rem] text-dim">Qualidade</div>
          </div>
          <div className="rounded-xl border border-line-2 bg-surface-2 p-3">
            <div className="text-[0.95rem] font-medium text-text">{o.mediaCount ?? 0}</div>
            <div className="text-[0.66rem] text-dim">Mídia anexada</div>
          </div>
        </div>

        <div className="mt-4 space-y-2.5 text-[0.84rem]">
          {o.company && <Row label="Empresa" value={o.company} />}
          {o.contact && <Row label="Contato" value={o.contact} />}
          <Row label="Responsável" value={o.ownerName} />
          {o.deadline && <Row label="Prazo" value={new Date(o.deadline).toLocaleDateString(localeOf(lang))} />}
          <Row label="Atualizado" value={formatDateTime(o.updatedAt, lang)} />
          {o.projectId && <Row label="Projeto" value={o.projectId} />}
        </div>

        {o.notes && (
          <div className="mt-4">
            <p className="mb-1.5 text-[0.72rem] uppercase tracking-wide text-dim">Notas</p>
            <p className="rounded-xl border border-line-2 bg-surface-2 p-3 text-[0.84rem] text-muted">{o.notes}</p>
          </div>
        )}

        {onContact && (
          <button onClick={onContact} className={cn(buttonCls("lime", "md"), "mt-5 w-full")}>
            <MessageCircle className="h-4 w-4" /> {t("market.contact")}
          </button>
        )}

        {onEdit && (
          <button onClick={onEdit} className={cn(buttonCls(onContact ? "ghost" : "lime", "md"), "mt-2.5 w-full")}>
            <Pencil className="h-4 w-4" /> {t("common.edit")}
          </button>
        )}
      </motion.div>
    </motion.div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-line py-1.5">
      <span className="text-dim">{label}</span>
      <span className="text-text">{value}</span>
    </div>
  );
}

/* ---------------- Modal de edição do ativo (admin) ---------------- */
function AssetEditModal({ opportunity: o, onClose }: { opportunity: Opportunity; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { updateOpportunity } = useData();

  const [title, setTitle] = useState(o.title);
  const [family, setFamily] = useState<MaterialFamily>(o.family);
  const [stage, setStage] = useState<LeadStage>(o.stage);
  const [volumeTon, setVolumeTon] = useState(String(o.volumeTon));
  const [estValue, setEstValue] = useState(String(o.estValue));
  const [location, setLocation] = useState(o.location);
  const [country, setCountry] = useState(o.country);
  const [notes, setNotes] = useState(o.notes ?? "");
  const [contactPhone, setContactPhone] = useState(o.contactPhone ?? "");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    updateOpportunity(o.id, {
      title: title.trim(),
      family,
      stage,
      volumeTon: Number(volumeTon) || 0,
      estValue: Number(estValue) || 0,
      location: location.trim(),
      country: country.trim(),
      notes: notes.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
    });
    toast(t("common.save"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[160] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display text-xl text-text">{t("common.edit")}</h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label="Título"><Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Família">
              <Select value={family} onChange={(e) => setFamily(e.target.value as MaterialFamily)}>
                {familyList.map((f) => <option key={f} value={f}>{t(familyMeta[f].key as DictKey)}</option>)}
              </Select>
            </Field>
            <Field label="Estágio">
              <Select value={stage} onChange={(e) => setStage(e.target.value as LeadStage)}>
                {leadStages.map((s) => <option key={s} value={s}>{t(`stage.${s}` as DictKey)}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Volume (t)"><Input type="number" value={volumeTon} onChange={(e) => setVolumeTon(e.target.value)} /></Field>
            <Field label="Valor estimado"><Input type="number" value={estValue} onChange={(e) => setEstValue(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Localização"><Input value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
            <Field label="País"><Input value={country} onChange={(e) => setCountry(e.target.value)} /></Field>
          </div>
          <Field label={t("opp.field.contactPhone")}><Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Ex: 5511987654321" /></Field>
          <Field label="Notas"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>

          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function TabBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-lg px-3.5 py-1.5 text-[0.82rem] font-medium transition-colors",
        active ? "bg-lime text-lime-ink" : "text-muted hover:text-text",
      )}
    >
      {label}
    </button>
  );
}
