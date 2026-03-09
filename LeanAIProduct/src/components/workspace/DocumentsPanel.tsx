"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { portalApi, type EpicAttachment } from "@/lib/api/portal-api";

const DOC_TYPES = [
  { value: "BUSINESS_CASE", label: "Business Case" },
  { value: "MARKET_RESEARCH", label: "Market Research" },
  { value: "COMPETITOR_ANALYSIS", label: "Competitor Analysis" },
  { value: "TECHNICAL_SPEC", label: "Technical Spec" },
  { value: "FINANCIAL_MODEL", label: "Financial Model" },
  { value: "PRESENTATION", label: "Presentation" },
  { value: "CONTRACT", label: "Contract" },
  { value: "REPORT", label: "Report" },
  { value: "OTHER", label: "Other" },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DocumentsPanel = ({ epicId }: { epicId: string }) => {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [docType, setDocType] = useState("OTHER");
  const [description, setDescription] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<{ name: string; markdown: string } | null>(null);

  const artifactsQuery = useQuery({
    queryKey: ["epic-artifacts", epicId],
    queryFn: () => portalApi.getEpicArtifacts(epicId),
    enabled: !!epicId,
  });

  const attachmentsQuery = useQuery({
    queryKey: ["epic-attachments", epicId],
    queryFn: () => portalApi.getEpicAttachments(epicId),
    enabled: !!epicId,
  });

  const uploadMutation = useMutation({
    mutationFn: () => portalApi.uploadEpicAttachments(epicId, files, { doc_type: docType, description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epic-attachments", epicId] });
      setFiles([]);
      setDescription("");
      setDocType("OTHER");
      setShowForm(false);
    },
  });

  const vectorizeMutation = useMutation({
    mutationFn: (attachmentId: string) => portalApi.vectorizeAttachment(epicId, attachmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epic-attachments", epicId] });
    },
  });

  const artifacts = (artifactsQuery.data ?? []).map((a) => ({
    id: a.id,
    name: a.type.replace(/_/g, " "),
    category: "AI Generated",
    detail: (a.content as Record<string, unknown>)?.markdown ? "Documento gerado" : new Date(a.createdAt).toLocaleDateString(),
    vectorized: false,
    canVectorize: false,
    fileSize: 0,
    chunkCount: 0,
    attachmentId: null as string | null,
    hasContent: !!(a.content as Record<string, unknown>)?.markdown,
    artifactId: a.id,
  }));

  // Parse attachments — handle both old format and new format
  const rawAttachments = attachmentsQuery.data;
  const rawList: EpicAttachment[] | { url: string; filename: string }[] =
    Array.isArray(rawAttachments)
      ? rawAttachments
      : (rawAttachments as { attachments?: EpicAttachment[] } | undefined)?.attachments ?? [];

  const attachments = rawList.map((a, i) => {
    // New format has original_name; old format has filename
    const isNew = "original_name" in a;
    const att = a as EpicAttachment;
    return {
      id: isNew ? att.id : `att-${i}`,
      name: isNew ? att.original_name : (a as { filename: string }).filename,
      category: isNew ? (DOC_TYPES.find((d) => d.value === att.doc_type)?.label ?? att.doc_type) : "Upload",
      detail: isNew ? att.description || new Date(att.created_at).toLocaleDateString() : (a as { url: string }).url,
      vectorized: isNew ? att.vectorized : false,
      canVectorize: isNew && !att.vectorized && /\.(pdf|txt|csv|md)$/i.test(att.original_name),
      fileSize: isNew ? att.file_size : 0,
      chunkCount: isNew ? att.chunk_count : 0,
      attachmentId: isNew ? att.id : null,
      hasContent: false,
      artifactId: null as string | null,
    };
  });

  const allDocs = [...artifacts, ...attachments];
  const isLoading = artifactsQuery.isLoading || attachmentsQuery.isLoading;

  return (
    <section className="section-card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Documentos</h3>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? "Cancelar" : "+ Upload"}
        </button>
      </div>

      {/* Upload form */}
      {showForm && (
        <div className="border border-[var(--lx-gold-border)] rounded-lg p-4 mb-4 bg-[var(--lx-gold-dim)] space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="text-xs text-textMuted block mb-1">Tipo de documento</label>
              <select
                className="form-input text-sm w-full"
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
              >
                {DOC_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Arquivo</label>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const selected = Array.from(e.target.files ?? []);
                  if (selected.length) setFiles(selected);
                }}
              />
              <button
                className="form-input text-sm w-full text-left text-textMuted hover:text-textMain cursor-pointer"
                onClick={() => fileRef.current?.click()}
              >
                {files.length > 0
                  ? files.map((f) => f.name).join(", ")
                  : "Clique para selecionar arquivos..."}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs text-textMuted block mb-1">Descrição</label>
            <textarea
              className="form-input text-sm w-full"
              rows={2}
              placeholder="Descreva o conteúdo do documento..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              className="btn btn-primary btn-sm"
              disabled={files.length === 0 || uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
            >
              {uploadMutation.isPending ? "Enviando..." : "Enviar"}
            </button>
            <span className="text-xs text-textMuted">
              {files.length} arquivo(s) selecionado(s)
              {files.length > 0 && ` — ${formatFileSize(files.reduce((s, f) => s + f.size, 0))}`}
            </span>
            {uploadMutation.isError && (
              <span className="text-xs text-red-400">{(uploadMutation.error as Error).message}</span>
            )}
          </div>
          <p className="text-[10px] text-textMuted">
            PDFs, TXT, CSV e MD serão automaticamente vetorizados para busca por IA.
          </p>
        </div>
      )}

      {/* Documents table */}
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="preview-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Tipo</th>
              <th>Tamanho</th>
              <th>Vetorizado</th>
              <th>Detalhe</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={5} className="text-center text-textMuted">Carregando...</td></tr>
            )}
            {!isLoading && allDocs.length === 0 && (
              <tr><td colSpan={5} className="text-center text-textMuted">Nenhum documento encontrado.</td></tr>
            )}
            {allDocs.map((doc) => (
              <tr key={doc.id}>
                <td className="max-w-[200px] truncate" title={doc.name}>{doc.name}</td>
                <td>
                  <span className={`badge ${doc.category === "AI Generated" ? "badge-blue" : "badge-green"}`}>
                    {doc.category}
                  </span>
                </td>
                <td className="text-xs text-textMuted">{doc.fileSize > 0 ? formatFileSize(doc.fileSize) : "—"}</td>
                <td>
                  {doc.vectorized ? (
                    <span className="flex items-center gap-1 text-xs text-green-500">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5" /></svg>
                      {doc.chunkCount ?? 0} chunks
                    </span>
                  ) : doc.canVectorize ? (
                    <button
                      className="text-xs text-[var(--lx-gold)] hover:underline disabled:opacity-40"
                      disabled={vectorizeMutation.isPending}
                      onClick={() => doc.attachmentId && vectorizeMutation.mutate(doc.attachmentId)}
                    >
                      {vectorizeMutation.isPending ? "..." : "Vetorizar"}
                    </button>
                  ) : (
                    <span className="text-xs text-textMuted">—</span>
                  )}
                </td>
                <td className="text-xs text-textMuted max-w-[200px] truncate" title={doc.detail}>
                  {doc.hasContent && doc.artifactId ? (
                    <button
                      className="text-[var(--lx-gold)] hover:underline"
                      onClick={async () => {
                        try {
                          const data = await portalApi.getArtifactContent(epicId, doc.artifactId!);
                          setViewingDoc({ name: doc.name, markdown: data.markdown ?? JSON.stringify(data.content, null, 2) });
                        } catch {
                          setViewingDoc({ name: doc.name, markdown: "Erro ao carregar conteúdo." });
                        }
                      }}
                    >
                      Ver documento
                    </button>
                  ) : (
                    doc.detail
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Document viewer modal */}
      {viewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setViewingDoc(null)}>
          <div className="bg-surfaceMain border border-border rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="font-semibold">{viewingDoc.name}</h3>
              <button className="text-textMuted hover:text-textMain text-lg" onClick={() => setViewingDoc(null)}>✕</button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <pre className="whitespace-pre-wrap text-sm text-textMain font-sans leading-relaxed">{viewingDoc.markdown}</pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
