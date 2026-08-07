"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { AppFooter } from "@/components/shell/footer";
import { SupportWidget } from "@/components/shell/support-widget";
import { AccountGateScreen, InactiveAccountBanner, PlanLockedScreen, SellerLockedScreen, UserStatusGateScreen, type GateReason, type UserGateStatus } from "@/components/shell/account-gate";
import { EventReminderBanner } from "@/components/shell/event-reminder";
import { UserAlertBanner } from "@/components/shell/user-alert-banner";
import { SellerWaitingScreen } from "@/components/shell/seller-waiting";
import { Mark } from "@/components/brand";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";
import { navForAccount, navItems } from "@/lib/nav";
import { cn } from "@/lib/utils";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, verifySeller } = useAuth();
  const { companies, sellerApplications } = useData();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false); // drawer mobile
  const [collapsed, setCollapsed] = useState(true); // tela cheia desktop — inicia fechada

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    setCollapsed(localStorage.getItem("elementos.sidebar") !== "open");
  }, []);

  const myApp = useMemo(() => {
    if (!user) return null;
    const mine = sellerApplications.filter((a) => a.userEmail === user.email);
    if (!mine.length) return null;
    return [...mine].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  }, [sellerApplications, user]);

  // Aprovação detectada (nesta aba ou sincronizada de outra) → libera o acesso de vendedor automaticamente.
  useEffect(() => {
    if (!user || user.role === "admin") return;
    if (myApp?.status === "aprovado" && !user.sellerVerified) verifySeller();
  }, [user, myApp, verifySeller]);

  // Escolheu vendedor (login/signup ou troca de papel) mas ainda não tem pedido em análise → manda preencher o formulário.
  useEffect(() => {
    if (!user || user.role === "admin") return;
    if (user.role === "seller" && !user.sellerVerified && myApp?.status !== "pendente" && pathname !== "/perfil") {
      router.replace("/perfil?verify=seller");
    }
  }, [user, myApp, pathname, router]);

  function toggleCollapse() {
    setCollapsed((c) => {
      const next = !c;
      localStorage.setItem("elementos.sidebar", next ? "collapsed" : "open");
      return next;
    });
  }

  const company = useMemo(
    () => companies.find((c) => c.id === user?.companyId),
    [companies, user?.companyId],
  );

  const visibleHrefs = useMemo(
    () => (user ? navForAccount(user.role, company).map((i) => i.href) : []),
    [user, company],
  );

  if (loading || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg">
        <Mark className="h-10 w-10 animate-pulse" />
      </div>
    );
  }

  const isAdmin = user.role === "admin";

  // Status do próprio usuário (definido pelo ADM no Banco das Empresas) tranca tudo,
  // antes de qualquer outra regra — só "ativo" segue para o sistema.
  const userGate: UserGateStatus | null =
    !isAdmin && user.status && user.status !== "ativo" ? (user.status as UserGateStatus) : null;

  if (!isAdmin && myApp?.status === "pendente") {
    return <SellerWaitingScreen />;
  }

  const gateReason: GateReason | null =
    !isAdmin && company
      ? company.accountStatus === "teste"
        ? "pending"
        : company.accountStatus === "bloqueado"
          ? "blocked"
          : company.accountStatus === "suspenso"
            ? "suspended"
            : null
      : null;
  const inactive = !isAdmin && company?.accountStatus === "inativo";

  const currentNavItem = navItems.find((i) => i.href === pathname);
  const sellerLocked = !isAdmin && user.role === "buyer" && currentNavItem?.sellerOnly === true;

  const planLocked =
    !isAdmin && !gateReason && !sellerLocked && navItems.some((i) => i.href === pathname) && !visibleHrefs.includes(pathname);

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar
        open={sidebarOpen}
        collapsed={isAdmin ? collapsed : true}
        forceOverlay={!isAdmin}
        company={company}
        onClose={() => setSidebarOpen(false)}
      />
      <div className={cn("transition-[padding] duration-300", isAdmin && !collapsed && "lg:pl-[264px]")}>
        <Topbar
          variant={isAdmin ? "sidebar" : "menu"}
          onMenu={() => setSidebarOpen(true)}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
        {inactive && !userGate && <InactiveAccountBanner />}
        {isAdmin && <EventReminderBanner />}
        {!isAdmin && !userGate && <UserAlertBanner email={user.email} />}
        <main className={cn("mx-auto px-4 py-6 sm:px-6 sm:py-8", isAdmin ? "max-w-[1240px]" : "max-w-[1440px]")}>
          {userGate ? (
            <UserStatusGateScreen status={userGate} />
          ) : gateReason ? (
            <AccountGateScreen reason={gateReason} />
          ) : sellerLocked ? (
            <SellerLockedScreen />
          ) : planLocked ? (
            <PlanLockedScreen />
          ) : (
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 0.8, 0.3, 1] }}
            >
              {children}
            </motion.div>
          )}
        </main>
        {!userGate && !gateReason && !planLocked &&<AppFooter company={company} />}
      </div>
      {!userGate && !gateReason && !planLocked &&<SupportWidget />}
    </div>
  );
}
