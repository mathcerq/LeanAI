export interface NavItem {
  label: string;
  path: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const navSections: NavSection[] = [
  {
    label: "Dashboard",
    items: [{ label: "Overview", path: "/dashboard" }],
  },
  {
    label: "Identity",
    items: [
      { label: "Users", path: "/identity/users" },
      { label: "Roles", path: "/identity/roles" },
      { label: "Permissions", path: "/identity/permissions" },
      { label: "Groups", path: "/identity/groups" },
      { label: "API Keys", path: "/identity/api-keys" },
      { label: "Sessions", path: "/identity/sessions" },
    ],
  },
  {
    label: "Governance",
    items: [
      { label: "Gate Policies", path: "/governance/gate-policies" },
      { label: "PRiSM Policies", path: "/governance/prism-policies" },
      { label: "Compliance Rules", path: "/governance/compliance-rules" },
    ],
  },
  {
    label: "AI Platform",
    items: [
      { label: "Resources", path: "/ai/resources" },
      { label: "Services", path: "/ai/services" },
      { label: "Resource Mapping", path: "/ai/resource-mapping" },
      { label: "Skills", path: "/ai/skills" },
      { label: "Skill Types", path: "/ai/skill-types" },
      { label: "Capabilities", path: "/ai/capabilities" },
    ],
  },
  {
    label: "Knowledge",
    items: [
      { label: "Knowledge Base", path: "/knowledge/items" },
      { label: "Documents", path: "/knowledge/documents" },
      { label: "Graph", path: "/knowledge/graph" },
      { label: "Embeddings", path: "/knowledge/embeddings" },
    ],
  },
  {
    label: "Workflow",
    items: [
      { label: "Journey Stages", path: "/workflow/stages" },
      { label: "Transition Rules", path: "/workflow/transitions" },
      { label: "Stage Artifacts", path: "/workflow/stage-artifacts" },
    ],
  },
  {
    label: "Taxonomy",
    items: [
      { label: "Domains", path: "/taxonomy/domains" },
      { label: "Categories", path: "/taxonomy/categories" },
      { label: "Tags", path: "/taxonomy/tags" },
      { label: "Markets", path: "/taxonomy/markets" },
      { label: "Regulations", path: "/taxonomy/regulations" },
      { label: "Risk Types", path: "/taxonomy/risk-types" },
      { label: "Business Units", path: "/taxonomy/business-units" },
      { label: "Products", path: "/taxonomy/products" },
    ],
  },
  {
    label: "Initiatives",
    items: [
      { label: "Initiative Board", path: "/initiatives/board" },
      { label: "Teams", path: "/initiatives/teams" },
      { label: "Collaboration Map", path: "/initiatives/collaboration-map" },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Logs", path: "/system/logs" },
      { label: "Metrics", path: "/system/metrics" },
      { label: "Health", path: "/system/health" },
    ],
  },
];
