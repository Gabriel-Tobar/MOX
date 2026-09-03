"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { Eye, Heart, Search } from "lucide-react";
import { PageHeader, StageBadge, EmptyState } from "@/components/common";
import { buttonCls, Select } from "@/components/ui";
import { FamilyIcon } from "@/components/family-icon";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/store";
import { familyList, familyMeta } from "@/lib/meta";
import { compact, money, timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { MaterialFamily, Opportunity } from "@/lib/types";

export default function FavoritosPage() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { opportunities, favoriteIdsOf, toggleFavorite } = useData();
  // Favoritos são da conta logada: sem usuário, não há lista pra mostrar.
  const favoriteIds = user ? favoriteIdsOf(user.id) : [];
  const [viewing, setViewing] = useState<Opportunity | null>(null);
  const [q, setQ] = useState("");
  const [family, setFamily] = useState<MaterialFamily | "all">("all");

  const allFavorites = useMemo(
    () => opportunities.filter((o) => favoriteIds.includes(o.id)),
    [opportunities, favoriteIds],
  );

  const favorites = useMemo(
    () =>
      allFavorites.filter(
        (o) =>
          (family === "all" || o.family === family) &&
          (o.title.toLowerCase().includes(q.toLowerCase()) ||
            (o.company ?? "").toLowerCase().includes(q.toLowerCase()) ||
            o.location.toLowerCase().includes(q.toLowerCase())),
      ),
    [allFavorites, q, family],
  );

  return (
    <div>
      <PageHeader title={t("favorites.title")} subtitle={t("favorites.subtitle")} />

      {allFavorites.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 sm:max-w-xs">
            <Search className="h-4 w-4 shrink-0 text-dim" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("common.search")}
              className="w-full bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
            />
          </div>
          <Select value={family} onChange={(e) => setFamily(e.target.value as MaterialFamily | "all")} className="w-44 shrink-0">
            <option value="all">{t("common.all")}</option>
            {familyList.map((f) => (
              <option key={f} value={f}>{t(familyMeta[f].key as DictKey)}</option>
            ))}
          </Select>
        </div>
      )}

      {allFavorites.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-4 text-center">
          <EmptyState label={t("favorites.empty")} />
          <button onClick={() => router.push("/mercado")} className={buttonCls("lime", "md")}>
            {t("favorites.goToMarket")}
          </button>
        </div>
      ) : favorites.length === 0 ? (
        <div className="mt-4"><EmptyState label={t("market.empty.assets")} /></div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {favorites.map((o) => {
            const meta = familyMeta[o.family];
            return (
              <div key={o.id} className="card-surface spot flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
                    <FamilyIcon family={o.family} className="h-5 w-5" />
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => user && toggleFavorite(o.id, user.id)}
                      title={t("market.favorite.remove")}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-rose-400 transition-colors hover:text-rose-300"
                    >
                      <Heart className="h-4 w-4 fill-rose-400" />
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
                  <span className="truncate">{o.company ?? t("common.noInfo")}</span>
                  <span className="shrink-0">{timeAgo(o.updatedAt, lang)}</span>
                </div>

                <button
                  onClick={() => setViewing(o)}
                  className={cn(buttonCls("ghost", "sm"), "mt-3 w-full")}
                >
                  <Eye className="h-3.5 w-3.5" /> {t("common.view")}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <AnimatePresence>{viewing && <ViewDrawer opportunity={viewing} onClose={() => setViewing(null)} />}</AnimatePresence>
    </div>
  );
}

function ViewDrawer({ opportunity: o, onClose }: { opportunity: Opportunity; onClose: () => void }) {
  const { t, lang } = useI18n();
  const meta = familyMeta[o.family];
  return (
    <div onClick={onClose} className="fixed inset-0 z-[150] flex justify-end bg-black/60 backdrop-blur-sm">
      <div onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-md overflow-y-auto border-l border-line-2 bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: `${meta.accent}1a`, color: meta.accent }}>
            <FamilyIcon family={o.family} className="h-5 w-5" />
          </span>
          <div>
            <h3 className="display text-lg leading-tight text-text">{o.title}</h3>
            <p className="text-[0.78rem] text-dim">{o.location} · {o.country}</p>
          </div>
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
        </div>
        {o.notes && (
          <div className="mt-4">
            <p className="mb-1.5 text-[0.72rem] uppercase tracking-wide text-dim">Notas</p>
            <p className="rounded-xl border border-line-2 bg-surface-2 p-3 text-[0.84rem] text-muted">{o.notes}</p>
          </div>
        )}
        <button onClick={onClose} className="mt-5 text-[0.8rem] text-dim hover:text-text">{t("common.close")}</button>
      </div>
    </div>
  );
}
