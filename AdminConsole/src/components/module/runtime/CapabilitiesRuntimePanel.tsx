"use client";

import { useMemo, useState } from "react";
import { RuntimeCard } from "@/components/module/runtime/RuntimeHelpers";

interface Capability {
  id: string;
  name: string;
  domain: "PORTFOLIO" | "GOVERNANCE" | "MARKET" | "FINANCE" | "AI";
  description: string;
  status: "ACTIVE" | "DEPRECATED";
  inputSchema: string;
  outputSchema: string;
}

interface CapabilitySkillMapping {
  id: string;
  capabilityId: string;
  skillName: string;
  executionOrder: number;
  isRequired: boolean;
}

const initialCapabilities: Capability[] = [
  {
    id: "cap-01",
    name: "Product Evaluation",
    domain: "PORTFOLIO",
    description: "Avalia maturidade e risco de uma proposta",
    status: "ACTIVE",
    inputSchema: '{"epic_id":"uuid","context":"string"}',
    outputSchema: '{"score":"number","recommendation":"string"}',
  },
  {
    id: "cap-02",
    name: "Governance Check",
    domain: "GOVERNANCE",
    description: "Valida políticas e compliance antes da decisão",
    status: "ACTIVE",
    inputSchema: '{"epic_id":"uuid"}',
    outputSchema: '{"approved":"boolean","violations":"array"}',
  },
];

const initialMappings: CapabilitySkillMapping[] = [
  { id: "csm-01", capabilityId: "cap-01", skillName: "Vector Search", executionOrder: 1, isRequired: true },
  { id: "csm-02", capabilityId: "cap-01", skillName: "LLM Analysis", executionOrder: 2, isRequired: true },
  { id: "csm-03", capabilityId: "cap-01", skillName: "Decision Score", executionOrder: 3, isRequired: true },
  { id: "csm-04", capabilityId: "cap-02", skillName: "Policy Checker", executionOrder: 1, isRequired: true },
];

export const CapabilitiesRuntimePanel = () => {
  const [capabilities, setCapabilities] = useState<Capability[]>(initialCapabilities);
  const [mappings, setMappings] = useState<CapabilitySkillMapping[]>(initialMappings);
  const [selectedCapabilityId, setSelectedCapabilityId] = useState<string>(initialCapabilities[0]?.id ?? "");

  const [capabilityForm, setCapabilityForm] = useState({
    name: "",
    domain: "AI" as Capability["domain"],
    description: "",
    status: "ACTIVE" as Capability["status"],
    inputSchema: '{"input":"string"}',
    outputSchema: '{"output":"string"}',
  });

  const [pipelineForm, setPipelineForm] = useState({
    skillName: "",
    executionOrder: 1,
    isRequired: true,
  });

  const selectedCapability = useMemo(
    () => capabilities.find((capability) => capability.id === selectedCapabilityId) ?? null,
    [capabilities, selectedCapabilityId],
  );

  const selectedPipeline = useMemo(
    () => mappings
      .filter((mapping) => mapping.capabilityId === selectedCapabilityId)
      .sort((a, b) => a.executionOrder - b.executionOrder),
    [mappings, selectedCapabilityId],
  );

  return (
    <div className="space-y-6">
      <RuntimeCard title="Capabilities Table">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Domain</th>
                <th>Status</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {capabilities.map((capability) => (
                <tr key={capability.id}>
                  <td>{capability.name}</td>
                  <td>{capability.domain}</td>
                  <td>{capability.status}</td>
                  <td>{capability.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Capability Editor">
        <div className="grid gap-3 lg:grid-cols-2">
          <input
            className="form-input"
            placeholder="Capability name"
            value={capabilityForm.name}
            onChange={(e) => setCapabilityForm({ ...capabilityForm, name: e.target.value })}
          />
          <select
            className="form-input"
            value={capabilityForm.domain}
            onChange={(e) => setCapabilityForm({ ...capabilityForm, domain: e.target.value as Capability["domain"] })}
          >
            <option value="PORTFOLIO">PORTFOLIO</option>
            <option value="GOVERNANCE">GOVERNANCE</option>
            <option value="MARKET">MARKET</option>
            <option value="FINANCE">FINANCE</option>
            <option value="AI">AI</option>
          </select>
          <input
            className="form-input lg:col-span-2"
            placeholder="Description"
            value={capabilityForm.description}
            onChange={(e) => setCapabilityForm({ ...capabilityForm, description: e.target.value })}
          />
          <input
            className="form-input font-mono text-xs"
            placeholder="Input schema JSON"
            value={capabilityForm.inputSchema}
            onChange={(e) => setCapabilityForm({ ...capabilityForm, inputSchema: e.target.value })}
          />
          <input
            className="form-input font-mono text-xs"
            placeholder="Output schema JSON"
            value={capabilityForm.outputSchema}
            onChange={(e) => setCapabilityForm({ ...capabilityForm, outputSchema: e.target.value })}
          />
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!capabilityForm.name.trim()) return;
              const id = `cap-${String(capabilities.length + 1).padStart(2, "0")}`;
              const capability: Capability = {
                id,
                name: capabilityForm.name.trim(),
                domain: capabilityForm.domain,
                description: capabilityForm.description.trim() || "No description",
                status: capabilityForm.status,
                inputSchema: capabilityForm.inputSchema,
                outputSchema: capabilityForm.outputSchema,
              };
              setCapabilities((prev) => [capability, ...prev]);
              setSelectedCapabilityId(id);
              setCapabilityForm({
                name: "",
                domain: "AI",
                description: "",
                status: "ACTIVE",
                inputSchema: '{"input":"string"}',
                outputSchema: '{"output":"string"}',
              });
            }}
          >
            Save Capability
          </button>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Capability Skill Pipeline">
        <div className="grid gap-3 lg:grid-cols-[2fr_2fr_1fr_auto]">
          <select className="form-input" value={selectedCapabilityId} onChange={(e) => setSelectedCapabilityId(e.target.value)}>
            {capabilities.map((capability) => (
              <option key={capability.id} value={capability.id}>
                {capability.name}
              </option>
            ))}
          </select>
          <input
            className="form-input"
            placeholder="Skill name"
            value={pipelineForm.skillName}
            onChange={(e) => setPipelineForm({ ...pipelineForm, skillName: e.target.value })}
          />
          <input
            className="form-input"
            type="number"
            min={1}
            value={pipelineForm.executionOrder}
            onChange={(e) => setPipelineForm({ ...pipelineForm, executionOrder: Number(e.target.value) || 1 })}
          />
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!selectedCapabilityId || !pipelineForm.skillName.trim()) return;
              setMappings((prev) => [
                ...prev,
                {
                  id: `csm-${String(prev.length + 1).padStart(2, "0")}`,
                  capabilityId: selectedCapabilityId,
                  skillName: pipelineForm.skillName.trim(),
                  executionOrder: pipelineForm.executionOrder,
                  isRequired: pipelineForm.isRequired,
                },
              ]);
              setPipelineForm({ skillName: "", executionOrder: 1, isRequired: true });
            }}
          >
            Add Step
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Skill</th>
                <th>Required</th>
              </tr>
            </thead>
            <tbody>
              {selectedPipeline.length === 0 ? (
                <tr>
                  <td colSpan={3}>No steps for selected capability.</td>
                </tr>
              ) : (
                selectedPipeline.map((mapping) => (
                  <tr key={mapping.id}>
                    <td>{mapping.executionOrder}</td>
                    <td>{mapping.skillName}</td>
                    <td>{mapping.isRequired ? "YES" : "NO"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {selectedCapability && (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="preview-card !w-full !p-4">
              <div className="text-xs text-textMuted mb-1">Input Schema</div>
              <pre className="text-xs whitespace-pre-wrap font-mono">{selectedCapability.inputSchema}</pre>
            </div>
            <div className="preview-card !w-full !p-4">
              <div className="text-xs text-textMuted mb-1">Output Schema</div>
              <pre className="text-xs whitespace-pre-wrap font-mono">{selectedCapability.outputSchema}</pre>
            </div>
          </div>
        )}
      </RuntimeCard>
    </div>
  );
};
