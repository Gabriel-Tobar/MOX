"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, Users as UsersIcon } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/common";
import { Card, Badge, Select, Avatar } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { timeAgo, cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Role, UserProfile } from "@/lib/types";

const roleTone: Record<Role, string> = {
  admin: "bg-lime/10 text-lime-soft ring-lime/25",
  seller: "bg-sky-500/10 text-sky-300 ring-sky-500/25",
  buyer: "bg-violet-500/10 text-violet-300 ring-violet-500/25",
};

/**
 * ADM: lista todos os usuários cadastrados no banco (Supabase) e permite mudar o papel
 * (comprador/vendedor/administrador) de qualquer conta. Só funciona com backend real ligado —
 * em modo demo cada navegador tem seu próprio usuário isolado, não existe "todos os usuários".
 */
export default function UsuariosPage() {
  const { t, lang } = useI18n();
  const { user, supabaseEnabled, adminListUsers, adminUpdateUser } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseEnabled) {
      setLoading(false);
      return;
    }
    adminListUsers().then((list) => {
      setUsers(list);
      setLoading(false);
    });
  }, [supabaseEnabled, adminListUsers]);

  async function changeRole(u: UserProfile, role: Role) {
    setSavingId(u.id);
    try {
      const enabledRoles = Array.from(new Set<Role>([...u.enabledRoles, role]));
      await adminUpdateUser(u.id, { role, enabledRoles, sellerVerified: role === "seller" || role === "admin" ? true : u.sellerVerified });
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, role, enabledRoles } : x)));
      toast(t("common.save"), "success");
    } catch {
      toast(t("login.err.generic"), "error");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <PageHeader title={t("users.title")} subtitle={t("users.subtitle")} />

      {!supabaseEnabled ? (
        <Card spotlight={false} className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div>
            <p className="text-[0.88rem] font-medium text-text">{t("users.demo.title")}</p>
            <p className="mt-1 text-[0.82rem] text-dim">{t("users.demo.body")}</p>
          </div>
        </Card>
      ) : loading ? (
        <p className="text-[0.86rem] text-dim">{t("common.loading")}</p>
      ) : users.length === 0 ? (
        <EmptyState label={t("users.empty")} />
      ) : (
        <div className="space-y-2.5">
          {users.map((u) => (
            <Card key={u.id} spotlight={false} className="flex flex-wrap items-center gap-3.5 py-3.5">
              <Avatar name={u.name} url={u.avatarUrl} size={38} />
              <div className="min-w-[180px] flex-1">
                <p className="flex items-center gap-2 text-[0.86rem] font-medium text-text">
                  {u.name}
                  {u.id === user?.id && <Badge className="bg-surface-3 text-dim ring-line-2">{t("users.you")}</Badge>}
                </p>
                <p className="text-[0.76rem] text-dim">{u.email}</p>
              </div>
              <Badge className={roleTone[u.role]}>{t(`role.${u.role}` as DictKey)}</Badge>
              <p className="w-28 shrink-0 text-[0.72rem] text-dim">{timeAgo(u.createdAt, lang)}</p>
              <Select
                value={u.role}
                disabled={u.id === user?.id || savingId === u.id}
                onChange={(e) => changeRole(u, e.target.value as Role)}
                className={cn("w-44 shrink-0", savingId === u.id && "opacity-60")}
              >
                <option value="buyer">{t("role.buyer")}</option>
                <option value="seller">{t("role.seller")}</option>
                <option value="admin">{t("role.admin")}</option>
              </Select>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
