"use client";

import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { BuyerDashboard } from "@/components/dashboard/buyer-dashboard";
import { SellerDashboard } from "@/components/dashboard/seller-dashboard";
import { useAuth } from "@/lib/auth";

export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === "admin") return <AdminDashboard />;
  if (user.role === "seller") return <SellerDashboard />;
  return <BuyerDashboard />;
}
