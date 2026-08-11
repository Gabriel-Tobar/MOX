"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { useAuth } from "@/lib/auth";

/** Só o ADM tem um dashboard próprio — o resto dos usuários vê o mesmo painel dentro de Início. */
export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user && user.role !== "admin") router.replace("/inicio");
  }, [user, router]);

  if (!user || user.role !== "admin") return null;
  return <AdminDashboard />;
}
