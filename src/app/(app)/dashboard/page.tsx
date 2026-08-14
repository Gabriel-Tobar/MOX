"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * O Dashboard deixou de ser uma página: virou o painel dentro do Início (pra todo mundo,
 * inclusive ADM). A rota fica só pra não quebrar link/favorito antigo.
 */
export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/inicio");
  }, [router]);

  return null;
}
