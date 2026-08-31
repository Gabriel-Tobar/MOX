"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth, type PublicProfile } from "@/lib/auth";
import { useData } from "@/lib/store";

/** Uma pessoa que dá pra abrir, avaliar ou chamar pra conversar. */
export interface NetworkPerson {
  id: string;
  name: string;
  avatarUrl?: string;
  company?: string;
  position?: string;
  country?: string;
  ratingAvg?: number;
  ratingCount?: number;
  /** Quantos ativos essa pessoa anunciou — o que dá peso a ela na busca. */
  assetsCount: number;
}

/**
 * Todo mundo que a rede conhece, pronto pra busca e pra lista de contatos.
 *
 * Vem de duas fontes que se completam: os perfis cadastrados (banco, quando existe) e
 * as pessoas que aparecem nos dados do sistema — quem anunciou um ativo tem nome e id
 * gravados nele, mesmo que o perfil não esteja acessível. Sem as duas, o modo demo
 * ficaria com uma busca de pessoas vazia e a lista de contatos do chat também.
 */
export function useNetworkPeople(): NetworkPerson[] {
  const { listNetworkProfiles, user } = useAuth();
  const { opportunities, conversations } = useData();
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);

  useEffect(() => {
    let alive = true;
    listNetworkProfiles()
      .then((list) => { if (alive) setProfiles(list); })
      .catch(() => { if (alive) setProfiles([]); });
    return () => { alive = false; };
  }, [listNetworkProfiles]);

  return useMemo(() => {
    const byId = new Map<string, NetworkPerson>();

    function put(person: NetworkPerson) {
      const existing = byId.get(person.id);
      // O perfil cadastrado é a fonte mais confiável: ele completa o registro derivado
      // dos ativos, sem apagar a contagem que já foi somada.
      byId.set(person.id, existing ? { ...existing, ...person, assetsCount: Math.max(existing.assetsCount, person.assetsCount) } : person);
    }

    // 1) pessoas que anunciaram algo — sempre existem, em qualquer modo
    for (const o of opportunities) {
      if (!o.ownerId) continue;
      const current = byId.get(o.ownerId);
      put({
        id: o.ownerId,
        name: o.ownerName,
        company: o.company,
        country: o.country,
        assetsCount: (current?.assetsCount ?? 0) + 1,
      });
    }

    // 2) quem já conversou comigo, mesmo sem ativo anunciado
    for (const c of conversations) {
      for (const pid of c.participantIds) {
        if (byId.has(pid)) continue;
        put({ id: pid, name: c.participantNames[pid] ?? "Contato", assetsCount: 0 });
      }
    }

    // 3) perfis cadastrados — completam nome, foto, cargo e reputação
    for (const p of profiles) {
      const current = byId.get(p.id);
      put({
        id: p.id,
        name: p.name,
        avatarUrl: p.avatarUrl,
        company: p.company,
        position: p.position,
        country: p.country,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        assetsCount: current?.assetsCount ?? 0,
      });
    }

    // A própria conta não é um contato pra si mesma.
    if (user) byId.delete(user.id);

    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [opportunities, conversations, profiles, user]);
}
