"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { AppFooter } from "@/components/shell/footer";
import { SupportWidget } from "@/components/shell/support-widget";
import { AccountGateScreen, InactiveAccountBanner, PlanLockedScreen, UserStatusGateScreen, type GateReason, type UserGateStatus } from "@/components/shell/account-gate";
import { OnboardingGate } from "@/components/shell/onboarding-gate";
import { EventReminderBanner } from "@/components/shell/event-reminder";
import { UserAlertBanner } from "@/components/shell/user-alert-banner";
import { WelcomeTour } from "@/components/shell/welcome-tour";
import { Mark } from "@/components/brand";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";
import { useNotifications } from "@/lib/notifications";
import { navForAccount, navItems } from "@/lib/nav";
import { cn } from "@/lib/utils";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { companies } = useData();
  const { markHrefSeen } = useNotifications();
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

  // Abrir a página é o que "vê" as novidades dela: o brilho no menu apaga aqui.
  useEffect(() => {
    markHrefSeen(pathname);
  }, [pathname, markHrefSeen]);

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

  const planLocked =
    !isAdmin && !gateReason && navItems.some((i) => i.href === pathname) && !visibleHrefs.includes(pathname);

  // Mini-formulário de 4 perguntas — só depois que a conta passou pelos outros bloqueios
  // (bloqueada/pendente não chega a ver isso) e só uma vez, até `onboarded` virar true.
  const needsOnboarding = !isAdmin && !userGate && !gateReason && !user.onboarded;
  if (needsOnboarding) return <OnboardingGate />;

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar
        open={sidebarOpen}
        collapsed={isAdmin ? collapsed : true}
        forceOverlay={!isAdmin}
        company={company}
        onClose={() => setSidebarOpen(false)}
      />
      {/* 264px do rail + o respiro das duas laterais dele, agora que ele flutua */}
      <div className={cn("transition-[padding] duration-300", isAdmin && !collapsed && "lg:pl-[288px]")}>
        <Topbar
          variant={isAdmin ? "sidebar" : "menu"}
          onMenu={() => setSidebarOpen(true)}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
        {inactive && !userGate && <InactiveAccountBanner />}
        {isAdmin && <EventReminderBanner />}
        {!isAdmin && !userGate && <UserAlertBanner email={user.email} />}
        {!userGate && !gateReason && <WelcomeTour />}
        <main className={cn("mx-auto px-4 py-6 sm:px-6 sm:py-8", isAdmin ? "max-w-[1240px]" : "max-w-[1440px]")}>
          {userGate ? (
            <UserStatusGateScreen status={userGate} />
          ) : gateReason ? (
            <AccountGateScreen reason={gateReason} />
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
