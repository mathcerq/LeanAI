"use client";

import { DashboardRuntimePanel } from "@/components/module/runtime/DashboardRuntimePanel";
import { GatePoliciesRuntimePanel } from "@/components/module/runtime/GatePoliciesRuntimePanel";
import { HealthRuntimePanel } from "@/components/module/runtime/HealthRuntimePanel";
import { InitiativesRuntimePanel } from "@/components/module/runtime/InitiativesRuntimePanel";
import { ResourcesRuntimePanel } from "@/components/module/runtime/ResourcesRuntimePanel";

export const RouteRuntimePanels = ({ path }: { path: string }) => {
  if (path === "/dashboard") return <DashboardRuntimePanel />;
  if (path === "/ai/resources") return <ResourcesRuntimePanel />;
  if (path === "/governance/gate-policies") return <GatePoliciesRuntimePanel />;
  if (path === "/initiatives/board") return <InitiativesRuntimePanel />;
  if (path === "/system/health") return <HealthRuntimePanel />;
  return null;
};
