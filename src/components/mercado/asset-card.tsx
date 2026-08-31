"use client";

import Link from "next/link";
import { Eye, Flame, Heart, MessageCircle, MessagesSquare, Pencil, Sparkles, Trash2 } from "lucide-react";
import { StageBadge } from "@/components/common";
import { FamilyIcon } from "@/components/family-icon";
import { useI18n } from "@/lib/i18n";
import { familyCover, familyMeta, isGoodAsset, isNewAsset } from "@/lib/meta";
import { compact, money, timeAgo, cn } from "@/lib/utils";
import type { Opportunity } from "@/lib/types";

/**
 * Card de ativo do Mercado. Vive aqui (e não solto dentro da página) porque a mesma peça
 * aparece na vitrine do Início, dentro das categorias e nos resultados de busca — e todas
 * precisam mostrar exatamente a mesma coisa pra pessoa não achar que são ativos diferentes.
 */
export function AssetCard({
  opportunity: o,
  favorite,
  onToggleFavorite,
  onContact,
  onTalk,
  onEdit,
  onDelete,
}: {
  opportunity: Opportunity;
  favorite: boolean;
  onToggleFavorite?: (o: Opportunity) => void;
  /** Ausente = não mostra o botão de WhatsApp (ex.: ADM olhando o Mercado). */
  onContact?: (o: Opportunity) => void;
  /** Abre a conversa interna com quem anunciou. Ausente = o próprio dono ou ADM. */
  onTalk?: (o: Opportunity) => void;
  /** Ações de ADM — ausentes pra usuário comum. */
  onEdit?: (o: Opportunity) => void;
  onDelete?: (o: Opportunity) => void;
}) {
  const { t, lang } = useI18n();
  const meta = familyMeta[o.family];
  const good = isGoodAsset(o.favoritesCount);
  const fresh = isNewAsset(o);

  return (
    <div className="card-surface spot flex flex-col overflow-hidden p-0 transition-all duration-200 hover:-translate-y-1 hover:shadow-card">
      <Link href={`/mercado/${o.id}`} className="block">
        <div className="relative h-[130px] w-full overflow-hidden">
          <img
            src={o.imageUrl ?? familyCover(o.family)}
            alt=""
            className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.04]"
          />
          <span
            className="absolute left-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg bg-black/50 backdrop-blur"
            style={{ color: meta.accent }}
          >
            <FamilyIcon family={o.family} className="h-4 w-4" />
          </span>
          {/* Um selo por vez: "Ativo bom" (validado pela rede) ganha de "Novo" (recém-aprovado). */}
          {good ? (
            <span
              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-pill bg-lime px-2 py-1 text-[0.66rem] font-semibold text-lime-ink shadow-card"
              title={`${o.favoritesCount} contas favoritaram este ativo`}
            >
              <Flame className="h-3 w-3" /> Ativo bom
            </span>
          ) : (
            fresh && (
              <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-pill bg-sky-400 px-2 py-1 text-[0.66rem] font-semibold text-[#04121b] shadow-card">
                <Sparkles className="h-3 w-3" /> Novo
              </span>
            )
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <StageBadge stage={o.stage} />
          {onToggleFavorite && (
            <button
              onClick={() => onToggleFavorite(o)}
              title={favorite ? t("market.favorite.remove") : t("market.favorite.add")}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[0.72rem] text-dim transition-colors hover:text-rose-300"
            >
              <Heart className={cn("h-4 w-4", favorite && "fill-rose-400 text-rose-400")} />
              {(o.favoritesCount ?? 0) > 0 && <span>{o.favoritesCount}</span>}
            </button>
          )}
        </div>

        <Link href={`/mercado/${o.id}`}>
          <h3 className="mt-3 line-clamp-2 text-[0.95rem] font-medium leading-snug text-text transition-colors hover:text-lime-soft">
            {o.title}
          </h3>
        </Link>
        <p className="mt-1 truncate text-[0.78rem] text-dim">
          {o.location} · {o.country}
        </p>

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
          <Link
            href={`/mercado/${o.id}`}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 py-1.5 text-[0.76rem] font-medium text-muted transition-colors hover:text-lime-soft"
          >
            <Eye className="h-3.5 w-3.5" /> {t("common.view")}
          </Link>
          {onTalk && o.ownerId && (
            <button
              onClick={() => onTalk(o)}
              title="Falar com o vendedor"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-lime/30 bg-lime/10 text-lime-soft transition-colors hover:bg-lime/15"
            >
              <MessagesSquare className="h-3.5 w-3.5" />
            </button>
          )}
          {onContact && o.contactPhone && (
            <button
              onClick={() => onContact(o)}
              title={t("market.contact")}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-lime-soft"
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </button>
          )}
          {onEdit && (
            <button
              onClick={() => onEdit(o)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-lime-soft"
              title={t("common.edit")}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(o)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 text-dim transition-colors hover:text-rose-300"
              title={t("common.delete")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
