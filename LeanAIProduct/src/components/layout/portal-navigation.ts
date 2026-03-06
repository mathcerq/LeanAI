export interface PortalNavItem {
  label: string;
  path: string;
}

export const portalNavigation: PortalNavItem[] = [
  { label: "Dashboard", path: "/dashboard" },
  { label: "My Initiatives", path: "/my-initiatives" },
  { label: "Approval Center", path: "/approval-center" },
  { label: "Initiative Board", path: "/initiative-board" },
  { label: "Analytics", path: "/analytics" },
];
