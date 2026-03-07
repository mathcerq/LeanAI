"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type CreateKnowledgeItemPayload } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type KnowledgePath = "/knowledge/items" | "/knowledge/documents" | "/knowledge/graph" | "/knowledge/embeddings";

export const KnowledgeRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as KnowledgePath;
  const queryClient = useQueryClient();

  const [knowledgeForm, setKnowledgeForm] = useState<CreateKnowledgeItemPayload>({ title: "", content: "", source: "admin-console" });
  const [docForm, setDocForm] = useState({ title: "", source: "" });

  const knowledgeQuery = useQuery({
    queryKey: ["knowledge-items"],
    queryFn: leanAiApi.listKnowledgeItems,
    enabled: selectedPath === "/knowledge/items" || selectedPath === "/knowledge/embeddings",
  });

  const docsQuery = useQuery({
    queryKey: ["knowledge-documents"],
    queryFn: leanAiApi.listKnowledgeDocuments,
    enabled: selectedPath === "/knowledge/documents" || selectedPath === "/knowledge/embeddings",
  });

  const createKnowledge = useMutation({
    mutationFn: leanAiApi.createKnowledgeItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["knowledge-items"] }),
  });

  const createDoc = useMutation({
    mutationFn: leanAiApi.createKnowledgeDocument,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["knowledge-documents"] }),
  });

  if (selectedPath === "/knowledge/items") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Knowledge Library">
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
                  {knowledgeQuery.data.length === 0 ? (
                    <tr><td colSpan={3}>Nenhum item cadastrado.</td></tr>
                  ) : (
                    knowledgeQuery.data.map((item) => (
                      <tr key={item.id}>
                        <td>{item.title}</td>
                        <td>{item.source ?? "-"}</td>
                        <td>{new Date(item.createdAt).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>

        <RuntimeCard title="Create Knowledge Item">
          {createKnowledge.isError && <RuntimeError message={(createKnowledge.error as Error).message} />}
          <div className="grid gap-3 lg:grid-cols-2">
            <input className="form-input" placeholder="Title" value={knowledgeForm.title} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, title: e.target.value })} />
            <input className="form-input" placeholder="Source" value={knowledgeForm.source ?? ""} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, source: e.target.value })} />
            <textarea className="form-input lg:col-span-2" placeholder="Content" rows={5} value={knowledgeForm.content} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, content: e.target.value })} />
            <button
              className="btn btn-primary"
              disabled={createKnowledge.isPending}
              onClick={() => {
                if (!knowledgeForm.title.trim() || !knowledgeForm.content.trim()) return;
                createKnowledge.mutate({ title: knowledgeForm.title.trim(), content: knowledgeForm.content.trim(), source: knowledgeForm.source?.trim() || undefined });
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
          {createDoc.isError && <RuntimeError message={(createDoc.error as Error).message} />}
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
            <input className="form-input" placeholder="Document title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
            <input className="form-input" placeholder="Source (optional)" value={docForm.source} onChange={(e) => setDocForm({ ...docForm, source: e.target.value })} />
            <button
              className="btn btn-primary"
              disabled={createDoc.isPending}
              onClick={() => {
                if (!docForm.title.trim()) return;
                createDoc.mutate({ title: docForm.title.trim(), source: docForm.source.trim() || undefined });
                setDocForm({ title: "", source: "" });
              }}
            >
              {createDoc.isPending ? "Saving..." : "Upload"}
            </button>
          </div>
        </RuntimeCard>

        <RuntimeCard title="Document Status">
          {docsQuery.isLoading && <RuntimeLoading message="Carregando documentos..." />}
          {docsQuery.isError && <RuntimeError message={(docsQuery.error as Error).message} />}
          {docsQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {docsQuery.data.length === 0 ? (
                    <tr><td colSpan={4}>Nenhum documento cadastrado.</td></tr>
                  ) : (
                    docsQuery.data.map((doc) => (
                      <tr key={doc.id}>
                        <td>{doc.title}</td>
                        <td>{doc.source || "-"}</td>
                        <td>{doc.status}</td>
                        <td>{new Date(doc.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>
      </div>
    );
  }

  if (selectedPath === "/knowledge/graph") {
    return (
      <RuntimeCard title="Knowledge Graph">
        <p className="text-sm text-textMuted">O grafo de conhecimento será populado automaticamente conforme Knowledge Items e Documents forem indexados. Visualização interativa disponível em release futura.</p>
        <div className="grid gap-3 md:grid-cols-2 mt-4">
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Knowledge Items</div>
            <div className="text-2xl font-bold">{knowledgeQuery.data?.length ?? "..."}</div>
          </div>
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Documents</div>
            <div className="text-2xl font-bold">{docsQuery.data?.length ?? "..."}</div>
          </div>
        </div>
      </RuntimeCard>
    );
  }

  // embeddings
  const knowledgeCount = knowledgeQuery.data?.length ?? 0;
  const docCount = docsQuery.data?.length ?? 0;
  const indexedDocs = docsQuery.data?.filter((d) => d.status === "INDEXED").length ?? 0;

  return (
    <RuntimeCard title="Embedding Status">
      {(knowledgeQuery.isLoading || docsQuery.isLoading) && <RuntimeLoading message="Carregando métricas de embedding..." />}
      {(knowledgeQuery.isError || docsQuery.isError) && <RuntimeError message="Falha ao carregar dados" />}
      <div className="grid gap-3 md:grid-cols-4">
        <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Knowledge Items</div><div className="text-2xl font-bold">{knowledgeCount}</div></div>
        <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Total Documents</div><div className="text-2xl font-bold">{docCount}</div></div>
        <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Indexed Documents</div><div className="text-2xl font-bold">{indexedDocs}</div></div>
        <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Pending Indexing</div><div className="text-2xl font-bold">{docCount - indexedDocs}</div></div>
      </div>
    </RuntimeCard>
  );
};
