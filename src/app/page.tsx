"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Mark } from "@/components/brand";

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    router.replace("/inicio");
  }, [user, loading, router]);

  return (
    <div className="grid min-h-screen place-items-center bg-bg">
      <Mark className="h-10 w-10 animate-pulse" />
    </div>
  );
}
