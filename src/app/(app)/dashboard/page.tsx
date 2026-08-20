"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/common";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { useAuth } from "@/lib/auth";
import { Mark } from "@/components/brand";

/**
 * Dashboard — página exclusiva do ADM. Usuário comum não tem painel de números em canto
 * nenhum do sistema (o mundo dele é catálogo: Mercado, melhores ativos, novidades), então
 * quem não é ADM que chegar aqui por link antigo é mandado de volta pro Início.
 */
export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!loading && user && !isAdmin) router.replace("/inicio");
  }, [loading, user, isAdmin, router]);

  if (!isAdmin) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Mark className="h-8 w-8 animate-pulse" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="A operação inteira da MOX em números." />
      <AdminDashboard />
    </div>
  );
}
