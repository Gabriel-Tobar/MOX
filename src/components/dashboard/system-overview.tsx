"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Heart,
  LifeBuoy,
  MessageCircle,
  MessagesSquare,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { Card, SectionTitle } from "@/components/ui";
import { Bars } from "@/components/charts";
import { FamilyIcon } from "@/components/family-icon";
import { useData } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { isGoodAsset, isNewAsset, productKindList, productKindOf, productKindMeta } from "@/lib/meta";
import { cn, compact, money, timeAgo } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

/**
 * Visão de sistema do ADM — o retrato completo da plataforma num lugar só.
 *
 * O painel antigo respondia "como vai o funil comercial". Isso aqui responde a outra
 * pergunta, que era a que faltava: como vai o SISTEMA — quantas contas existem e em que
 * estado, o que está travado esperando o ADM, o que o mercado está publicando e vendo,
 * e o que a rede está dizendo e conversando. Só dado real do store: nada de número
 * fabricado pra encher a tela.
 */
export function SystemOverview() {
  const { t, lang } = useI18n();
  const {
    opportunities,
    projects,
    companies,
    teamMembers,
    internalStaff,
    categories,
    drafts,
    folders,
    supportTickets,
    events,
    tasks,
    reviews,
    conversations,
    chatMessages,
    closures,
    characterizations,
    pendingOpportunities,
  } = useData();

  /* ---------- Contas e acesso ---------- */
  const accountStats = useMemo(() => {
    const byStatus = companies.reduce<Record<string, number>>((acc, c) => {
      acc[c.accountStatus] = (acc[c.accountStatus] ?? 0) + 1;
      return acc;
    }, {});
    const byPlan = companies.reduce<Record<string, number>>((acc, c) => {
      acc[c.plan] = (acc[c.plan] ?? 0) + 1;
      return acc;
    }, {});
    return {
      total: companies.length,
      ativas: byStatus.ativo ?? 0,
      pendentes: byStatus.teste ?? 0,
      bloqueadas: (byStatus.bloqueado ?? 0) + (byStatus.suspenso ?? 0),
      verificadas: companies.filter((c) => c.status === "verificada").length,
      emValidacao: companies.filter((c) => c.status === "validacao").length,
      semAcesso: companies.filter((c) => !c.accessGranted).length,
      byPlan,
    };
  }, [companies]);

  /* ---------- Mercado ---------- */
  const marketStats = useMemo(() => {
    const aprovados = opportunities.filter((o) => (o.approval ?? "aprovado") === "aprovado");
    const views = opportunities.reduce((a, o) => a + (o.viewsCount ?? 0), 0);
    const favorites = opportunities.reduce((a, o) => a + (o.favoritesCount ?? 0), 0);
    const contacts = opportunities.reduce((a, o) => a + (o.contactsCount ?? 0), 0);
    return {
      total: opportunities.length,
      publicados: aprovados.length,
      pendentes: pendingOpportunities.length,
      novos: aprovados.filter((o) => isNewAsset(o)).length,
      bons: aprovados.filter((o) => isGoodAsset(o.favoritesCount)).length,
      semMidia: aprovados.filter((o) => !o.imageUrl && !o.videoUrl).length,
      views,
      favorites,
      contacts,
      // Quantos, de cada 100 que abriram um ativo, chegaram a puxar conversa.
      conversao: views > 0 ? Math.round((contacts / views) * 100) : 0,
      volume: aprovados.reduce((a, o) => a + o.volumeTon, 0),
      valor: aprovados.reduce((a, o) => a + o.estValue, 0),
    };
  }, [opportunities, pendingOpportunities]);

  const byKind = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const o of opportunities) {
      const k = productKindOf(o);
      acc[k] = (acc[k] ?? 0) + 1;
    }
    return acc;
  }, [opportunities]);

  const topAssets = useMemo(
    () =>
      [...opportunities]
        .filter((o) => (o.approval ?? "aprovado") === "aprovado")
        .sort((a, b) => (b.viewsCount ?? 0) - (a.viewsCount ?? 0))
        .slice(0, 5),
    [opportunities],
  );

  const byFamily = useMemo(() => {
    const acc = opportunities.reduce<Record<string, number>>((a, o) => {
      a[o.family] = (a[o.family] ?? 0) + 1;
      return a;
    }, {});
    return Object.entries(acc)
      .map(([label, value]) => ({ label: t(`fam.${label}` as DictKey).split(" ")[0], value }))
      .sort((a, b) => b.value - a.value);
  }, [opportunities, t]);

  /* ---------- Reputação da rede ---------- */
  const reviewStats = useMemo(() => {
    const visible = reviews.filter((r) => !r.hidden);
    const avg = visible.length ? visible.reduce((a, r) => a + r.stars, 0) / visible.length : 0;
    return {
      visiveis: visible.length,
      ocultas: reviews.filter((r) => r.hidden).length,
      media: avg,
      negativas: visible.filter((r) => r.stars <= 2).length,
      semResposta: visible.filter((r) => r.stars <= 2 && !r.reply).length,
    };
  }, [reviews]);

  const recentReviews = useMemo(
    () =>
      [...reviews]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [reviews],
  );

  /* ---------- Conversas ---------- */
  const chatStats = useMemo(() => {
    const ativas = conversations.filter((c) => !!c.lastMessageAt);
    const last24h = chatMessages.filter(
      (m) => Date.now() - new Date(m.at).getTime() < 24 * 60 * 60 * 1000,
    ).length;
    return {
      conversas: conversations.length,
      // Conversa aberta e nunca usada é sinal de fricção: o botão foi clicado e parou ali.
      paradas: conversations.length - ativas.length,
      mensagens: chatMessages.length,
      last24h,
      deAtivo: conversations.filter((c) => !!c.opportunityId).length,
    };
  }, [conversations, chatMessages]);

  /* ---------- Fila do ADM ---------- */
  const openTickets = supportTickets.filter((tk) => tk.status !== "resolvido").length;
  const openTasks = tasks.filter((tk) => tk.status !== "concluida").length;
  const overdueTasks = tasks.filter(
    (tk) => tk.status !== "concluida" && tk.dueAt && new Date(tk.dueAt).getTime() < Date.now(),
  ).length;
  const upcomingEvents = events.filter((e) => new Date(e.startAt).getTime() > Date.now()).length;

  const queue = [
    { label: "Ativos aguardando aprovação", value: marketStats.pendentes, href: "/aprovacoes", icon: <ShieldCheck className="h-4 w-4" />, urgent: marketStats.pendentes > 0 },
    { label: "Contas pendentes de liberação", value: accountStats.pendentes, href: "/empresas", icon: <Building2 className="h-4 w-4" />, urgent: accountStats.pendentes > 0 },
    { label: "Chamados de suporte abertos", value: openTickets, href: "/suporte", icon: <LifeBuoy className="h-4 w-4" />, urgent: openTickets > 0 },
    { label: "Tarefas internas em aberto", value: openTasks, href: "/tarefas", icon: <CheckCircle2 className="h-4 w-4" />, urgent: overdueTasks > 0 },
    { label: "Avaliações negativas sem resposta", value: reviewStats.semResposta, href: null, icon: <Star className="h-4 w-4" />, urgent: reviewStats.semResposta > 0 },
  ];
  const queueTotal = queue.reduce((a, q) => a + q.value, 0);

  return (
    <div className="space-y-3.5">
      {/* ---------- O que precisa do ADM ---------- */}
      <Card spotlight={false}>
        <SectionTitle
          title="Fila do administrador"
          hint={queueTotal > 0 ? `${queueTotal} ${queueTotal === 1 ? "item esperando você" : "itens esperando você"}` : "Nada travado no momento"}
          right={
            queueTotal > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-pill bg-amber-500/10 px-2.5 py-1 text-[0.72rem] text-amber-300">
                <AlertTriangle className="h-3 w-3" /> {queueTotal}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-pill bg-lime/10 px-2.5 py-1 text-[0.72rem] text-lime-soft">
                <CheckCircle2 className="h-3 w-3" /> Em dia
              </span>
            )
          }
        />
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {queue.map((q) => {
            const body = (
              <>
                <div className="flex items-start justify-between">
                  <span className={cn("grid h-8 w-8 place-items-center rounded-lg", q.urgent ? "bg-amber-500/10 text-amber-300" : "bg-surface-3 text-dim")}>
                    {q.icon}
                  </span>
                  {q.href && <ArrowUpRight className="h-3.5 w-3.5 text-dim opacity-0 transition-opacity group-hover:opacity-100" />}
                </div>
                <p className={cn("mt-2.5 display text-xl leading-none", q.urgent ? "text-amber-200" : "text-text")}>{q.value}</p>
                <p className="mt-1 text-[0.7rem] leading-snug text-dim">{q.label}</p>
              </>
            );
            const cls = cn(
              "group rounded-xl border p-3.5 transition-colors",
              q.urgent ? "border-amber-500/30 bg-amber-500/[0.06]" : "border-line-2 bg-surface-2",
              q.href && (q.urgent ? "hover:border-amber-500/50" : "hover:border-lime/30"),
            );
            // Avaliação não tem tela própria de moderação (ela acontece na ficha de quem
            // foi avaliado), então esse item informa sem virar um link que volta pra cá.
            return q.href ? (
              <Link key={q.label} href={q.href} className={cls}>{body}</Link>
            ) : (
              <div key={q.label} className={cls}>{body}</div>
            );
          })}
        </div>
      </Card>

      {/* ---------- Contas na plataforma ---------- */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <Card spotlight={false} className="lg:col-span-2">
          <SectionTitle title="Contas na plataforma" hint="Quem tem acesso ao MOX e em que situação" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatBox icon={<Building2 className="h-4 w-4" />} label="Empresas" value={String(accountStats.total)} tone="lime" href="/empresas" />
            <StatBox icon={<CheckCircle2 className="h-4 w-4" />} label="Ativas" value={String(accountStats.ativas)} tone="lime" href="/empresas" />
            <StatBox icon={<Clock className="h-4 w-4" />} label="Pendentes" value={String(accountStats.pendentes)} tone="amber" href="/empresas" />
            <StatBox icon={<XCircle className="h-4 w-4" />} label="Bloqueadas" value={String(accountStats.bloqueadas)} tone="rose" href="/empresas" />
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatBox icon={<ShieldCheck className="h-4 w-4" />} label="Verificadas" value={String(accountStats.verificadas)} tone="lime" href="/empresas" />
            <StatBox icon={<Clock className="h-4 w-4" />} label="Em validação" value={String(accountStats.emValidacao)} tone="amber" href="/empresas" />
            <StatBox icon={<Users className="h-4 w-4" />} label="Usuários vinculados" value={String(teamMembers.length)} tone="sky" href="/empresas" />
            <StatBox icon={<Users className="h-4 w-4" />} label="Equipe interna" value={String(internalStaff.length)} tone="violet" href="/empresas" />
          </div>

          {/* distribuição por plano */}
          <div className="mt-3.5">
            <p className="mb-1.5 text-[0.72rem] uppercase tracking-wide text-dim">Distribuição por plano</p>
            <div className="flex flex-wrap gap-1.5">
              {(["standard", "inteligencia", "max"] as const).map((plan) => (
                <span key={plan} className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.76rem] text-muted">
                  {t(`plan.${plan}` as DictKey)}
                  <span className="font-medium text-text">{accountStats.byPlan[plan] ?? 0}</span>
                </span>
              ))}
              {accountStats.semAcesso > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-rose-500/25 bg-rose-500/[0.07] px-3 py-1.5 text-[0.76rem] text-rose-300">
                  Sem acesso liberado <span className="font-medium">{accountStats.semAcesso}</span>
                </span>
              )}
            </div>
          </div>
        </Card>

        <Card spotlight={false}>
          <SectionTitle title="Conteúdo cadastrado" hint="Clique em qualquer linha para abrir" />
          <ul className="divide-y divide-line">
            <CountRow label="Ativos no catálogo" value={marketStats.total} href="/mercado" />
            <CountRow label="Projetos" value={projects.length} href="/projetos" />
            <CountRow label="Caracterizações técnicas" value={characterizations.length} href="/caracterizacao" />
            <CountRow label="Categorias do Mercado" value={categories.length} href="/mercado" />
            <CountRow label="Pastas de organização" value={folders.length} href="/projetos" />
            <CountRow label="Rascunhos em aberto" value={drafts.length} href="/oportunidade" />
            <CountRow label="Encerramentos registrados" value={closures.length} href="/encerramento" />
            <CountRow label="Eventos futuros na agenda" value={upcomingEvents} href="/eventos" />
          </ul>
        </Card>
      </div>

      {/* ---------- Mercado ---------- */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <Card spotlight={false} className="lg:col-span-2">
          <SectionTitle
            title="Mercado"
            hint="O catálogo e o que ele movimenta"
            right={
              <Link href="/mercado" className="inline-flex items-center gap-1 text-[0.8rem] text-muted transition-colors hover:text-lime-soft">
                {t("common.viewAll")} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatBox icon={<Boxes className="h-4 w-4" />} label="Publicados" value={String(marketStats.publicados)} tone="lime" href="/mercado" />
            <StatBox icon={<Clock className="h-4 w-4" />} label="Na moderação" value={String(marketStats.pendentes)} tone="amber" href="/aprovacoes" />
            <StatBox icon={<Flame className="h-4 w-4" />} label="Ativos bons" value={String(marketStats.bons)} tone="lime" href="/mercado" />
            <StatBox icon={<TrendingUp className="h-4 w-4" />} label="Novos no mercado" value={String(marketStats.novos)} tone="sky" href="/mercado" />
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatBox icon={<Eye className="h-4 w-4" />} label="Visualizações" value={compact(marketStats.views, lang)} tone="sky" href="/mercado" />
            <StatBox icon={<Heart className="h-4 w-4" />} label="Favoritados" value={String(marketStats.favorites)} tone="violet" href="/favoritos" />
            <StatBox icon={<MessageCircle className="h-4 w-4" />} label="Contatos gerados" value={String(marketStats.contacts)} tone="lime" href="/chat" />
            <StatBox icon={<TrendingUp className="h-4 w-4" />} label="Visita → contato" value={`${marketStats.conversao}%`} tone="amber" />
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
              <p className="text-[0.72rem] uppercase tracking-wide text-dim">Volume publicado</p>
              <p className="display mt-1 text-xl text-text">{compact(marketStats.volume, lang)} t</p>
            </div>
            <div className="rounded-xl border border-line-2 bg-surface-2 p-3.5">
              <p className="text-[0.72rem] uppercase tracking-wide text-dim">Valor estimado em catálogo</p>
              <p className="display mt-1 text-xl text-lime-soft">{money(marketStats.valor, lang)}</p>
            </div>
          </div>

          {/* tipos de produto */}
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {productKindList.map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5 rounded-pill border border-line-2 bg-surface-2 px-3 py-1.5 text-[0.76rem] text-muted">
                {productKindMeta[k].label}
                <span className="font-medium text-text">{byKind[k] ?? 0}</span>
              </span>
            ))}
            {marketStats.semMidia > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-amber-500/25 bg-amber-500/[0.07] px-3 py-1.5 text-[0.76rem] text-amber-300">
                Sem foto nem vídeo <span className="font-medium">{marketStats.semMidia}</span>
              </span>
            )}
          </div>
        </Card>

        <Card spotlight={false}>
          <SectionTitle title="Ativos mais vistos" hint="Onde a atenção está indo" />
          {topAssets.length === 0 ? (
            <p className="py-6 text-center text-[0.8rem] text-dim">{t("common.empty")}</p>
          ) : (
            <ul className="space-y-2">
              {topAssets.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/mercado/${o.id}`}
                    className="flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5 transition-colors hover:border-lime/30"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-3 text-lime-soft">
                      <FamilyIcon family={o.family} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.82rem] text-text">{o.title}</span>
                      <span className="block truncate text-[0.7rem] text-dim">{o.ownerName}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="flex items-center gap-1 text-[0.76rem] text-muted">
                        <Eye className="h-3 w-3" /> {o.viewsCount ?? 0}
                      </span>
                      <span className="flex items-center gap-1 text-[0.7rem] text-dim">
                        <Heart className="h-3 w-3" /> {o.favoritesCount ?? 0}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ---------- Reputação e conversas ---------- */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <Card spotlight={false}>
          <SectionTitle title="Reputação da rede" hint="As avaliações que as contas escrevem" />
          <div className="grid grid-cols-2 gap-2.5">
            <StatBox icon={<Star className="h-4 w-4" />} label="Avaliações" value={String(reviewStats.visiveis)} tone="lime" />
            <StatBox icon={<Star className="h-4 w-4" />} label="Nota média" value={reviewStats.visiveis ? reviewStats.media.toFixed(1) : "0.0"} tone="amber" />
            <StatBox icon={<AlertTriangle className="h-4 w-4" />} label="Negativas (≤2★)" value={String(reviewStats.negativas)} tone="rose" />
            <StatBox icon={<XCircle className="h-4 w-4" />} label="Ocultadas" value={String(reviewStats.ocultas)} tone="violet" />
          </div>
          {reviewStats.semResposta > 0 && (
            <p className="mt-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-[0.76rem] text-amber-300">
              {reviewStats.semResposta} {reviewStats.semResposta === 1 ? "avaliação negativa segue" : "avaliações negativas seguem"} sem resposta do avaliado.
            </p>
          )}
        </Card>

        <Card spotlight={false}>
          <SectionTitle title="Conversas no sistema" hint="Comprador falando com vendedor" right={
            <Link href="/chat" className="inline-flex items-center gap-1 text-[0.8rem] text-muted transition-colors hover:text-lime-soft">
              Abrir <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          } />
          <div className="grid grid-cols-2 gap-2.5">
            <StatBox icon={<MessagesSquare className="h-4 w-4" />} label="Conversas" value={String(chatStats.conversas)} tone="lime" href="/chat" />
            <StatBox icon={<MessageCircle className="h-4 w-4" />} label="Mensagens" value={String(chatStats.mensagens)} tone="sky" href="/chat" />
            <StatBox icon={<TrendingUp className="h-4 w-4" />} label="Nas últimas 24h" value={String(chatStats.last24h)} tone="violet" href="/chat" />
            <StatBox icon={<Boxes className="h-4 w-4" />} label="Vindas de um ativo" value={String(chatStats.deAtivo)} tone="amber" href="/chat" />
          </div>
          {chatStats.paradas > 0 && (
            <p className="mt-2.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 text-[0.76rem] text-dim">
              {chatStats.paradas} {chatStats.paradas === 1 ? "conversa foi aberta e" : "conversas foram abertas e"} nunca receberam mensagem.
            </p>
          )}
        </Card>

        <Card spotlight={false}>
          <SectionTitle title="Avaliações recentes" />
          {recentReviews.length === 0 ? (
            <p className="py-6 text-center text-[0.8rem] text-dim">Ainda ninguém avaliou ninguém.</p>
          ) : (
            <ul className="space-y-2">
              {recentReviews.map((r) => (
                <li key={r.id} className="rounded-xl border border-line-2 bg-surface-2 px-3 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="flex">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className={cn("h-3 w-3", n <= r.stars ? "fill-amber-300 text-amber-300" : "text-line-2")} />
                      ))}
                    </span>
                    {r.hidden && <span className="rounded-pill bg-rose-500/10 px-1.5 py-0.5 text-[0.62rem] text-rose-300">oculta</span>}
                    <span className="ml-auto text-[0.68rem] text-dim">{timeAgo(r.createdAt, lang)}</span>
                  </div>
                  <p className="mt-1 truncate text-[0.78rem] text-muted">
                    <span className="text-text">{r.authorName}</span> avaliou <span className="text-text">{r.targetName}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ---------- Distribuição por família ---------- */}
      {byFamily.length > 0 && (
        <Card spotlight={false}>
          <SectionTitle title="Ativos por família de material" hint="Onde o catálogo está concentrado" />
          <Bars data={byFamily} />
        </Card>
      )}

      {/* ---------- Suporte e agenda ---------- */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Card spotlight={false}>
          <SectionTitle title="Suporte" hint="Chamados abertos pelos usuários" right={
            <Link href="/suporte" className="inline-flex items-center gap-1 text-[0.8rem] text-muted transition-colors hover:text-lime-soft">
              {t("common.viewAll")} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          } />
          <div className="grid grid-cols-3 gap-2.5">
            <StatBox icon={<LifeBuoy className="h-4 w-4" />} label="Abertos" value={String(supportTickets.filter((tk) => tk.status === "aberto").length)} tone="amber" href="/suporte" />
            <StatBox icon={<MessageCircle className="h-4 w-4" />} label="Respondidos" value={String(supportTickets.filter((tk) => tk.status === "respondido").length)} tone="sky" href="/suporte" />
            <StatBox icon={<CheckCircle2 className="h-4 w-4" />} label="Resolvidos" value={String(supportTickets.filter((tk) => tk.status === "resolvido").length)} tone="lime" href="/suporte" />
          </div>
        </Card>

        <Card spotlight={false}>
          <SectionTitle title="Operação interna" hint="Tarefas e agenda da equipe MOX" right={
            <Link href="/tarefas" className="inline-flex items-center gap-1 text-[0.8rem] text-muted transition-colors hover:text-lime-soft">
              {t("common.viewAll")} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          } />
          <div className="grid grid-cols-3 gap-2.5">
            <StatBox icon={<CheckCircle2 className="h-4 w-4" />} label="Tarefas abertas" value={String(openTasks)} tone="lime" href="/tarefas" />
            <StatBox icon={<AlertTriangle className="h-4 w-4" />} label="Atrasadas" value={String(overdueTasks)} tone="rose" href="/tarefas" />
            <StatBox icon={<CalendarClock className="h-4 w-4" />} label="Eventos futuros" value={String(upcomingEvents)} tone="violet" href="/eventos" />
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------------- peças ---------------- */

const toneCls = {
  lime: "bg-lime/10 text-lime-soft",
  sky: "bg-sky-500/10 text-sky-300",
  violet: "bg-violet-500/10 text-violet-300",
  amber: "bg-amber-500/10 text-amber-300",
  rose: "bg-rose-500/10 text-rose-300",
} as const;

/**
 * Quadradinho de número do painel. Com `href`, o card inteiro leva à tela onde aquele
 * número mora — ver "12 pendentes" e ter que procurar a tela na barra lateral era um
 * passo a mais sem motivo.
 */
function StatBox({
  icon,
  label,
  value,
  tone,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: keyof typeof toneCls;
  href?: string;
}) {
  const body = (
    <>
      <span className={cn("grid h-7 w-7 place-items-center rounded-lg", toneCls[tone])}>{icon}</span>
      <p className="display mt-2 text-lg leading-none text-text">{value}</p>
      <p className="mt-1 text-[0.68rem] leading-snug text-dim">{label}</p>
    </>
  );
  if (!href) {
    return <div className="rounded-xl border border-line-2 bg-surface-2 p-3">{body}</div>;
  }
  return (
    <Link
      href={href}
      className="group relative block rounded-xl border border-line-2 bg-surface-2 p-3 transition-colors hover:border-lime/30"
    >
      <ArrowUpRight className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-dim opacity-0 transition-opacity group-hover:opacity-100" />
      {body}
    </Link>
  );
}

/**
 * Linha do "Conteúdo cadastrado". Com `href`, a linha inteira vira o clique que leva
 * direto ao conteúdo — ver o número e ter que caçar a tela na barra lateral era um
 * passo a mais sem motivo.
 */
function CountRow({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <>
      <span className={cn("text-dim", href && "transition-colors group-hover:text-muted")}>{label}</span>
      <span className="ml-auto font-medium text-text">{value}</span>
      {href && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-dim opacity-0 transition-opacity group-hover:opacity-100" />}
    </>
  );
  if (!href) {
    return (
      <li className="flex items-center justify-between py-2 text-[0.82rem]">{body}</li>
    );
  }
  return (
    <li>
      <Link
        href={href}
        className="group -mx-1.5 flex items-center gap-2 rounded-lg px-1.5 py-2 text-[0.82rem] transition-colors hover:bg-surface-2"
      >
        {body}
      </Link>
    </li>
  );
}
