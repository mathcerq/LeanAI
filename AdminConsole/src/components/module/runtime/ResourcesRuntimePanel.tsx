"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type RegisterResourcePayload, type RegisterServicePayload } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

const defaultResource: RegisterResourcePayload = {
  name: "OpenAI",
  type: "LLM",
  base_url: "https://api.openai.com",
  auth_type: "API_KEY",
  description: "Provider used by LeanAI",
};

const defaultService: RegisterServicePayload = {
  name: "ai-governance-service",
  description: "Service responsible for AI governance workflows",
  owner_team: "Platform",
};

export const ResourcesRuntimePanel = () => {
  const queryClient = useQueryClient();
  const [resourceForm, setResourceForm] = useState<RegisterResourcePayload>(defaultResource);
  const [serviceForm, setServiceForm] = useState<RegisterServicePayload>(defaultService);

  const resourcesQuery = useQuery({ queryKey: ["resources"], queryFn: leanAiApi.listResources });
  const servicesQuery = useQuery({ queryKey: ["services"], queryFn: leanAiApi.listServices });

  const createResource = useMutation({
    mutationFn: leanAiApi.createResource,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["resources"] }),
  });

  const createService = useMutation({
    mutationFn: leanAiApi.createService,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services"] }),
  });

  const hasError = useMemo(() => resourcesQuery.isError || servicesQuery.isError, [resourcesQuery.isError, servicesQuery.isError]);

  return (
    <div className="space-y-6">
      <RuntimeCard title="Resource Registry (real)">
        {hasError && (
          <RuntimeError
            message={
              ((resourcesQuery.error as Error | undefined)?.message)
              ?? ((servicesQuery.error as Error | undefined)?.message)
              ?? "Falha ao consultar Resource Registry"
            }
          />
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Novo recurso</h3>
            <input className="form-input" value={resourceForm.name} onChange={(e) => setResourceForm({ ...resourceForm, name: e.target.value })} placeholder="Resource name" />
            <div className="grid grid-cols-2 gap-2">
              <select className="form-input" value={resourceForm.type} onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value as RegisterResourcePayload["type"] })}>
                <option value="LLM">LLM</option>
                <option value="PUBLIC_API">PUBLIC_API</option>
                <option value="PRIVATE_API">PRIVATE_API</option>
                <option value="WEBHOOK">WEBHOOK</option>
                <option value="VECTOR_DB">VECTOR_DB</option>
                <option value="OTHER">OTHER</option>
              </select>
              <select className="form-input" value={resourceForm.auth_type} onChange={(e) => setResourceForm({ ...resourceForm, auth_type: e.target.value as RegisterResourcePayload["auth_type"] })}>
                <option value="NONE">NONE</option>
                <option value="API_KEY">API_KEY</option>
                <option value="BEARER_TOKEN">BEARER_TOKEN</option>
                <option value="BASIC">BASIC</option>
                <option value="OAUTH2">OAUTH2</option>
                <option value="MTLS">MTLS</option>
                <option value="CUSTOM">CUSTOM</option>
              </select>
            </div>
            <input className="form-input" value={resourceForm.base_url} onChange={(e) => setResourceForm({ ...resourceForm, base_url: e.target.value })} placeholder="Base URL" />
            <button className="btn btn-primary" onClick={() => createResource.mutate(resourceForm)} disabled={createResource.isPending}>
              {createResource.isPending ? "Saving..." : "Create Resource"}
            </button>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Novo serviço</h3>
            <input className="form-input" value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} placeholder="Service name" />
            <input className="form-input" value={serviceForm.owner_team ?? ""} onChange={(e) => setServiceForm({ ...serviceForm, owner_team: e.target.value })} placeholder="Owner team" />
            <input className="form-input" value={serviceForm.description ?? ""} onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })} placeholder="Description" />
            <button className="btn btn-primary" onClick={() => createService.mutate(serviceForm)} disabled={createService.isPending}>
              {createService.isPending ? "Saving..." : "Create Service"}
            </button>
          </div>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Resources list">
        {resourcesQuery.isLoading && <RuntimeLoading message="Carregando recursos..." />}
        {resourcesQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Auth</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {resourcesQuery.data.map((resource) => (
                  <tr key={resource.id}>
                    <td>{resource.name}</td>
                    <td>{resource.type}</td>
                    <td>{resource.authType}</td>
                    <td>{resource.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Services list">
        {servicesQuery.isLoading && <RuntimeLoading message="Carregando serviços..." />}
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
    </div>
  );
};
