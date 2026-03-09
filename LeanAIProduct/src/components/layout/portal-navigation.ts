export interface PortalNavItem {
  label: string;
  path: string;
  icon: string;
}

export const portalNavigation: PortalNavItem[] = [
  { label: "Dashboard", path: "/dashboard", icon: "dashboard" },
  { label: "Initiatives", path: "/approval-center", icon: "initiatives" },
  { label: "Initiative Board", path: "/initiative-board", icon: "board" },
  { label: "Analytics", path: "/analytics", icon: "analytics" },
  { label: "AI Advisor", path: "/ai-advisor", icon: "ai" },
];
