"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Bot, BookOpen, Check, ChevronLeft, ChevronRight, History, ImagePlus, LifeBuoy, Lock, MessageCircle, Pencil, Plus, ShieldCheck, Trash2, UserCheck, X } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Card, SectionTitle, Badge, buttonCls, Field, Input, Textarea, ConfirmDialog } from "@/components/ui";
import { BannerFormModal } from "@/components/shell/banner-modal";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { toolsForCompany } from "@/lib/nav";
import { helpTopics } from "@/lib/data/announcements";
import { timeAgo, cn } from "@/lib/utils";
import type { HelpTopic, SystemBanner } from "@/lib/types";

const bannerAccent = {
  lime: { bg: "bg-lime/10", ring: "ring-lime/25", text: "text-lime-soft" },
  sky: { bg: "bg-sky-500/10", ring: "ring-sky-500/25", text: "text-sky-300" },
  violet: { bg: "bg-violet-500/10", ring: "ring-violet-500/25", text: "text-violet-300" },
  amber: { bg: "bg-amber-500/10", ring: "ring-amber-500/25", text: "text-amber-300" },
} as const;

const helpIcon: Record<HelpTopic["icon"], React.ElementType> = {
  book: BookOpen,
  "life-buoy": LifeBuoy,
  "message-circle": MessageCircle,
  shield: ShieldCheck,
};

export default function InicioPage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const {
    companies,
    changelog,
    addChangelogEntry,
    deleteChangelogEntry,
    sellerApplications,
    approveSellerApplication,
    rejectSellerApplication,
    banners,
    addBanner,
    updateBanner,
    deleteBanner,
    restoreTrashItem,
    comingSoon,
    updateComingSoon,
  } = useData();
  const toast = useToast();
  const isAdmin = user?.role === "admin";
  const [newOpen, setNewOpen] = useState(false);
  const [bannerModal, setBannerModal] = useState<"new" | SystemBanner | null>(null);
  const [deletingBanner, setDeletingBanner] = useState<SystemBanner | null>(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const firstName = user?.name.split(" ")[0] ?? "";
  const inicioBanners = banners.filter((b) => b.placement === "inicio");
  const visibleBanners = user ? inicioBanners.filter((b) => !b.roles || b.roles.includes(user.role)) : [];
  const displayBanners = isAdmin ? inicioBanners : visibleBanners;
  const company = companies.find((c) => c.id === user?.companyId);
  const hasAi = toolsForCompany(company).includes("ai");

  return (
    <div>
      <PageHeader
        title={`${t("home.hello")}, ${firstName} 👋`}
        subtitle={t("home.subtitle")}
        actions={
          <Badge className="bg-lime/10 text-lime-soft ring-lime/25">
            {t("home.version")} · V1
          </Badge>
        }
      />

      {/* Banner do sistema — um único destaque grande (gestão só ADM) */}
      {isAdmin && (
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-[0.72rem] uppercase tracking-wide text-dim">
            {t("banner.manage")}
            {displayBanners.length > 1 && ` · ${bannerIndex + 1}/${displayBanners.length}`}
          </p>
          <button
            onClick={() => setBannerModal("new")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 px-2.5 py-1.5 text-[0.76rem] font-medium text-muted transition-colors hover:border-lime/40 hover:text-lime-soft"
          >
            <Plus className="h-3.5 w-3.5" /> {t("banner.new")}
          </button>
        </div>
      )}
      {displayBanners.length > 0 ? (
        (() => {
          const b = displayBanners[Math.min(bannerIndex, displayBanners.length - 1)];
          const ac = bannerAccent[b.accent ?? "lime"];
          return (
            <div className="group relative mb-5 h-[220px] w-full overflow-hidden rounded-3xl border border-line-2 sm:h-[300px] lg:h-[360px]">
              {b.imageUrl ? (
                b.ctaHref ? (
                  <Link href={b.ctaHref} aria-label={b.title} className="absolute inset-0 z-0">
                    <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
                  </Link>
                ) : (
                  <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
                )
              ) : (
                isAdmin && (
                  <button
                    onClick={() => setBannerModal(b)}
                    className={cn("flex h-full w-full flex-col items-center justify-center gap-2 text-dim transition-colors hover:text-lime-soft", ac.bg)}
                  >
                    <ImagePlus className="h-7 w-7" />
                    <span className="text-[0.82rem]">{t("banner.field.image.pick")}</span>
                  </button>
                )
              )}
              {isAdmin && (
                <div className="absolute right-3 top-3 flex gap-1.5">
                  <button onClick={() => setBannerModal(b)} className="grid h-8 w-8 place-items-center rounded-lg bg-black/50 text-white/80 backdrop-blur hover:text-lime-soft" title={t("common.edit")}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => setDeletingBanner(b)} className="grid h-8 w-8 place-items-center rounded-lg bg-black/50 text-white/80 backdrop-blur hover:text-rose-300" title={t("common.delete")}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
              {displayBanners.length > 1 && (
                <>
                  <button
                    onClick={() => setBannerIndex((i) => (i - 1 + displayBanners.length) % displayBanners.length)}
                    className="absolute left-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white/80 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100"
                    aria-label="Anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setBannerIndex((i) => (i + 1) % displayBanners.length)}
                    className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white/80 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100"
                    aria-label="Próximo"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
                    {displayBanners.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setBannerIndex(i)}
                        className={cn("h-1.5 rounded-full transition-all", i === bannerIndex ? "w-5 bg-lime" : "w-1.5 bg-white/50")}
                        aria-label={`Banner ${i + 1}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })()
      ) : (
        isAdmin && <p className="mb-4 text-[0.8rem] text-dim">{t("banner.empty.admin")}</p>
      )}

      {/* Aprovações de vendedor pendentes (só ADM) */}
      {isAdmin && sellerApplications.filter((a) => a.status === "pendente").length > 0 && (
        <Card spotlight={false} className="mb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-500/10 text-sky-300">
              <UserCheck className="h-[18px] w-[18px]" />
            </span>
            <h3 className="display text-lg text-text">{t("seller.approvals.title")}</h3>
          </div>
          <div className="mt-3 space-y-2.5">
            {sellerApplications.filter((a) => a.status === "pendente").map((a) => (
              <div key={a.id} className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[0.86rem] font-medium text-text">{a.userName} <span className="font-normal text-dim">· {a.userEmail}</span></p>
                    <p className="text-[0.78rem] text-muted">{a.companyName} · {a.segment}</p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      onClick={() => { approveSellerApplication(a.id); toast(t("seller.approvals.approve"), "success"); }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-lime/40 bg-lime/10 px-2.5 py-1.5 text-[0.76rem] font-medium text-lime-soft hover:bg-lime/15"
                    >
                      <Check className="h-3.5 w-3.5" /> {t("seller.approvals.approve")}
                    </button>
                    <button
                      onClick={() => { rejectSellerApplication(a.id); toast(t("seller.approvals.reject"), "error"); }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-[0.76rem] text-dim hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" /> {t("seller.approvals.reject")}
                    </button>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-1.5 text-[0.76rem] text-muted sm:grid-cols-2">
                  <p><span className="text-dim">{t("seller.apply.volume")}:</span> {a.volume}</p>
                  <p><span className="text-dim">{t("seller.apply.experience")}:</span> {a.experience}</p>
                  <p className="sm:col-span-2"><span className="text-dim">{t("seller.apply.motivation")}:</span> {a.motivation}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {/* Atualizações / changelog */}
        <Card className="lg:col-span-2">
          <SectionTitle
            title={t("home.changelog")}
            right={
              isAdmin && (
                <button
                  onClick={() => setNewOpen(true)}
                  className="grid h-7 w-7 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:border-lime/40 hover:text-lime-soft"
                  title={t("home.changelog.new")}
                >
                  <Plus className="h-4 w-4" />
                </button>
              )
            }
          />
          <ul className="space-y-3">
            {changelog.map((c) => (
              <li
                key={c.id}
                className="group flex items-start gap-3 rounded-xl border border-line-2 bg-surface-2 px-3.5 py-3"
              >
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-3 text-lime-soft">
                  <History className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.84rem] text-text">
                    <span className="font-medium">{c.title}</span>{" "}
                    <span className="text-dim">· {c.version}</span>
                  </p>
                  <p className="mt-0.5 text-[0.78rem] text-muted">{c.description}</p>
                  <p className="mt-1 text-[0.7rem] text-dim">{timeAgo(c.at, lang)}</p>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => { const trashId = deleteChangelogEntry(c.id); toast(t("common.delete"), "error", { label: t("common.undo"), onClick: () => { restoreTrashItem(trashId); toast(t("common.restored"), "success"); } }); }}
                    className="shrink-0 text-dim opacity-0 transition-opacity hover:text-rose-300 group-hover:opacity-100"
                    title={t("common.delete")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>

        {/* Novidades em breve — editável pelo ADM (só pra contas com IA liberada no plano) */}
        {hasAi ? (
          <Card className="relative overflow-hidden">
            <div
              className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-lime/20 blur-3xl"
              aria-hidden
            />
            <div className="flex items-start justify-between gap-2">
              <Badge className="bg-lime/10 text-lime-soft ring-lime/25">{t("home.comingSoon")}</Badge>
              {isAdmin && (
                <button onClick={() => setComingSoonOpen(true)} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim hover:text-lime-soft" title={t("common.edit")}>
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime/10 text-lime-soft">
                <Bot className="h-5 w-5" />
              </span>
              <h3 className="display text-xl text-text">{comingSoon.title}</h3>
            </div>
            <p className="mt-2 text-[0.86rem] leading-relaxed text-muted">{comingSoon.description}</p>
          </Card>
        ) : (
          <Card spotlight={false} className="flex flex-col items-center justify-center text-center">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-surface-3 text-dim">
              <Lock className="h-4 w-4" />
            </span>
            <h3 className="display mt-3 text-base text-text">MIE</h3>
            <p className="mt-1.5 text-[0.78rem] leading-relaxed text-dim">{t("dash.metricsLocked.desc")}</p>
            <a href="mailto:suporte@mox.com" className={cn(buttonCls("dark", "sm"), "mt-3")}>
              {t("dash.metricsLocked.cta")}
            </a>
          </Card>
        )}
      </div>

      {/* Ajuda do sistema */}
      <Card className="mt-3.5">
        <SectionTitle title={t("home.help")} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {helpTopics.map((h) => {
            const Icon = helpIcon[h.icon];
            return (
              <div key={h.id} className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-lime/10 text-lime-soft">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <p className="mt-2.5 text-[0.86rem] font-medium text-text">{h.title}</p>
                <p className="mt-1 text-[0.76rem] leading-snug text-dim">{h.description}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <AnimatePresence>
        {newOpen && <NewChangelogModal onClose={() => setNewOpen(false)} onSave={addChangelogEntry} />}
      </AnimatePresence>

      <AnimatePresence>
        {comingSoonOpen && (
          <ComingSoonModal
            note={comingSoon}
            onClose={() => setComingSoonOpen(false)}
            onSave={(patch) => { updateComingSoon(patch); toast(t("common.save"), "success"); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {bannerModal && (
          <BannerFormModal
            placement="inicio"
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
    </div>
  );
}

function NewChangelogModal({ onClose, onSave }: { onClose: () => void; onSave: (input: { version: string; title: string; description: string }) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [version, setVersion] = useState("V1.0");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    onSave({ version: version.trim() || "V1.0", title: title.trim(), description: description.trim() });
    toast(t("common.save"), "success");
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <History className="h-5 w-5 text-lime-soft" /> {t("home.changelog.new")}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("event.field.title")}><Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus /></Field>
          <Field label="Versão"><Input value={version} onChange={(e) => setVersion(e.target.value)} /></Field>
          <Field label={t("event.field.description")}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} required /></Field>
          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function ComingSoonModal({
  note,
  onClose,
  onSave,
}: {
  note: { title: string; description: string };
  onClose: () => void;
  onSave: (patch: { title: string; description: string }) => void;
}) {
  const { t } = useI18n();
  const [title, setTitle] = useState(note.title);
  const [description, setDescription] = useState(note.description);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    onSave({ title: title.trim(), description: description.trim() });
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="display flex items-center gap-2 text-xl text-text">
            <Bot className="h-5 w-5 text-lime-soft" /> {t("home.comingSoon.edit")}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label={t("banner.field.title")}><Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus /></Field>
          <Field label={t("banner.field.description")}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} required /></Field>
          <div className="flex gap-2">
            <button type="submit" className={buttonCls("lime", "md")}>{t("common.save")}</button>
            <button type="button" onClick={onClose} className={buttonCls("ghost", "md")}>{t("common.cancel")}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
