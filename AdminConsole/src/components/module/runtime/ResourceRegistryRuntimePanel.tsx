"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  leanAiApi,
  type LinkServiceResourcePayload,
  type RecordResourceAccessPayload,
  type RegisterResourcePayload,
  type RegisterServicePayload,
} from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type ResourcePath = "/ai/resources" | "/ai/services" | "/ai/resource-mapping";

const defaultResource: RegisterResourcePayload = {
  name: "OpenAI",
  type: "LLM",
  base_url: "https://api.openai.com",
  auth_type: "API_KEY",
  description: "Provider used by LeanAI",
};

const defaultService: RegisterServicePayload = {
  name: "agent-router",
  description: "Service responsible for orchestrating skill execution",
  owner_team: "Platform",
};

const defaultMapping: LinkServiceResourcePayload = {
  service_id: "",
  resource_id: "",
  purpose: "Decision intelligence runtime execution",
};

const defaultAccessPayload: RecordResourceAccessPayload = {
  service_id: "",
  resource_id: "",
  operation: "skill.execute",
  result: "SUCCESS",
  request_id: "",
  actor_id: "",
  http_status_code: 200,
  error_message: "",
  prism: {
    purpose: "Product proposal analysis",
    data_classification: "INTERNAL",
    legal_basis: "LEGITIMATE_INTEREST",
    risk_level: "MEDIUM",
    decision: "ALLOW",
    policy_version: "1.0.0",
    justification: "Approved under governance scope",
  },
  metadata: { source: "admin-console" },
};

export const ResourceRegistryRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as ResourcePath;
  const queryClient = useQueryClient();

  const [resourceForm, setResourceForm] = useState<RegisterResourcePayload>(defaultResource);
  const [serviceForm, setServiceForm] = useState<RegisterServicePayload>(defaultService);
  const [mappingForm, setMappingForm] = useState<LinkServiceResourcePayload>(defaultMapping);
  const [accessForm, setAccessForm] = useState<RecordResourceAccessPayload>(defaultAccessPayload);
  const [connectionProbeUrl, setConnectionProbeUrl] = useState(defaultResource.base_url);
  const [connectionResult, setConnectionResult] = useState<string>("");

  const resourcesQuery = useQuery({ queryKey: ["resources"], queryFn: leanAiApi.listResources });
  const servicesQuery = useQuery({ queryKey: ["services"], queryFn: leanAiApi.listServices });

  const selectedServiceId = mappingForm.service_id || servicesQuery.data?.[0]?.id || "";
  const selectedResourceId = mappingForm.resource_id || resourcesQuery.data?.[0]?.id || "";

  const serviceResourcesQuery = useQuery({
    queryKey: ["service-resources", selectedServiceId],
    queryFn: () => leanAiApi.listServiceResources(selectedServiceId),
    enabled: selectedPath === "/ai/resource-mapping" && Boolean(selectedServiceId),
  });

  const accessLogsQuery = useQuery({
    queryKey: ["resource-access-logs", selectedServiceId, selectedResourceId],
    queryFn: () =>
      leanAiApi.listResourceAccessLogs({
        service_id: selectedServiceId || undefined,
        resource_id: selectedResourceId || undefined,
      }),
    enabled: selectedPath === "/ai/resource-mapping",
  });

  const createResource = useMutation({
    mutationFn: leanAiApi.createResource,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["resources"] }),
  });

  const createService = useMutation({
    mutationFn: leanAiApi.createService,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services"] }),
  });

  const createMapping = useMutation({
    mutationFn: leanAiApi.linkServiceResource,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service-resources"] });
      queryClient.invalidateQueries({ queryKey: ["resource-access-logs"] });
    },
  });

  const recordAccess = useMutation({
    mutationFn: leanAiApi.recordResourceAccess,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["resource-access-logs"] }),
  });

  const commonError = useMemo(
    () =>
      (resourcesQuery.error as Error | undefined)?.message
      ?? (servicesQuery.error as Error | undefined)?.message,
    [resourcesQuery.error, servicesQuery.error],
  );

  const runConnectionTest = async () => {
    try {
      const url = new URL(connectionProbeUrl.trim());
      setConnectionResult(`URL válida: ${url.origin}`);
    } catch {
      setConnectionResult("URL inválida");
      return;
    }

    try {
      await fetch(connectionProbeUrl, { method: "GET", mode: "no-cors", cache: "no-store" });
      setConnectionResult((prev) => `${prev} | Probe executado (no-cors)`);
    } catch {
      setConnectionResult((prev) => `${prev} | Probe falhou (bloqueio de rede/cors)`);
    }
  };

  if (selectedPath === "/ai/resources") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Resource Table (real)">
          {resourcesQuery.isLoading && <RuntimeLoading message="Carregando recursos..." />}
          {resourcesQuery.isError && <RuntimeError message={(resourcesQuery.error as Error).message} />}
          {resourcesQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Base URL</th>
                    <th>Auth</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {resourcesQuery.data.map((resource) => (
                    <tr key={resource.id}>
                      <td>{resource.name}</td>
                      <td>{resource.type}</td>
                      <td>{resource.baseUrl}</td>
                      <td>{resource.authType}</td>
                      <td>{resource.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>

        <RuntimeCard title="Resource Editor (real)">
          {createResource.isError && <RuntimeError message={(createResource.error as Error).message} />}
          <div className="grid gap-3 lg:grid-cols-2">
            <input className="form-input" value={resourceForm.name} onChange={(e) => setResourceForm({ ...resourceForm, name: e.target.value })} placeholder="Resource name" />
            <select className="form-input" value={resourceForm.type} onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value as RegisterResourcePayload["type"] })}>
              <option value="LLM">LLM</option>
              <option value="PUBLIC_API">PUBLIC_API</option>
              <option value="PRIVATE_API">PRIVATE_API</option>
              <option value="WEBHOOK">WEBHOOK</option>
              <option value="VECTOR_DB">VECTOR_DB</option>
              <option value="OTHER">OTHER</option>
            </select>
            <input className="form-input" value={resourceForm.base_url} onChange={(e) => setResourceForm({ ...resourceForm, base_url: e.target.value })} placeholder="Base URL" />
            <select className="form-input" value={resourceForm.auth_type} onChange={(e) => setResourceForm({ ...resourceForm, auth_type: e.target.value as RegisterResourcePayload["auth_type"] })}>
              <option value="NONE">NONE</option>
              <option value="API_KEY">API_KEY</option>
              <option value="BEARER_TOKEN">BEARER_TOKEN</option>
              <option value="BASIC">BASIC</option>
              <option value="OAUTH2">OAUTH2</option>
              <option value="MTLS">MTLS</option>
              <option value="CUSTOM">CUSTOM</option>
            </select>
            <input
              className="form-input lg:col-span-2"
              value={resourceForm.description ?? ""}
              onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })}
              placeholder="Description"
            />
            <button className="btn btn-primary" onClick={() => createResource.mutate(resourceForm)} disabled={createResource.isPending}>
              {createResource.isPending ? "Saving..." : "Create Resource"}
            </button>
          </div>
        </RuntimeCard>

        <RuntimeCard title="Connection Test">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
            <input className="form-input" placeholder="https://..." value={connectionProbeUrl} onChange={(e) => setConnectionProbeUrl(e.target.value)} />
            <button className="btn btn-primary" onClick={runConnectionTest}>Run Test</button>
          </div>
          {connectionResult && <p className="text-sm text-textMuted mt-3">{connectionResult}</p>}
        </RuntimeCard>
      </div>
    );
  }

  if (selectedPath === "/ai/services") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Service Table (real)">
          {servicesQuery.isLoading && <RuntimeLoading message="Carregando serviços..." />}
          {servicesQuery.isError && <RuntimeError message={(servicesQuery.error as Error).message} />}
          {servicesQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Owner Team</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {servicesQuery.data.map((service) => (
                    <tr key={service.id}>
                      <td>{service.name}</td>
                      <td>{service.ownerTeam ?? "-"}</td>
                      <td>{service.description ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>

        <RuntimeCard title="Service Editor (real)">
          {createService.isError && <RuntimeError message={(createService.error as Error).message} />}
          <div className="grid gap-3 lg:grid-cols-2">
            <input className="form-input" value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} placeholder="Service name" />
            <input
              className="form-input"
              value={serviceForm.owner_team ?? ""}
              onChange={(e) => setServiceForm({ ...serviceForm, owner_team: e.target.value })}
              placeholder="Owner team"
            />
            <input
              className="form-input lg:col-span-2"
              value={serviceForm.description ?? ""}
              onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
              placeholder="Description"
            />
            <button className="btn btn-primary" onClick={() => createService.mutate(serviceForm)} disabled={createService.isPending}>
              {createService.isPending ? "Saving..." : "Create Service"}
            </button>
          </div>
        </RuntimeCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {commonError && <RuntimeError message={commonError} />}

      <RuntimeCard title="Service Mapping Matrix (real)">
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr_auto]">
          <select className="form-input" value={selectedServiceId} onChange={(e) => setMappingForm({ ...mappingForm, service_id: e.target.value })}>
            <option value="">Select service</option>
            {(servicesQuery.data ?? []).map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </select>

          <select className="form-input" value={selectedResourceId} onChange={(e) => setMappingForm({ ...mappingForm, resource_id: e.target.value })}>
            <option value="">Select resource</option>
            {(resourcesQuery.data ?? []).map((resource) => (
              <option key={resource.id} value={resource.id}>
                {resource.name}
              </option>
            ))}
          </select>

          <input className="form-input" value={mappingForm.purpose} onChange={(e) => setMappingForm({ ...mappingForm, purpose: e.target.value })} placeholder="Purpose" />

          <button
            className="btn btn-primary"
            disabled={createMapping.isPending || !selectedServiceId || !selectedResourceId}
            onClick={() => {
              createMapping.mutate({ service_id: selectedServiceId, resource_id: selectedResourceId, purpose: mappingForm.purpose });
            }}
          >
            {createMapping.isPending ? "Saving..." : "Link"}
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Service ID</th>
                <th>Resource ID</th>
                <th>Purpose</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {serviceResourcesQuery.isLoading ? (
                <tr>
                  <td colSpan={4}>Carregando mappings...</td>
                </tr>
              ) : serviceResourcesQuery.data && serviceResourcesQuery.data.length > 0 ? (
                serviceResourcesQuery.data.map((mapping) => (
                  <tr key={mapping.id}>
                    <td className="font-mono text-xs">{mapping.serviceId}</td>
                    <td className="font-mono text-xs">{mapping.resourceId}</td>
                    <td>{mapping.purpose}</td>
                    <td>{new Date(mapping.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>Nenhum mapping encontrado para o serviço selecionado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="PRiSM Access Simulation (real)">
        {(createMapping.isError || recordAccess.isError || serviceResourcesQuery.isError || accessLogsQuery.isError) && (
          <RuntimeError
            message={
              (createMapping.error as Error | undefined)?.message
              ?? (recordAccess.error as Error | undefined)?.message
              ?? (serviceResourcesQuery.error as Error | undefined)?.message
              ?? (accessLogsQuery.error as Error | undefined)?.message
              ?? "Falha de integração"
            }
          />
        )}

        <div className="grid gap-3 lg:grid-cols-3">
          <input
            className="form-input"
            placeholder="Operation"
            value={accessForm.operation}
            onChange={(e) => setAccessForm({ ...accessForm, operation: e.target.value })}
          />
          <select
            className="form-input"
            value={accessForm.result}
            onChange={(e) => setAccessForm({ ...accessForm, result: e.target.value as RecordResourceAccessPayload["result"] })}
          >
            <option value="SUCCESS">SUCCESS</option>
            <option value="ERROR">ERROR</option>
            <option value="DENIED">DENIED</option>
          </select>
          <select
            className="form-input"
            value={accessForm.prism.risk_level}
            onChange={(e) => setAccessForm({ ...accessForm, prism: { ...accessForm.prism, risk_level: e.target.value as RecordResourceAccessPayload["prism"]["risk_level"] } })}
          >
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <select
            className="form-input"
            value={accessForm.prism.decision}
            onChange={(e) => setAccessForm({ ...accessForm, prism: { ...accessForm.prism, decision: e.target.value as RecordResourceAccessPayload["prism"]["decision"] } })}
          >
            <option value="ALLOW">ALLOW</option>
            <option value="DENY">DENY</option>
            <option value="CHALLENGE">CHALLENGE</option>
            <option value="REVIEW">REVIEW</option>
          </select>
          <input
            className="form-input"
            placeholder="PRiSM purpose"
            value={accessForm.prism.purpose}
            onChange={(e) => setAccessForm({ ...accessForm, prism: { ...accessForm.prism, purpose: e.target.value } })}
          />
          <input
            className="form-input"
            placeholder="Data classification"
            value={accessForm.prism.data_classification}
            onChange={(e) => setAccessForm({ ...accessForm, prism: { ...accessForm.prism, data_classification: e.target.value } })}
          />
        </div>

        <button
          className="btn btn-primary mt-4"
          disabled={recordAccess.isPending || !selectedServiceId || !selectedResourceId}
          onClick={() => {
            recordAccess.mutate({
              ...accessForm,
              service_id: selectedServiceId,
              resource_id: selectedResourceId,
              request_id: accessForm.request_id?.trim() || `req-${Date.now()}`,
              actor_id: accessForm.actor_id?.trim() || undefined,
              error_message: accessForm.error_message?.trim() || undefined,
            });
          }}
        >
          {recordAccess.isPending ? "Recording..." : "Record Access"}
        </button>
      </RuntimeCard>

      <RuntimeCard title="Access Logs">
        {accessLogsQuery.isLoading && <RuntimeLoading message="Carregando access logs..." />}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Result</th>
                <th>Operation</th>
                <th>PRiSM Risk</th>
                <th>PRiSM Decision</th>
              </tr>
            </thead>
            <tbody>
              {accessLogsQuery.data && accessLogsQuery.data.length > 0 ? (
                accessLogsQuery.data.map((entry) => {
                  const prism = entry.prism as Record<string, unknown>;
                  return (
                    <tr key={entry.id}>
                      <td>{new Date(entry.accessedAt).toLocaleString()}</td>
                      <td>{entry.result}</td>
                      <td>{entry.operation}</td>
                      <td>{String(prism.riskLevel ?? prism.risk_level ?? "-")}</td>
                      <td>{String(prism.decision ?? "-")}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5}>Sem logs para os filtros atuais.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </RuntimeCard>
    </div>
  );
};
