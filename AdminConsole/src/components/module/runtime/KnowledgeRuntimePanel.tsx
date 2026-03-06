"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type CreateKnowledgeItemPayload } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type KnowledgePath = "/knowledge/items" | "/knowledge/documents" | "/knowledge/graph" | "/knowledge/embeddings";

interface DocumentRow {
  id: string;
  name: string;
  type: string;
  status: "UPLOADED" | "PROCESSING" | "INDEXED";
}

interface GraphNode {
  id: string;
  label: string;
  type: string;
}

interface GraphEdge {
  id: string;
  from: string;
  to: string;
  relation: string;
}

const seedDocuments: DocumentRow[] = [
  { id: "doc-01", name: "market-analysis-q1.pdf", type: "PDF", status: "INDEXED" },
  { id: "doc-02", name: "regulatory-notes.md", type: "MARKDOWN", status: "PROCESSING" },
];

const seedNodes: GraphNode[] = [
  { id: "node-01", label: "LGPD", type: "REGULATION" },
  { id: "node-02", label: "Onboarding Product", type: "PRODUCT" },
  { id: "node-03", label: "Compliance Risk", type: "RISK" },
];

const seedEdges: GraphEdge[] = [
  { id: "edge-01", from: "LGPD", to: "Onboarding Product", relation: "APPLIES_TO" },
  { id: "edge-02", from: "Compliance Risk", to: "Onboarding Product", relation: "IMPACTS" },
];

export const KnowledgeRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as KnowledgePath;

  const queryClient = useQueryClient();
  const [knowledgeForm, setKnowledgeForm] = useState<CreateKnowledgeItemPayload>({
    title: "",
    content: "",
    source: "admin-console",
  });

  const [documents, setDocuments] = useState<DocumentRow[]>(seedDocuments);
  const [documentName, setDocumentName] = useState("");

  const [nodes] = useState<GraphNode[]>(seedNodes);
  const [edges] = useState<GraphEdge[]>(seedEdges);

  const knowledgeQuery = useQuery({
    queryKey: ["knowledge-items"],
    queryFn: leanAiApi.listKnowledgeItems,
    enabled: selectedPath === "/knowledge/items" || selectedPath === "/knowledge/embeddings",
  });

  const createKnowledge = useMutation({
    mutationFn: leanAiApi.createKnowledgeItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["knowledge-items"] }),
  });

  const embeddingStats = useMemo(() => {
    const knowledgeCount = knowledgeQuery.data?.length ?? 0;
    const indexedDocs = documents.filter((doc) => doc.status === "INDEXED").length;
    return {
      vectors: knowledgeCount * 6,
      indexedDocs,
      queue: documents.filter((doc) => doc.status !== "INDEXED").length,
      graphNodes: nodes.length,
      graphEdges: edges.length,
    };
  }, [documents, edges.length, knowledgeQuery.data, nodes.length]);

  if (selectedPath === "/knowledge/items") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Knowledge Library (real)">
          {knowledgeQuery.isLoading && <RuntimeLoading message="Carregando knowledge items..." />}
          {knowledgeQuery.isError && <RuntimeError message={(knowledgeQuery.error as Error).message} />}

          {knowledgeQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Source</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {knowledgeQuery.data.map((item) => (
                    <tr key={item.id}>
                      <td>{item.title}</td>
                      <td>{item.source ?? "-"}</td>
                      <td>{new Date(item.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>

        <RuntimeCard title="Create Knowledge Item (real)">
          {createKnowledge.isError && <RuntimeError message={(createKnowledge.error as Error).message} />}
          <div className="grid gap-3 lg:grid-cols-2">
            <input
              className="form-input"
              placeholder="Title"
              value={knowledgeForm.title}
              onChange={(e) => setKnowledgeForm({ ...knowledgeForm, title: e.target.value })}
            />
            <input
              className="form-input"
              placeholder="Source"
              value={knowledgeForm.source ?? ""}
              onChange={(e) => setKnowledgeForm({ ...knowledgeForm, source: e.target.value })}
            />
            <textarea
              className="form-input lg:col-span-2"
              placeholder="Content"
              rows={5}
              value={knowledgeForm.content}
              onChange={(e) => setKnowledgeForm({ ...knowledgeForm, content: e.target.value })}
            />
            <button
              className="btn btn-primary"
              disabled={createKnowledge.isPending}
              onClick={() => {
                if (!knowledgeForm.title.trim() || !knowledgeForm.content.trim()) return;
                createKnowledge.mutate({
                  title: knowledgeForm.title.trim(),
                  content: knowledgeForm.content.trim(),
                  source: knowledgeForm.source?.trim() || undefined,
                });
                setKnowledgeForm({ title: "", content: "", source: "admin-console" });
              }}
            >
              {createKnowledge.isPending ? "Saving..." : "Create Knowledge Item"}
            </button>
          </div>
        </RuntimeCard>
      </div>
    );
  }

  if (selectedPath === "/knowledge/documents") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Upload Document">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
            <input className="form-input" placeholder="document-name.ext" value={documentName} onChange={(e) => setDocumentName(e.target.value)} />
            <button
              className="btn btn-primary"
              onClick={() => {
                const name = documentName.trim();
                if (!name) return;
                const ext = name.split(".").pop()?.toUpperCase() ?? "FILE";
                setDocuments((prev) => [
                  {
                    id: `doc-${String(prev.length + 1).padStart(2, "0")}`,
                    name,
                    type: ext,
                    status: "UPLOADED",
                  },
                  ...prev,
                ]);
                setDocumentName("");
              }}
            >
              Upload
            </button>
          </div>
        </RuntimeCard>

        <RuntimeCard title="Document Status">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    <td>{doc.name}</td>
                    <td>{doc.type}</td>
                    <td>{doc.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RuntimeCard>
      </div>
    );
  }

  if (selectedPath === "/knowledge/graph") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Graph Explorer">
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="preview-card !w-full !p-4">
              <h3 className="text-sm font-semibold mb-3">Graph Nodes</h3>
              <ul className="space-y-2 text-sm">
                {nodes.map((node) => (
                  <li key={node.id}>
                    <span className="font-semibold">{node.label}</span> <span className="text-textMuted">({node.type})</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="preview-card !w-full !p-4">
              <h3 className="text-sm font-semibold mb-3">Graph Edges</h3>
              <ul className="space-y-2 text-sm">
                {edges.map((edge) => (
                  <li key={edge.id}>
                    {edge.from} <span className="text-textMuted">[{edge.relation}]</span> {edge.to}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </RuntimeCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <RuntimeCard title="Embedding Status">
        {knowledgeQuery.isLoading && <RuntimeLoading message="Carregando base para métricas de embedding..." />}
        {knowledgeQuery.isError && <RuntimeError message={(knowledgeQuery.error as Error).message} />}
        <div className="grid gap-3 md:grid-cols-5">
          <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Vectors</div><div className="text-2xl font-bold">{embeddingStats.vectors}</div></div>
          <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Indexed Docs</div><div className="text-2xl font-bold">{embeddingStats.indexedDocs}</div></div>
          <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Queue</div><div className="text-2xl font-bold">{embeddingStats.queue}</div></div>
          <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Graph Nodes</div><div className="text-2xl font-bold">{embeddingStats.graphNodes}</div></div>
          <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Graph Edges</div><div className="text-2xl font-bold">{embeddingStats.graphEdges}</div></div>
        </div>
      </RuntimeCard>
    </div>
  );
};
