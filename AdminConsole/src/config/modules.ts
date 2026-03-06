import { navSections } from "@/config/navigation";

export interface RouteSpec {
  title: string;
  module: string;
  endpoints: string[];
  components: string[];
}

const specs: Record<string, RouteSpec> = {
  "/dashboard": {
    title: "Dashboard",
    module: "Overview",
    endpoints: ["GET /api/v1/insights/outcomes", "GET /api/v1/insights/approvals"],
    components: ["KpiCards", "RecentTasks", "PipelineStatus"],
  },
  "/identity/users": {
    title: "Users",
    module: "Identity",
    endpoints: ["GET /users", "POST /users", "GET /users/{id}", "PUT /users/{id}", "DELETE /users/{id}"],
    components: ["UsersTable", "SearchBar", "CreateUserButton"],
  },
  "/identity/roles": {
    title: "Roles",
    module: "Identity",
    endpoints: ["GET /roles", "POST /roles"],
    components: ["RolesTable", "PermissionMatrix"],
  },
  "/identity/permissions": {
    title: "Permissions",
    module: "Identity",
    endpoints: ["GET /permissions", "POST /permissions"],
    components: ["PermissionsTable", "RoleBindingPanel"],
  },
  "/identity/groups": {
    title: "Groups",
    module: "Identity",
    endpoints: ["GET /groups", "POST /groups"],
    components: ["GroupsTable", "GroupMembersEditor"],
  },
  "/governance/gate-policies": {
    title: "Gate Policies",
    module: "Governance",
    endpoints: ["GET /api/v1/governance/gate-policies", "POST /api/v1/governance/gate-policies"],
    components: ["PolicyTable", "PolicyEditor"],
  },
  "/governance/prism-policies": {
    title: "PRiSM Policies",
    module: "Governance",
    endpoints: ["GET /prism-policies", "POST /prism-policies"],
    components: ["PolicyMatrix"],
  },
  "/governance/compliance-rules": {
    title: "Compliance Rules",
    module: "Governance",
    endpoints: ["GET /compliance-rules", "POST /compliance-rules"],
    components: ["RulesTable", "RuleEditor"],
  },
  "/ai/resources": {
    title: "Resources",
    module: "AI Platform",
    endpoints: ["GET /api/v1/resource-registry/resources", "POST /api/v1/resource-registry/resources"],
    components: ["ResourceTable", "ResourceForm", "ConnectionTest"],
  },
  "/ai/services": {
    title: "Services",
    module: "AI Platform",
    endpoints: ["GET /api/v1/resource-registry/services", "POST /api/v1/resource-registry/services"],
    components: ["ServiceTable", "ServiceForm"],
  },
  "/ai/resource-mapping": {
    title: "Resource Mapping",
    module: "AI Platform",
    endpoints: ["GET /api/v1/resource-registry/mappings", "POST /api/v1/resource-registry/mappings"],
    components: ["ServiceResourceMatrix"],
  },
  "/ai/skills": {
    title: "Skills",
    module: "AI Platform",
    endpoints: ["GET /api/v2/skills", "POST /api/v2/skills", "GET /skills/{id}", "PUT /skills/{id}"],
    components: ["SkillTable", "SkillEditor"],
  },
  "/ai/skill-types": {
    title: "Skill Types",
    module: "AI Platform",
    endpoints: ["GET /ai/skill-types", "POST /ai/skill-types"],
    components: ["SkillTypeTable", "SkillTypeEditor"],
  },
  "/ai/capabilities": {
    title: "Capabilities",
    module: "AI Platform",
    endpoints: ["GET /api/v2/capabilities", "POST /api/v2/capabilities", "PUT /capabilities/{id}"],
    components: ["CapabilityTable", "CapabilityDesigner"],
  },
  "/knowledge/items": {
    title: "Knowledge Base",
    module: "Knowledge",
    endpoints: ["GET /knowledge", "POST /knowledge"],
    components: ["KnowledgeTable", "KnowledgeEditor"],
  },
  "/knowledge/documents": {
    title: "Documents",
    module: "Knowledge",
    endpoints: ["POST /knowledge/documents"],
    components: ["UploadDocument", "DocumentList"],
  },
  "/knowledge/graph": {
    title: "Graph",
    module: "Knowledge",
    endpoints: ["POST /api/v2/knowledge-graph/nodes", "POST /api/v2/knowledge-graph/edges"],
    components: ["GraphVisualization"],
  },
  "/workflow/stages": {
    title: "Journey Stages",
    module: "Workflow",
    endpoints: ["GET /workflow/stages", "POST /workflow/stages"],
    components: ["StageTable", "StageEditor"],
  },
  "/workflow/transitions": {
    title: "Approval Rules",
    module: "Workflow",
    endpoints: ["GET /workflow/transitions", "POST /workflow/transitions"],
    components: ["WorkflowDiagramEditor"],
  },
  "/taxonomy/domains": {
    title: "Domains",
    module: "Taxonomy",
    endpoints: ["GET /taxonomy/domains", "POST /taxonomy/domains"],
    components: ["DomainTable", "DomainForm"],
  },
  "/taxonomy/categories": {
    title: "Categories",
    module: "Taxonomy",
    endpoints: ["GET /taxonomy/categories", "POST /taxonomy/categories"],
    components: ["CategoryTree", "CategoryEditor"],
  },
  "/taxonomy/tags": {
    title: "Tags",
    module: "Taxonomy",
    endpoints: ["GET /taxonomy/tags", "POST /taxonomy/tags"],
    components: ["TagTable", "TagEditor"],
  },
  "/taxonomy/markets": {
    title: "Markets",
    module: "Taxonomy",
    endpoints: ["GET /taxonomy/markets", "POST /taxonomy/markets"],
    components: ["MarketTable", "MarketForm"],
  },
  "/taxonomy/regulations": {
    title: "Regulations",
    module: "Taxonomy",
    endpoints: ["GET /taxonomy/regulations", "POST /taxonomy/regulations"],
    components: ["RegulationTable", "RegulationForm"],
  },
  "/initiatives/board": {
    title: "Initiative Board",
    module: "Initiatives",
    endpoints: ["GET /api/v1/initiative-board"],
    components: ["InitiativeTable", "InitiativeDetail"],
  },
  "/initiatives/teams": {
    title: "Teams",
    module: "Initiatives",
    endpoints: ["GET /api/v1/teams", "POST /api/v1/teams"],
    components: ["TeamTable", "TeamEditor"],
  },
  "/initiatives/collaboration-map": {
    title: "Collaboration Map",
    module: "Initiatives",
    endpoints: ["GET /api/v1/initiative-board/collaboration-map"],
    components: ["CollaborationMap"],
  },
  "/system/logs": {
    title: "Logs",
    module: "System",
    endpoints: ["GET /logs"],
    components: ["LogViewer"],
  },
  "/system/metrics": {
    title: "Metrics",
    module: "System",
    endpoints: ["GET /metrics"],
    components: ["MetricsDashboard"],
  },
  "/system/health": {
    title: "Health",
    module: "System",
    endpoints: ["GET /health/live", "GET /health/ready"],
    components: ["HealthStatusCards"],
  },
};

for (const section of navSections) {
  for (const item of section.items) {
    if (!specs[item.path]) {
      specs[item.path] = {
        title: item.label,
        module: section.label,
        endpoints: [],
        components: [],
      };
    }
  }
}

export const routeSpecs = specs;

export const getRouteSpec = (path: string): RouteSpec | undefined => routeSpecs[path];
