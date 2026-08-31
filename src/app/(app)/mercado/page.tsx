"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Building2, ChevronRight, Flame, Handshake, Pencil, Plus, Search, Sparkle, Sparkles, Trash2 } from "lucide-react";
import { PageHeader, EmptyState, RatingBadge } from "@/components/common";
import { ProfileRequiredNotice } from "@/components/shell/profile-required";
import { Select, ConfirmDialog, buttonCls } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { Mark } from "@/components/brand";
import { BannerFormModal } from "@/components/shell/banner-modal";
import { CategoryFormModal } from "@/components/mercado/category-form-modal";
import { AssetEditModal } from "@/components/mercado/asset-edit-modal";
import { AssetCard } from "@/components/mercado/asset-card";
import { PublicCompanyModal } from "@/components/public-company-modal";
import { MiniKpi } from "@/components/dashboard/shared";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import {
  CLOSED_STAGES,
  familyMeta,
  isGoodAsset,
  isNewAsset,
  isPublicAsset,
} from "@/lib/meta";
import { cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Company, MarketCategory, Opportunity, SystemBanner } from "@/lib/types";

type Tab = "ativos" | "empresas";
type SortKey = "recomendados" | "recentes" | "valor" | "volume";
const negotiatingStages = ["interessada", "solicitou", "proposta", "negociacao"];

export default function MercadoPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const {
    opportunities,
    companies,
    deals,
    deleteOpportunity,
    toggleFavorite,
    isFavorite,
    registerOpportunityInterest,
    openConversation,
    banners,
    addBanner,
    updateBanner,
    deleteBanner,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    restoreTrashItem,
  } = useData();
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

  /** Chama pra conversar dentro do sistema, sem sair pro WhatsApp. */
  function handleTalk(o: Opportunity) {
    if (!user || !o.ownerId) return;
    const conversation = openConversation({
      me: { id: user.id, name: user.name },
      other: { id: o.ownerId, name: o.ownerName },
      opportunityId: o.id,
      opportunityTitle: o.title,
    });
    if (myCompany) {
      registerOpportunityInterest({ opportunity: o, companyId: myCompany.id, companyName: myCompany.name, kind: "contato" });
    }
    router.push(`/chat?c=${conversation.id}`);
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

  const params = useSearchParams();
  // Chegando pela vitrine do Início ("Empresas em destaque"), a busca já vem preenchida.
  const empresaParam = params.get("empresa") ?? "";
  // ?categoria=... abre direto a prateleira (é assim que o Início manda pra cá).
  const categoriaParam = params.get("categoria");

  /** Ficha da empresa aberta a partir do card — traz o mural de avaliações. */
  const [viewingCompany, setViewingCompany] = useState<Company | null>(null);
  const [tab, setTab] = useState<Tab>("ativos");
  const [q, setQ] = useState(empresaParam);
  const [aiSearch, setAiSearch] = useState(false);
  const [openCategory, setOpenCategory] = useState<string | null>(categoriaParam);
  const [country, setCountry] = useState("all");
  const [showClosed, setShowClosed] = useState(false);
  const [sort, setSort] = useState<SortKey>("recomendados");
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const [deleting, setDeleting] = useState<Opportunity | null>(null);
  const [bannerModal, setBannerModal] = useState<"new" | SystemBanner | null>(null);
  const [deletingBanner, setDeletingBanner] = useState<SystemBanner | null>(null);
  const [categoryModal, setCategoryModal] = useState<"new" | MarketCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<MarketCategory | null>(null);

  const mercadoBanners = banners.filter((b) => b.placement === "mercado");
  const heroBanner = isAdmin
    ? mercadoBanners[0]
    : mercadoBanners.find((b) => !b.roles || (user && b.roles.includes(user.role)));

  const category = categories.find((c) => c.id === openCategory) ?? null;
  // Busca digitada atravessa as prateleiras: quem procura por nome quer o resultado, não a gaveta.
  const searching = q.trim().length > 0;

  /** Só o que o ADM aprovou entra no Mercado — o resto ainda está na fila de moderação. */
  const publicOpps = useMemo(
    () => opportunities.filter((o) => (showClosed ? (o.approval ?? "aprovado") === "aprovado" : isPublicAsset(o))),
    [opportunities, showClosed],
  );

  const countries = useMemo(
    () => Array.from(new Set([...publicOpps.map((o) => o.country), ...companies.map((c) => c.country)])).sort(),
    [publicOpps, companies],
  );

  /** Ativos da prateleira aberta (ou de todas, quando há busca). */
  const filteredOpps = useMemo(() => {
    const term = q.toLowerCase();
    const list = publicOpps.filter(
      (o) =>
        (searching || !category || category.families.includes(o.family)) &&
        (country === "all" || o.country === country) &&
        (o.title.toLowerCase().includes(term) ||
          (o.company ?? "").toLowerCase().includes(term) ||
          o.location.toLowerCase().includes(term)),
    );
    const sorted = [...list];
    if (sort === "valor") sorted.sort((a, b) => b.estValue - a.estValue);
    else if (sort === "volume") sorted.sort((a, b) => b.volumeTon - a.volumeTon);
    else if (sort === "recentes")
      sorted.sort(
        (a, b) =>
          new Date(b.publishedAt ?? b.createdAt).getTime() - new Date(a.publishedAt ?? a.createdAt).getTime(),
      );
    // Padrão: o que a rede mais favoritou aparece primeiro, e o resto segue por atualização.
    else
      sorted.sort(
        (a, b) =>
          (b.favoritesCount ?? 0) - (a.favoritesCount ?? 0) ||
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    return sorted;
  }, [publicOpps, q, searching, category, country, sort]);

  /** Contagem por prateleira — é o número que aparece no card da categoria. */
  const categoryStats = useMemo(
    () =>
      categories.map((c) => {
        const list = publicOpps.filter((o) => c.families.includes(o.family));
        return {
          ...c,
          count: list.length,
          novos: list.filter((o) => isNewAsset(o)).length,
          bons: list.filter((o) => isGoodAsset(o.favoritesCount)).length,
        };
      }),
    [publicOpps, categories],
  );

  const kpis = useMemo(() => {
    return {
      active: publicOpps.filter((o) => !CLOSED_STAGES.includes(o.stage)).length,
      newOnMarket: publicOpps.filter((o) => isNewAsset(o)).length,
      negotiating: deals.filter((d) => negotiatingStages.includes(d.stage)).length,
      companiesInNetwork: companies.filter((c) => c.accessGranted).length,
    };
  }, [publicOpps, deals, companies]);

  const filteredCompanies = useMemo(
    () =>
      companies.filter(
        (c) =>
          (country === "all" || c.country === country) &&
          (c.name.toLowerCase().includes(q.toLowerCase()) || c.country.toLowerCase().includes(q.toLowerCase())),
      ),
    [companies, q, country],
  );

  function openShelf(id: string) {
    setOpenCategory(id);
    // A URL acompanha, então dá pra mandar link direto de uma prateleira.
    router.replace(`/mercado?categoria=${id}`, { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeShelf() {
    setOpenCategory(null);
    router.replace("/mercado", { scroll: false });
  }

  return (
    <div>
      <PageHeader title={t("market.title")} subtitle="Escolha uma categoria e veja o que a rede tem disponível." />

      {/* Perfil incompleto: dá pra olhar tudo, mas abrir a ficha de um ativo pede cadastro. */}
      <ProfileRequiredNotice message="Complete seu perfil para abrir os ativos e falar com quem anunciou" />

      {/* Banner do Mercado — conteúdo gerenciado pelo ADM (imagem quando houver) + marca em destaque + CTA */}
      <div className="relative mb-5 overflow-hidden rounded-2xl border border-line-2 bg-gradient-to-br from-surface-2 via-surface-2 to-lime/[0.06] p-5 sm:p-7">
        {heroBanner?.imageUrl ? (
          <>
            <img src={heroBanner.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/10" />
          </>
        ) : (
          <>
            <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-lime/10 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -right-10 -top-10 opacity-[0.07]">
              <Mark className="h-56 w-56" />
            </div>
          </>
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
            <button onClick={() => router.push("/oportunidade")} className={cn(buttonCls("lime", "md"), "shrink-0")}>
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

      <div className="mb-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MiniKpi icon={<Sparkle className="h-[18px] w-[18px]" />} label="Ativos no mercado" value={String(kpis.active)} accent="sky" />
        <MiniKpi icon={<Plus className="h-[18px] w-[18px]" />} label="Novos no mercado" value={String(kpis.newOnMarket)} accent="lime" />
        <MiniKpi icon={<Handshake className="h-[18px] w-[18px]" />} label="Em negociação" value={String(kpis.negotiating)} accent="violet" />
        <MiniKpi icon={<Building2 className="h-[18px] w-[18px]" />} label="Empresas em rede" value={String(kpis.companiesInNetwork)} accent="amber" />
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
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
            setDeletingBanner(null);
          }}
          onCancel={() => setDeletingBanner(null)}
        />
      )}

      <AnimatePresence>
        {categoryModal && (
          <CategoryFormModal
            category={categoryModal === "new" ? null : categoryModal}
            onClose={() => setCategoryModal(null)}
            onSave={(input) => {
              if (categoryModal === "new") { addCategory(input); toast(t("common.save"), "success"); }
              else { updateCategory(categoryModal.id, input); toast(t("common.save"), "success"); }
            }}
          />
        )}
      </AnimatePresence>

      {deletingCategory && (
        <ConfirmDialog
          title={t("common.delete")}
          description={deletingCategory.label}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          danger
          onConfirm={() => {
            const trashId = deleteCategory(deletingCategory.id);
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
            setDeletingCategory(null);
          }}
          onCancel={() => setDeletingCategory(null)}
        />
      )}

      <div className="inline-flex items-center gap-0.5 rounded-xl border border-line-2 bg-surface-2 p-1">
        <TabBtn active={tab === "ativos"} onClick={() => setTab("ativos")} label={t("market.tab.assets")} />
        <TabBtn active={tab === "empresas"} onClick={() => setTab("empresas")} label={t("market.tab.companies")} />
      </div>

      {tab === "ativos" ? (
        /* Sem categoria aberta e sem busca: a página é a estante de categorias, não a lista crua. */
        !category && !searching ? (
          <CategoryShelf
            stats={categoryStats}
            country={country}
            setCountry={setCountry}
            countries={countries}
            onOpen={openShelf}
            isAdmin={isAdmin}
            onNew={() => setCategoryModal("new")}
            onEdit={(c) => setCategoryModal(c)}
            onDelete={(c) => setDeletingCategory(c)}
          />
        ) : (
          <div className="mt-4">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                {!searching && (
                  <button
                    onClick={closeShelf}
                    className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Categorias
                  </button>
                )}
                <div>
                  <h3 className="display text-[1.1rem] text-text">
                    {searching ? `Resultados para "${q}"` : category?.label}
                  </h3>
                  <p className="text-[0.78rem] text-dim">
                    {filteredOpps.length} {filteredOpps.length === 1 ? "ativo" : "ativos"}
                    {!searching && category ? ` · ${category.description}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Select value={country} onChange={(e) => setCountry(e.target.value)} className="w-40 shrink-0">
                  <option value="all">{t("market.allCountries")}</option>
                  {countries.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
                <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-44 shrink-0">
                  <option value="recomendados">Ordenar: Recomendados</option>
                  <option value="recentes">Ordenar: Mais recentes</option>
                  <option value="valor">Ordenar: Maior valor</option>
                  <option value="volume">Ordenar: Maior volume</option>
                </Select>
                <label className="flex shrink-0 items-center gap-1.5 text-[0.78rem] text-muted">
                  <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-lime" />
                  {t("market.showClosed")}
                </label>
              </div>
            </div>

            {filteredOpps.length === 0 ? (
              <EmptyState label={t("market.empty.assets")} />
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredOpps.map((o) => (
                  <AssetCard
                    key={o.id}
                    opportunity={o}
                    favorite={isFavorite(o.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onContact={!isAdmin ? handleContact : undefined}
                    onTalk={user && o.ownerId !== user.id ? handleTalk : undefined}
                    onEdit={isAdmin ? setEditing : undefined}
                    onDelete={isAdmin ? setDeleting : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        )
      ) : filteredCompanies.length === 0 ? (
        <div className="mt-4"><EmptyState label={t("market.empty.companies")} /></div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCompanies.map((c) => (
            <button
              key={c.id}
              onClick={() => setViewingCompany(c)}
              className="card-surface spot flex flex-col p-4 text-left transition-transform hover:-translate-y-1"
            >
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
            </button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {editing && <AssetEditModal opportunity={editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {viewingCompany && (
          <PublicCompanyModal company={viewingCompany} onClose={() => setViewingCompany(null)} />
        )}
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
            toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId) ? toast(t("common.restored"), "success") : toast("Não foi possível restaurar este item.", "error"); } });
            setDeleting(null);
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/** Uma categoria já com os números da vitrine calculados. */
type CategoryStat = MarketCategory & { count: number; novos: number; bons: number };

/** A estante: cada categoria é uma porta, com quantos ativos tem atrás dela. */
function CategoryShelf({
  stats,
  country,
  setCountry,
  countries,
  onOpen,
  isAdmin,
  onNew,
  onEdit,
  onDelete,
}: {
  stats: CategoryStat[];
  country: string;
  setCountry: (v: string) => void;
  countries: string[];
  onOpen: (id: string) => void;
  isAdmin: boolean;
  onNew: () => void;
  onEdit: (c: MarketCategory) => void;
  onDelete: (c: MarketCategory) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="mt-4">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2.5">
        <div>
          <h3 className="display text-[1.1rem] text-text">Categorias</h3>
          <p className="text-[0.8rem] text-muted">Os ativos da rede organizados por tipo de material.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <Select value={country} onChange={(e) => setCountry(e.target.value)} className="w-44 shrink-0">
            <option value="all">{t("market.allCountries")}</option>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          {isAdmin && (
            <button
              onClick={onNew}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1.5 text-[0.76rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
            >
              <Plus className="h-3.5 w-3.5" /> Nova categoria
            </button>
          )}
        </div>
      </div>

      {/* Cards grandes — cada categoria é uma porta com peso visual próprio, não um ícone pequeno perdido na grade. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {stats.map((c, i) => (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, type: "spring", stiffness: 320, damping: 30 }}
            whileHover={{ y: -4 }}
            className="card-surface spot group relative min-h-[220px] overflow-hidden p-0 text-left transition-shadow hover:shadow-card"
          >
            {c.coverImage ? (
              <>
                <img src={c.coverImage} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
              </>
            ) : (
              <>
                <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(135deg, ${c.accent}26, transparent 70%)` }} />
                <span
                  className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-25 blur-3xl transition-opacity duration-300 group-hover:opacity-40"
                  style={{ background: c.accent }}
                  aria-hidden
                />
              </>
            )}

            <button onClick={() => onOpen(c.id)} className="absolute inset-0 z-[2] h-full w-full cursor-pointer text-left">
              <span className="sr-only">Abrir categoria {c.label}</span>
            </button>

            {isAdmin && (
              <div className="absolute right-3 top-3 z-10 flex gap-1.5">
                <button onClick={() => onEdit(c)} className="grid h-8 w-8 place-items-center rounded-lg bg-black/50 text-white/80 backdrop-blur hover:text-lime-soft" title={t("common.edit")}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button onClick={() => onDelete(c)} className="grid h-8 w-8 place-items-center rounded-lg bg-black/50 text-white/80 backdrop-blur hover:text-rose-300" title={t("common.delete")}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="relative z-[1] flex h-full flex-col justify-end p-5 pointer-events-none">
              <span className="mb-3 flex gap-1.5">
                {c.families.map((f) => (
                  <span
                    key={f}
                    className={cn(
                      "grid h-11 w-11 place-items-center rounded-xl ring-1 ring-inset",
                      c.coverImage ? "bg-white/10 text-white ring-white/25 backdrop-blur" : "ring-line-2",
                    )}
                    style={c.coverImage ? undefined : { background: `${c.accent}1a`, color: c.accent }}
                  >
                    <FamilyIcon family={f} className="h-5 w-5" />
                  </span>
                ))}
              </span>

              <p className={cn("text-[1.2rem] font-medium leading-tight transition-colors", c.coverImage ? "text-white" : "text-text group-hover:text-lime-soft")}>
                {c.label}
              </p>
              <p className={cn("mt-1.5 max-w-[42ch] text-[0.84rem] leading-snug", c.coverImage ? "text-white/75" : "text-dim")}>
                {c.description}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-[0.76rem]">
                <span className={cn("inline-flex items-center gap-1 rounded-pill px-2.5 py-1 font-medium", c.coverImage ? "bg-white/15 text-white backdrop-blur" : "bg-surface-2 text-text")}>
                  {c.count} {c.count === 1 ? "ativo" : "ativos"}
                  <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
                {c.novos > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-pill bg-sky-500/20 px-2.5 py-1 text-sky-200 backdrop-blur">
                    <Sparkles className="h-3.5 w-3.5" /> {c.novos} novo{c.novos > 1 ? "s" : ""}
                  </span>
                )}
                {c.bons > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-pill bg-lime/25 px-2.5 py-1 text-lime-soft backdrop-blur">
                    <Flame className="h-3.5 w-3.5" /> {c.bons} bom{c.bons > 1 ? "ns" : ""}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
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
