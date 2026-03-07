"use client";

import { DashboardRuntimePanel } from "@/components/module/runtime/DashboardRuntimePanel";
import { IdentityRuntimePanel } from "@/components/module/runtime/IdentityRuntimePanel";
import { TaxonomyRuntimePanel } from "@/components/module/runtime/TaxonomyRuntimePanel";
import { GatePoliciesRuntimePanel } from "@/components/module/runtime/GatePoliciesRuntimePanel";
import { GovernanceRuntimePanel } from "@/components/module/runtime/GovernanceRuntimePanel";
import { HealthRuntimePanel } from "@/components/module/runtime/HealthRuntimePanel";
import { InitiativesRuntimePanel } from "@/components/module/runtime/InitiativesRuntimePanel";
import { CapabilitiesRuntimePanel } from "@/components/module/runtime/CapabilitiesRuntimePanel";
import { SkillsRuntimePanel } from "@/components/module/runtime/SkillsRuntimePanel";
import { ResourceRegistryRuntimePanel } from "@/components/module/runtime/ResourceRegistryRuntimePanel";
import { KnowledgeRuntimePanel } from "@/components/module/runtime/KnowledgeRuntimePanel";
import { WorkflowRuntimePanel } from "@/components/module/runtime/WorkflowRuntimePanel";
import { TeamsRuntimePanel } from "@/components/module/runtime/TeamsRuntimePanel";
import { CollaborationMapRuntimePanel } from "@/components/module/runtime/CollaborationMapRuntimePanel";
import { SystemLogsRuntimePanel } from "@/components/module/runtime/SystemLogsRuntimePanel";
import { SystemMetricsRuntimePanel } from "@/components/module/runtime/SystemMetricsRuntimePanel";

export const RouteRuntimePanels = ({ path }: { path: string }) => {
  if (path === "/dashboard") return <DashboardRuntimePanel />;
  if (path.startsWith("/identity/")) return <IdentityRuntimePanel path={path} />;
  if (path.startsWith("/taxonomy/")) return <TaxonomyRuntimePanel path={path} />;
  if (path === "/ai/resources" || path === "/ai/services" || path === "/ai/resource-mapping") return <ResourceRegistryRuntimePanel path={path} />;
  if (path === "/ai/capabilities") return <CapabilitiesRuntimePanel />;
  if (path === "/ai/skills" || path === "/ai/skill-types") return <SkillsRuntimePanel path={path} />;
  if (path === "/knowledge/items" || path === "/knowledge/documents" || path === "/knowledge/graph" || path === "/knowledge/embeddings") return <KnowledgeRuntimePanel path={path} />;
  if (path === "/workflow/stages" || path === "/workflow/transitions" || path === "/workflow/stage-artifacts") return <WorkflowRuntimePanel path={path} />;
  if (path === "/governance/gate-policies") return <GatePoliciesRuntimePanel />;
  if (path === "/governance/prism-policies" || path === "/governance/compliance-rules") return <GovernanceRuntimePanel path={path} />;
  if (path === "/initiatives/board") return <InitiativesRuntimePanel />;
  if (path === "/initiatives/teams") return <TeamsRuntimePanel />;
  if (path === "/initiatives/collaboration-map") return <CollaborationMapRuntimePanel />;
  if (path === "/system/health") return <HealthRuntimePanel />;
  if (path === "/system/logs") return <SystemLogsRuntimePanel />;
  if (path === "/system/metrics") return <SystemMetricsRuntimePanel />;
  return null;
};
