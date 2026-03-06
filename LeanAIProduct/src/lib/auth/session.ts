import type { PortalRole } from "@/lib/rbac/roles";

export interface PortalSession {
  userId: string;
  name: string;
  role: PortalRole;
}

export const defaultSession: PortalSession = {
  userId: "demo-user",
  name: "Product Manager",
  role: (process.env.NEXT_PUBLIC_DEFAULT_ROLE as PortalRole | undefined) ?? "PRODUCT_MANAGER",
};
