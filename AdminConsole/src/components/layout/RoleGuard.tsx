"use client";

import { usePathname } from "next/navigation";
import { canAccessRoute } from "@/lib/rbac";
import { useAuthStore } from "@/store/auth-store";

export const RoleGuard = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const role = useAuthStore((s) => s.role);

  if (!canAccessRoute(role, pathname)) {
    return (
      <div className="section-card p-8">
        <h1 className="text-2xl font-bold">Acesso negado</h1>
        <p className="mt-2 text-textDim">O papel atual ({role}) nao possui permissao para acessar esta rota.</p>
      </div>
    );
  }

  return <>{children}</>;
};
