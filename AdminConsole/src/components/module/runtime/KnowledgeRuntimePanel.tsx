"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  leanAiApi,
  type CreateKnowledgeItemPayload,
  type KnowledgeItem,
  type KnowledgeDocumentRow,
  type KnowledgeIndex,
  type SearchResult,
  type IndexingStats,
} from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type KnowledgePath =
  | "/knowledge/items"
  | "/knowledge/documents"
  | "/knowledge/indices"
  | "/knowledge/search"
  | "/knowledge/embeddings"
  | "/knowledge/graph";

/* ------------------------------------------------------------------ */
/*  Shared Modal Shell                                                 */
/* ------------------------------------------------------------------ */

const Modal = ({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) => (
  <div className="hiw-overlay" onClick={onClose}>
    <div className={`hiw-modal ${wide ? "!max-w-[900px]" : ""}`} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h3 className="text-lg font-semibold">{title}</h3>
        <button className="text-textMuted hover:text-textDim text-xl leading-none" onClick={onClose}>&times;</button>
      </div>
      <div className="px-6 py-5 overflow-y-auto" style={{ maxHeight: "70vh" }}>
        {children}
      </div>
    </div>
  </div>
);

const ConfirmDeleteModal = ({ name, isPending, onConfirm, onCancel }: { name: string; isPending: boolean; onConfirm: () => void; onCancel: () => void }) => (
  <Modal title="Confirmar exclusão" onClose={onCancel}>
    <p className="text-sm mb-4">Tem certeza que deseja excluir <strong>&ldquo;{name}&rdquo;</strong>? Esta ação não pode ser desfeita.</p>
    <div className="flex gap-2 justify-end">
      <button className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
      <button className="btn btn-danger" disabled={isPending} onClick={onConfirm}>
        {isPending ? "Excluindo..." : "Excluir"}
      </button>
    </div>
  </Modal>
);

/* ------------------------------------------------------------------ */
/*  Knowledge Items Sub-Panel                                          */
/* ------------------------------------------------------------------ */

const KnowledgeItemsPanel = () => {
  const qc = useQueryClient();
  const [modalMode, setModalMode] = useState<"closed" | "create" | "edit">("closed");
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<{ title: string; content: string; source: string; tags: string[] }>({ title: "", content: "", source: "", tags: [] });
  const [tagInput, setTagInput] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeItem | null>(null);

  const query = useQuery({ queryKey: ["knowledge-items"], queryFn: leanAiApi.listKnowledgeItems });

  const createMut = useMutation({
    mutationFn: leanAiApi.createKnowledgeItem,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-items"] }); closeModal(); },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { title?: string; content?: string; source?: string; tags?: string[] } }) =>
      leanAiApi.updateKnowledgeItem(id, payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-items"] }); closeModal(); },
  });

  const deleteMut = useMutation({
    mutationFn: leanAiApi.deleteKnowledgeItem,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-items"] }); setDeleteTarget(null); },
  });

  const openCreate = () => {
    setForm({ title: "", content: "", source: "admin-console", tags: [] });
    setTagInput("");
    setEditId(null);
    setModalMode("create");
  };

  const openEdit = (item: KnowledgeItem) => {
    setForm({ title: item.title, content: item.content, source: item.source ?? "", tags: item.tags ?? [] });
    setTagInput("");
    setEditId(item.id);
    setModalMode("edit");
  };

  const closeModal = () => { setModalMode("closed"); setEditId(null); setTagInput(""); };

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !form.tags.includes(tag)) setForm({ ...form, tags: [...form.tags, tag] });
    setTagInput("");
  };

  const removeTag = (tag: string) => setForm({ ...form, tags: form.tags.filter((t) => t !== tag) });

  const handleSave = () => {
    if (!form.title.trim() || !form.content.trim()) return;
    const payload = {
      title: form.title.trim(),
      content: form.content.trim(),
      source: form.source.trim() || undefined,
      tags: form.tags.length > 0 ? form.tags : undefined,
    };
    if (modalMode === "edit" && editId) {
      updateMut.mutate({ id: editId, payload });
    } else {
      createMut.mutate(payload as CreateKnowledgeItemPayload);
    }
  };

  const isSaving = createMut.isPending || updateMut.isPending;

  return (
    <div className="space-y-6">
      <RuntimeCard title="Knowledge Library">
        <div className="flex justify-end mb-3">
          <button className="btn btn-primary" onClick={openCreate}>+ Novo Item</button>
        </div>

        {query.isLoading && <RuntimeLoading message="Loading knowledge items..." />}
        {query.isError && <RuntimeError message={(query.error as Error).message} />}
        {deleteMut.isError && <RuntimeError message={(deleteMut.error as Error).message} />}

        {query.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Conteúdo</th>
                  <th>Fonte</th>
                  <th>Tags</th>
                  <th>Criado</th>
                  <th className="w-32">Ações</th>
                </tr>
              </thead>
              <tbody>
                {query.data.length === 0 ? (
                  <tr><td colSpan={6} className="text-center text-textMuted">Nenhum item encontrado.</td></tr>
                ) : (
                  query.data.map((item) => (
                    <tr key={item.id}>
                      <td className="font-medium">{item.title}</td>
                      <td className="max-w-xs truncate" title={item.content}>{item.content}</td>
                      <td>{item.source ?? "-"}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {(item.tags ?? []).length > 0
                            ? item.tags!.map((tag) => <span key={tag} className="badge">{tag}</span>)
                            : <span className="text-textMuted">-</span>}
                        </div>
                      </td>
                      <td className="text-xs text-textMuted">{new Date(item.createdAt).toLocaleString()}</td>
                      <td>
                        <div className="flex gap-1">
                          <button className="btn btn-ghost btn-sm" onClick={() => openEdit(item)}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(item)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      {/* Create / Edit Modal */}
      {modalMode !== "closed" && (
        <Modal title={modalMode === "create" ? "Novo Knowledge Item" : "Editar Knowledge Item"} onClose={closeModal}>
          {(createMut.isError || updateMut.isError) && <RuntimeError message={((createMut.error ?? updateMut.error) as Error).message} />}
          <div className="grid gap-4">
            <div>
              <label className="text-xs text-textMuted block mb-1">Título</label>
              <input className="form-input w-full" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Fonte</label>
              <input className="form-input w-full" placeholder="Ex: ANATEL, Relatório Interno..." value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Conteúdo</label>
              <textarea className="form-input w-full" rows={8} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Tags</label>
              <div className="flex flex-wrap gap-1 mb-2">
                {form.tags.map((tag) => (
                  <span key={tag} className="badge cursor-pointer" onClick={() => removeTag(tag)} title="Clique para remover">
                    {tag} &times;
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="form-input flex-1"
                  placeholder="Adicione uma tag e pressione Enter..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
                />
                <button className="btn btn-ghost" type="button" onClick={addTag}>+</button>
              </div>
            </div>
          </div>
          <div className="flex gap-2 justify-end mt-5">
            <button className="btn btn-ghost" onClick={closeModal}>Cancelar</button>
            <button className="btn btn-primary" disabled={isSaving} onClick={handleSave}>
              {isSaving ? "Salvando..." : modalMode === "create" ? "Criar" : "Salvar"}
            </button>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <ConfirmDeleteModal
          name={deleteTarget.title}
          isPending={deleteMut.isPending}
          onConfirm={() => deleteMut.mutate(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Documents Sub-Panel                                                */
/* ------------------------------------------------------------------ */

const DocumentsPanel = () => {
  const qc = useQueryClient();
  const [modalMode, setModalMode] = useState<"closed" | "create" | "edit" | "upload" | "index">("closed");
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ title: "", source: "", status: "" });
  const [uploadText, setUploadText] = useState("");
  const [selectedIndexId, setSelectedIndexId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeDocumentRow | null>(null);
  const [activeDocTitle, setActiveDocTitle] = useState("");
  const [fileReading, setFileReading] = useState(false);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [fileType, setFileType] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const docsQuery = useQuery({ queryKey: ["knowledge-documents"], queryFn: leanAiApi.listKnowledgeDocuments });
  const indicesQuery = useQuery({ queryKey: ["knowledge-indices"], queryFn: leanAiApi.listKnowledgeIndices });

  const createMut = useMutation({
    mutationFn: leanAiApi.createKnowledgeDocument,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-documents"] }); qc.invalidateQueries({ queryKey: ["indexing-stats"] }); closeModal(); },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { title?: string; source?: string; status?: string } }) =>
      leanAiApi.updateKnowledgeDocument(id, payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-documents"] }); closeModal(); },
  });

  const deleteMut = useMutation({
    mutationFn: leanAiApi.deleteKnowledgeDocument,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-documents"] }); setDeleteTarget(null); },
  });

  const uploadMut = useMutation({
    mutationFn: ({ id, content, base64, fType, indexId }: { id: string; content?: string; base64?: string; fType?: string; indexId?: string }) =>
      leanAiApi.uploadDocumentContent(id, {
        content_text: content,
        content_base64: base64,
        file_type: fType,
        index_id: indexId,
      }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-documents"] }); qc.invalidateQueries({ queryKey: ["indexing-stats"] }); closeModal(); },
  });

  const indexMut = useMutation({
    mutationFn: ({ id, indexId }: { id: string; indexId: string }) =>
      leanAiApi.indexDocument(id, indexId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-documents"] }); qc.invalidateQueries({ queryKey: ["indexing-stats"] }); closeModal(); },
  });

  const closeModal = () => { setModalMode("closed"); setEditId(null); setUploadText(""); setSelectedIndexId(""); setActiveDocTitle(""); setFileBase64(null); setFileType(null); setFileName(null); };

  const openCreate = () => {
    setEditForm({ title: "", source: "", status: "" });
    setUploadText("");
    setSelectedIndexId("");
    setEditId(null);
    setModalMode("create");
  };

  const openEdit = (doc: KnowledgeDocumentRow) => {
    setEditForm({ title: doc.title, source: doc.source ?? "", status: doc.status });
    setEditId(doc.id);
    setActiveDocTitle(doc.title);
    setModalMode("edit");
  };

  const openUpload = (doc: KnowledgeDocumentRow) => {
    setEditId(doc.id);
    setActiveDocTitle(doc.title);
    setUploadText("");
    setSelectedIndexId("");
    setModalMode("upload");
  };

  const openIndex = (doc: KnowledgeDocumentRow) => {
    setEditId(doc.id);
    setActiveDocTitle(doc.title);
    setSelectedIndexId("");
    setModalMode("index");
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileReading(true);
    setFileName(file.name);

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    // Auto-fill title from filename if empty
    const autoTitle = () => {
      if (!editForm.title.trim()) {
        const name = file.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ");
        setEditForm((prev) => ({ ...prev, title: name }));
      }
    };

    if (isPdf) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const buffer = ev.target?.result as ArrayBuffer;
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const base64 = btoa(binary);
        setFileBase64(base64);
        setFileType("application/pdf");
        setUploadText(`[PDF: ${file.name} — ${(file.size / 1024).toFixed(1)} KB]`);
        setFileReading(false);
        autoTitle();
      };
      reader.onerror = () => setFileReading(false);
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        setUploadText(text);
        setFileBase64(null);
        setFileType(null);
        setFileReading(false);
        autoTitle();
      };
      reader.onerror = () => setFileReading(false);
      reader.readAsText(file);
    }
  };

  const statusBadge = (status: string) => {
    const colors: Record<string, string> = { INDEXED: "badge-success", PENDING: "badge-warning", UPLOADED: "badge-warning", ERROR: "badge-danger" };
    return <span className={`badge ${colors[status] ?? ""}`}>{status}</span>;
  };

  return (
    <div className="space-y-6">
      <RuntimeCard title="Documentos">
        <div className="mb-3">
          <p className="text-xs text-textMuted mb-3">
            Envie documentos (.pdf, .txt, .md, .csv) para o pipeline de indexação. O conteúdo será dividido em chunks e indexado para busca semântica pelo AI Advisor.
          </p>
          <div className="flex justify-end">
            <button className="btn btn-primary" onClick={openCreate}>+ Upload Documento</button>
          </div>
        </div>

        {docsQuery.isLoading && <RuntimeLoading message="Loading documents..." />}
        {docsQuery.isError && <RuntimeError message={(docsQuery.error as Error).message} />}
        {deleteMut.isError && <RuntimeError message={(deleteMut.error as Error).message} />}

        {docsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Fonte</th>
                  <th>Status</th>
                  <th>Chunks</th>
                  <th>Tamanho</th>
                  <th>Criado</th>
                  <th className="w-56">Ações</th>
                </tr>
              </thead>
              <tbody>
                {docsQuery.data.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-textMuted">Nenhum documento encontrado. Clique em &quot;+ Upload Documento&quot; para começar.</td></tr>
                ) : (
                  docsQuery.data.map((doc) => (
                    <tr key={doc.id}>
                      <td className="font-medium">{doc.title}</td>
                      <td>{doc.source || "-"}</td>
                      <td>{statusBadge(doc.status)}</td>
                      <td className="text-xs text-center">{doc.chunk_count > 0 ? <span className="text-green-400 font-medium">{doc.chunk_count}</span> : <span className="text-textMuted">0</span>}</td>
                      <td className="text-xs text-textMuted">{doc.file_size ? `${(doc.file_size / 1024).toFixed(1)} KB` : "-"}</td>
                      <td className="text-xs text-textMuted">{new Date(doc.created_at).toLocaleDateString()}</td>
                      <td>
                        <div className="flex gap-1 flex-wrap">
                          <button className="btn btn-ghost btn-sm" onClick={() => openEdit(doc)}>Edit</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => openUpload(doc)} title="Atualizar conteúdo de texto">Content</button>
                          {doc.status !== "INDEXED" && (
                            <button className="btn btn-ghost btn-sm" onClick={() => openIndex(doc)} title="Indexar para busca semântica">Index</button>
                          )}
                          <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(doc)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      {/* Create Document Modal — Full flow: title + source + content + index */}
      {modalMode === "create" && (
        <Modal title="Upload Documento" onClose={closeModal} wide>
          {createMut.isError && <RuntimeError message={(createMut.error as Error).message} />}
          <div className="grid gap-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <label className="text-xs text-textMuted block mb-1">Título do documento</label>
                <input className="form-input w-full" placeholder="Ex: Regulamento ANATEL 5G" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-textMuted block mb-1">Fonte (opcional)</label>
                <input className="form-input w-full" placeholder="Ex: ANATEL, Relatório Interno..." value={editForm.source} onChange={(e) => setEditForm({ ...editForm, source: e.target.value })} />
              </div>
            </div>

            <div>
              <label className="text-xs text-textMuted block mb-1">Conteúdo do documento</label>
              <div className="flex items-center gap-3 mb-2">
                <label className="btn btn-ghost btn-sm cursor-pointer">
                  Escolher arquivo (.pdf, .txt, .md, .csv)
                  <input type="file" accept=".pdf,.txt,.md,.csv,.text,.log,.json" className="hidden" onChange={handleFileSelect} />
                </label>
                <span className="text-xs text-textMuted">ou cole o texto abaixo</span>
                {fileReading && <span className="text-xs text-textMuted">Lendo arquivo...</span>}
              </div>
              <textarea
                className="form-input w-full"
                rows={10}
                placeholder="Cole aqui o conteúdo do documento ou use o botão acima para selecionar um arquivo..."
                value={uploadText}
                onChange={(e) => { if (!fileBase64) setUploadText(e.target.value); }}
                readOnly={!!fileBase64}
              />
              {fileBase64 && fileName && <p className="text-xs text-green-500 mt-1">PDF carregado: {fileName}. O texto será extraído automaticamente no servidor.</p>}
              {!fileBase64 && uploadText && <p className="text-xs text-textMuted mt-1">{uploadText.length.toLocaleString()} caracteres</p>}
            </div>

            <div>
              <label className="text-xs text-textMuted block mb-1">Indexar automaticamente (opcional)</label>
              <select className="form-input w-full" value={selectedIndexId} onChange={(e) => setSelectedIndexId(e.target.value)}>
                <option value="">Não indexar agora</option>
                {indicesQuery.data?.map((idx) => (
                  <option key={idx.id} value={idx.id}>{idx.name} (chunk: {idx.chunk_size}, {idx.chunk_count} chunks existentes)</option>
                ))}
              </select>
              <p className="text-xs text-textMuted mt-1">
                {selectedIndexId ? "O documento será criado, conteúdo enviado e indexado automaticamente." : "Você pode indexar depois usando o botão \"Index\" na tabela."}
              </p>
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-5">
            <button className="btn btn-ghost" onClick={closeModal}>Cancelar</button>
            <button
              className="btn btn-primary"
              disabled={createMut.isPending || !editForm.title.trim()}
              onClick={() => {
                const payload: Parameters<typeof leanAiApi.createKnowledgeDocument>[0] = {
                  title: editForm.title.trim(),
                  source: editForm.source.trim() || undefined,
                  index_id: selectedIndexId || undefined,
                };
                if (fileBase64 && fileType) {
                  payload.content_base64 = fileBase64;
                  payload.file_type = fileType;
                  payload.file_size = fileBase64.length;
                } else if (uploadText.trim()) {
                  payload.content_text = uploadText.trim();
                  payload.file_size = uploadText.trim().length;
                }
                createMut.mutate(payload);
              }}
            >
              {createMut.isPending ? "Criando..." : selectedIndexId && (uploadText.trim() || fileBase64) ? "Criar e Indexar" : "Criar Documento"}
            </button>
          </div>
        </Modal>
      )}

      {/* Edit Document Modal */}
      {modalMode === "edit" && editId && (
        <Modal title={`Editar: ${activeDocTitle}`} onClose={closeModal}>
          {updateMut.isError && <RuntimeError message={(updateMut.error as Error).message} />}
          <div className="grid gap-4">
            <div>
              <label className="text-xs text-textMuted block mb-1">Título</label>
              <input className="form-input w-full" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Fonte</label>
              <input className="form-input w-full" value={editForm.source} onChange={(e) => setEditForm({ ...editForm, source: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Status</label>
              <select className="form-input w-full" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                <option value="PENDING">PENDING</option>
                <option value="UPLOADED">UPLOADED</option>
                <option value="INDEXED">INDEXED</option>
                <option value="ERROR">ERROR</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end mt-5">
            <button className="btn btn-ghost" onClick={closeModal}>Cancelar</button>
            <button
              className="btn btn-primary"
              disabled={updateMut.isPending}
              onClick={() => {
                if (!editForm.title.trim()) return;
                updateMut.mutate({ id: editId, payload: { title: editForm.title.trim(), source: editForm.source.trim() || undefined, status: editForm.status || undefined } });
              }}
            >
              {updateMut.isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </Modal>
      )}

      {/* Upload/Update Content Modal */}
      {modalMode === "upload" && editId && (
        <Modal title={`Atualizar conteúdo: ${activeDocTitle}`} onClose={closeModal} wide>
          {uploadMut.isError && <RuntimeError message={(uploadMut.error as Error).message} />}
          <div className="grid gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <label className="btn btn-ghost btn-sm cursor-pointer">
                  Escolher arquivo (.pdf, .txt, .md, .csv)
                  <input type="file" accept=".pdf,.txt,.md,.csv,.text,.log,.json" className="hidden" onChange={handleFileSelect} />
                </label>
                <span className="text-xs text-textMuted">ou cole o texto abaixo</span>
                {fileReading && <span className="text-xs text-textMuted">Lendo arquivo...</span>}
              </div>
              <textarea className="form-input w-full" rows={12} placeholder="Cole aqui o conteúdo completo do documento..." value={uploadText} onChange={(e) => { if (!fileBase64) setUploadText(e.target.value); }} readOnly={!!fileBase64} />
              {fileBase64 && fileName && <p className="text-xs text-green-500 mt-1">PDF carregado: {fileName}. O texto será extraído automaticamente no servidor.</p>}
              {!fileBase64 && uploadText && <p className="text-xs text-textMuted mt-1">{uploadText.length.toLocaleString()} caracteres</p>}
            </div>

            <div>
              <label className="text-xs text-textMuted block mb-1">Indexar automaticamente após envio (opcional)</label>
              <select className="form-input w-full" value={selectedIndexId} onChange={(e) => setSelectedIndexId(e.target.value)}>
                <option value="">Não re-indexar agora</option>
                {indicesQuery.data?.map((idx) => (
                  <option key={idx.id} value={idx.id}>{idx.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end mt-5">
            <button className="btn btn-ghost" onClick={closeModal}>Cancelar</button>
            <button
              className="btn btn-primary"
              disabled={uploadMut.isPending || (!uploadText.trim() && !fileBase64)}
              onClick={() => {
                if (fileBase64 && fileType) {
                  uploadMut.mutate({ id: editId, base64: fileBase64, fType: fileType, indexId: selectedIndexId || undefined });
                } else {
                  uploadMut.mutate({ id: editId, content: uploadText.trim(), indexId: selectedIndexId || undefined });
                }
              }}
            >
              {uploadMut.isPending ? "Enviando..." : selectedIndexId ? "Enviar e Indexar" : "Enviar Conteúdo"}
            </button>
          </div>
        </Modal>
      )}

      {/* Index Document Modal */}
      {modalMode === "index" && editId && (
        <Modal title={`Indexar: ${activeDocTitle}`} onClose={closeModal}>
          {indexMut.isError && <RuntimeError message={(indexMut.error as Error).message} />}
          <p className="text-sm mb-4">Selecione o índice onde o documento será indexado para busca semântica.</p>
          {indicesQuery.isLoading && <RuntimeLoading message="Carregando índices..." />}
          {indicesQuery.data && indicesQuery.data.length === 0 && (
            <p className="text-sm text-yellow-500">Nenhum índice disponível. Crie um índice em <strong>Knowledge &gt; Indices</strong> primeiro.</p>
          )}
          {indicesQuery.data && indicesQuery.data.length > 0 && (
            <div>
              <label className="text-xs text-textMuted block mb-1">Índice</label>
              <select className="form-input w-full" value={selectedIndexId} onChange={(e) => setSelectedIndexId(e.target.value)}>
                <option value="">Selecione um índice...</option>
                {indicesQuery.data.map((idx) => (
                  <option key={idx.id} value={idx.id}>{idx.name} ({idx.chunk_count} chunks)</option>
                ))}
              </select>
            </div>
          )}
          <div className="flex gap-2 justify-end mt-5">
            <button className="btn btn-ghost" onClick={closeModal}>Cancelar</button>
            <button
              className="btn btn-primary"
              disabled={indexMut.isPending || !selectedIndexId}
              onClick={() => indexMut.mutate({ id: editId, indexId: selectedIndexId })}
            >
              {indexMut.isPending ? "Indexando..." : "Indexar Documento"}
            </button>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <ConfirmDeleteModal
          name={deleteTarget.title}
          isPending={deleteMut.isPending}
          onConfirm={() => deleteMut.mutate(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Indices Sub-Panel                                                  */
/* ------------------------------------------------------------------ */

const IndicesPanel = () => {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", description: "", chunk_size: 512, chunk_overlap: 64 });
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeIndex | null>(null);

  const query = useQuery({ queryKey: ["knowledge-indices"], queryFn: leanAiApi.listKnowledgeIndices });

  const createMut = useMutation({
    mutationFn: leanAiApi.createKnowledgeIndex,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-indices"] }); setShowCreate(false); setCreateForm({ name: "", description: "", chunk_size: 512, chunk_overlap: 64 }); },
  });

  const deleteMut = useMutation({
    mutationFn: leanAiApi.deleteKnowledgeIndex,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge-indices"] }); setDeleteTarget(null); },
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="Índices">
        <div className="flex justify-end mb-3">
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Novo Índice</button>
        </div>

        {query.isLoading && <RuntimeLoading message="Loading indices..." />}
        {query.isError && <RuntimeError message={(query.error as Error).message} />}
        {deleteMut.isError && <RuntimeError message={(deleteMut.error as Error).message} />}

        {query.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Descrição</th>
                  <th>Modelo</th>
                  <th>Chunk Size</th>
                  <th>Overlap</th>
                  <th>Docs</th>
                  <th>Chunks</th>
                  <th>Status</th>
                  <th className="w-24">Ações</th>
                </tr>
              </thead>
              <tbody>
                {query.data.length === 0 ? (
                  <tr><td colSpan={9} className="text-center text-textMuted">Nenhum índice encontrado.</td></tr>
                ) : (
                  query.data.map((idx) => (
                    <tr key={idx.id}>
                      <td className="font-medium">{idx.name}</td>
                      <td className="max-w-xs truncate" title={idx.description}>{idx.description || "-"}</td>
                      <td className="text-xs">{idx.embedding_model}</td>
                      <td>{idx.chunk_size}</td>
                      <td>{idx.chunk_overlap}</td>
                      <td>{idx.doc_count}</td>
                      <td>{idx.chunk_count}</td>
                      <td><span className="badge">{idx.status}</span></td>
                      <td>
                        <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(idx)}>Delete</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      {/* Create Index Modal */}
      {showCreate && (
        <Modal title="Novo Índice" onClose={() => setShowCreate(false)}>
          {createMut.isError && <RuntimeError message={(createMut.error as Error).message} />}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <label className="text-xs text-textMuted block mb-1">Nome do índice</label>
              <input className="form-input w-full" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} />
            </div>
            <div className="lg:col-span-2">
              <label className="text-xs text-textMuted block mb-1">Descrição (opcional)</label>
              <input className="form-input w-full" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Chunk Size (tokens)</label>
              <input className="form-input w-full" type="number" min={64} value={createForm.chunk_size} onChange={(e) => setCreateForm({ ...createForm, chunk_size: Number(e.target.value) })} />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Chunk Overlap (tokens)</label>
              <input className="form-input w-full" type="number" min={0} value={createForm.chunk_overlap} onChange={(e) => setCreateForm({ ...createForm, chunk_overlap: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex gap-2 justify-end mt-5">
            <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancelar</button>
            <button
              className="btn btn-primary"
              disabled={createMut.isPending}
              onClick={() => {
                if (!createForm.name.trim()) return;
                createMut.mutate({
                  name: createForm.name.trim(),
                  description: createForm.description.trim() || undefined,
                  chunk_size: createForm.chunk_size,
                  chunk_overlap: createForm.chunk_overlap,
                });
              }}
            >
              {createMut.isPending ? "Criando..." : "Criar Índice"}
            </button>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <ConfirmDeleteModal
          name={deleteTarget.name}
          isPending={deleteMut.isPending}
          onConfirm={() => deleteMut.mutate(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Search Sub-Panel                                                   */
/* ------------------------------------------------------------------ */

const SearchPanel = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState("");
  const [topK, setTopK] = useState(5);
  const [results, setResults] = useState<SearchResult[] | null>(null);

  const indicesQuery = useQuery({ queryKey: ["knowledge-indices"], queryFn: leanAiApi.listKnowledgeIndices });

  const searchMut = useMutation({
    mutationFn: ({ query, indexId, topK }: { query: string; indexId?: string; topK?: number }) =>
      leanAiApi.searchKnowledge(query, indexId, topK),
    onSuccess: (data) => setResults(data),
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="Busca Semântica">
        {searchMut.isError && <RuntimeError message={(searchMut.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
          <input className="form-input" placeholder="Digite sua busca..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          <select className="form-input" value={selectedIndex} onChange={(e) => setSelectedIndex(e.target.value)}>
            <option value="">Todos os índices</option>
            {indicesQuery.data?.map((idx) => (
              <option key={idx.id} value={idx.id}>{idx.name}</option>
            ))}
          </select>
          <input className="form-input w-20" type="number" min={1} max={50} value={topK} onChange={(e) => setTopK(Number(e.target.value))} title="Top K results" />
          <button
            className="btn btn-primary"
            disabled={searchMut.isPending || !searchQuery.trim()}
            onClick={() => searchMut.mutate({ query: searchQuery.trim(), indexId: selectedIndex || undefined, topK })}
          >
            {searchMut.isPending ? "Buscando..." : "Buscar"}
          </button>
        </div>
      </RuntimeCard>

      {results !== null && (
        <RuntimeCard title={`Resultados (${results.length})`}>
          {results.length === 0 ? (
            <p className="text-sm text-textMuted">Nenhum resultado encontrado.</p>
          ) : (
            <div className="space-y-3">
              {results.map((r) => (
                <div key={r.chunk_id} className="p-3 rounded-lg border border-border">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm">{r.document_title}</span>
                    <span className="badge">Score: {r.score.toFixed(4)}</span>
                  </div>
                  <p className="text-sm text-textMuted whitespace-pre-wrap">{r.chunk_text}</p>
                  <div className="mt-1 text-xs text-textMuted">Chunk #{r.chunk_order} &middot; Doc {r.document_id.slice(0, 8)}</div>
                </div>
              ))}
            </div>
          )}
        </RuntimeCard>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Embeddings / Pipeline Status Sub-Panel                             */
/* ------------------------------------------------------------------ */

const EmbeddingsPanel = () => {
  const statsQuery = useQuery({ queryKey: ["indexing-stats"], queryFn: leanAiApi.getIndexingStats });

  return (
    <RuntimeCard title="Embedding & Indexing Pipeline">
      {statsQuery.isLoading && <RuntimeLoading message="Loading indexing stats..." />}
      {statsQuery.isError && <RuntimeError message={(statsQuery.error as Error).message} />}
      {statsQuery.data && (
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Total Índices</div>
            <div className="text-2xl font-bold">{statsQuery.data.totalIndices}</div>
          </div>
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Total Documentos</div>
            <div className="text-2xl font-bold">{statsQuery.data.totalDocuments}</div>
          </div>
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Indexados</div>
            <div className="text-2xl font-bold text-green-500">{statsQuery.data.indexedDocuments}</div>
          </div>
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Pendentes</div>
            <div className="text-2xl font-bold text-yellow-500">{statsQuery.data.pendingDocuments}</div>
          </div>
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Erros</div>
            <div className="text-2xl font-bold text-red-500">{statsQuery.data.errorDocuments}</div>
          </div>
          <div className="preview-card !w-full !p-4">
            <div className="text-xs text-textMuted">Total Chunks</div>
            <div className="text-2xl font-bold">{statsQuery.data.totalChunks}</div>
          </div>
        </div>
      )}
    </RuntimeCard>
  );
};

/* ------------------------------------------------------------------ */
/*  Graph Sub-Panel — Interactive Force-Directed Knowledge Graph       */
/* ------------------------------------------------------------------ */

interface GNode {
  id: string;
  label: string;
  type: "index" | "document" | "item" | "chunk-group";
  detail: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  glow: string;
  pinned?: boolean;
}

interface GEdge {
  source: string;
  target: string;
  label: string;
  color: string;
}

const NODE_COLORS: Record<GNode["type"], { fill: string; glow: string }> = {
  index:         { fill: "#a855f7", glow: "rgba(168, 85, 247, 0.35)" },
  document:      { fill: "#3b82f6", glow: "rgba(59, 130, 246, 0.30)" },
  item:          { fill: "#f59e0b", glow: "rgba(245, 158, 11, 0.30)" },
  "chunk-group": { fill: "#22c55e", glow: "rgba(34, 197, 94, 0.25)" },
};

const TYPE_LABELS: Record<GNode["type"], string> = { index: "Índice", document: "Documento", item: "Knowledge Item", "chunk-group": "Chunks" };

const buildGraph = (
  items: KnowledgeItem[],
  docs: KnowledgeDocumentRow[],
  indices: KnowledgeIndex[],
): { nodes: GNode[]; edges: GEdge[] } => {
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const cx = 400;
  const cy = 300;

  // Indices — large central nodes
  indices.forEach((idx, i) => {
    const angle = (2 * Math.PI * i) / Math.max(indices.length, 1);
    nodes.push({
      id: `idx-${idx.id}`, label: idx.name, type: "index",
      detail: `${idx.doc_count} docs, ${idx.chunk_count} chunks, modelo: ${idx.embedding_model}`,
      x: cx + Math.cos(angle) * 60, y: cy + Math.sin(angle) * 60,
      vx: 0, vy: 0, r: 32,
      color: NODE_COLORS.index.fill, glow: NODE_COLORS.index.glow,
    });
  });

  // Documents
  docs.forEach((doc, i) => {
    const angle = (2 * Math.PI * i) / Math.max(docs.length, 1) + 0.3;
    nodes.push({
      id: `doc-${doc.id}`, label: doc.title.length > 30 ? doc.title.slice(0, 28) + "..." : doc.title, type: "document",
      detail: `${doc.status} | ${(doc.file_size / 1024).toFixed(0)} KB | ${doc.chunk_count} chunks | fonte: ${doc.source || "-"}`,
      x: cx + Math.cos(angle) * 180 + (Math.random() - 0.5) * 40,
      y: cy + Math.sin(angle) * 180 + (Math.random() - 0.5) * 40,
      vx: 0, vy: 0, r: 22,
      color: NODE_COLORS.document.fill, glow: NODE_COLORS.document.glow,
    });

    // Edge: doc → index
    if (doc.index_id) {
      edges.push({ source: `doc-${doc.id}`, target: `idx-${doc.index_id}`, label: "indexado", color: "rgba(59,130,246,0.4)" });
    }

    // Chunk group node (if chunks > 0)
    if (doc.chunk_count > 0) {
      const cId = `cg-${doc.id}`;
      nodes.push({
        id: cId, label: `${doc.chunk_count} chunks`, type: "chunk-group",
        detail: `${doc.chunk_count} segmentos de texto do documento "${doc.title}"`,
        x: cx + Math.cos(angle) * 260 + (Math.random() - 0.5) * 30,
        y: cy + Math.sin(angle) * 260 + (Math.random() - 0.5) * 30,
        vx: 0, vy: 0, r: 14,
        color: NODE_COLORS["chunk-group"].fill, glow: NODE_COLORS["chunk-group"].glow,
      });
      edges.push({ source: `doc-${doc.id}`, target: cId, label: "chunks", color: "rgba(34,197,94,0.3)" });
    }
  });

  // Knowledge Items
  items.forEach((item, i) => {
    const angle = (2 * Math.PI * i) / Math.max(items.length, 1) + 1.2;
    const nId = `item-${item.id}`;
    nodes.push({
      id: nId, label: item.title.length > 25 ? item.title.slice(0, 23) + "..." : item.title, type: "item",
      detail: `fonte: ${item.source || "-"} | tags: ${(item.tags ?? []).join(", ") || "nenhuma"}`,
      x: cx + Math.cos(angle) * 220 + (Math.random() - 0.5) * 50,
      y: cy + Math.sin(angle) * 220 + (Math.random() - 0.5) * 50,
      vx: 0, vy: 0, r: 18,
      color: NODE_COLORS.item.fill, glow: NODE_COLORS.item.glow,
    });

    // Check if auto-synced to a document (title = "ki-{itemId}")
    const linkedDoc = docs.find((d) => d.title === `ki-${item.id}` && d.source === "knowledge-item");
    if (linkedDoc) {
      edges.push({ source: nId, target: `doc-${linkedDoc.id}`, label: "auto-sync", color: "rgba(245,158,11,0.4)" });
    }
  });

  return { nodes, edges };
};

const GraphPanel = () => {
  const knowledgeQuery = useQuery({ queryKey: ["knowledge-items"], queryFn: leanAiApi.listKnowledgeItems });
  const docsQuery = useQuery({ queryKey: ["knowledge-documents"], queryFn: leanAiApi.listKnowledgeDocuments });
  const indicesQuery = useQuery({ queryKey: ["knowledge-indices"], queryFn: leanAiApi.listKnowledgeIndices });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const graphRef = useRef<{ nodes: GNode[]; edges: GEdge[] }>({ nodes: [], edges: [] });
  const dragRef = useRef<{ node: GNode | null; ox: number; oy: number }>({ node: null, ox: 0, oy: 0 });
  const hoverRef = useRef<GNode | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; node: GNode } | null>(null);
  const [selectedNode, setSelectedNode] = useState<GNode | null>(null);
  const panRef = useRef({ x: 0, y: 0 });
  const scaleRef = useRef(1);

  const allLoaded = !!(knowledgeQuery.data && docsQuery.data && indicesQuery.data);

  // Build graph data when queries complete
  useEffect(() => {
    if (!allLoaded) return;
    graphRef.current = buildGraph(knowledgeQuery.data!, docsQuery.data!, indicesQuery.data!);
  }, [allLoaded, knowledgeQuery.data, docsQuery.data, indicesQuery.data]);

  // Force simulation + render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !allLoaded) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.parentElement!.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const tick = () => {
      const { nodes, edges } = graphRef.current;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      const cx = W / 2 + panRef.current.x;
      const cy = H / 2 + panRef.current.y;

      // Forces
      const alpha = 0.15;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (a.pinned) continue;

        // Centering force
        a.vx += (cx - a.x) * 0.002;
        a.vy += (cy - a.y) * 0.002;

        // Repulsion from all other nodes
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const minDist = (a.r + b.r) * 2.5;
          if (dist < minDist) {
            const force = ((minDist - dist) / dist) * 0.8;
            const fx = dx * force;
            const fy = dy * force;
            if (!a.pinned) { a.vx += fx; a.vy += fy; }
            if (!b.pinned) { b.vx -= fx; b.vy -= fy; }
          } else {
            const repulsion = 3000 / (dist * dist);
            const fx = (dx / dist) * repulsion;
            const fy = (dy / dist) * repulsion;
            if (!a.pinned) { a.vx += fx; a.vy += fy; }
            if (!b.pinned) { b.vx -= fx; b.vy -= fy; }
          }
        }
      }

      // Edge spring forces
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));
      for (const edge of edges) {
        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetDist = (s.r + t.r) * 4;
        const force = (dist - targetDist) * 0.01;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        if (!s.pinned) { s.vx += fx; s.vy += fy; }
        if (!t.pinned) { t.vx -= fx; t.vy -= fy; }
      }

      // Apply velocity with damping
      for (const n of nodes) {
        if (n.pinned) continue;
        n.vx *= 0.85;
        n.vy *= 0.85;
        n.x += n.vx * alpha;
        n.y += n.vy * alpha;
        // Keep in bounds
        n.x = Math.max(n.r + 10, Math.min(W - n.r - 10, n.x));
        n.y = Math.max(n.r + 10, Math.min(H - n.r - 10, n.y));
      }

      // --- Render ---
      ctx.clearRect(0, 0, W, H);

      // Edges
      for (const edge of edges) {
        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        ctx.strokeStyle = edge.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Edge label at midpoint
        const mx = (s.x + t.x) / 2;
        const my = (s.y + t.y) / 2;
        ctx.font = "9px system-ui, sans-serif";
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.textAlign = "center";
        ctx.fillText(edge.label, mx, my - 4);
      }

      // Nodes
      const hovNode = hoverRef.current;
      for (const n of nodes) {
        const isHovered = hovNode?.id === n.id;
        const isSelected = selectedNode?.id === n.id;

        // Glow
        if (isHovered || isSelected) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r + 8, 0, Math.PI * 2);
          ctx.fillStyle = n.glow;
          ctx.fill();
        }

        // Circle
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(n.x - n.r * 0.3, n.y - n.r * 0.3, n.r * 0.1, n.x, n.y, n.r);
        grad.addColorStop(0, lighten(n.color, 30));
        grad.addColorStop(1, n.color);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = isHovered ? "#fff" : "rgba(255,255,255,0.15)";
        ctx.lineWidth = isHovered ? 2 : 1;
        ctx.stroke();

        // Icon/emoji
        const icons: Record<GNode["type"], string> = { index: "\uD83D\uDDC4", document: "\uD83D\uDCC4", item: "\uD83D\uDCA1", "chunk-group": "\u2B22" };
        ctx.font = `${n.r * 0.7}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(icons[n.type], n.x, n.y);

        // Label below
        ctx.font = `${Math.max(10, n.r * 0.45)}px system-ui, sans-serif`;
        ctx.fillStyle = isHovered ? "#fff" : "rgba(255,255,255,0.7)";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(n.label, n.x, n.y + n.r + 4);
      }

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [allLoaded, selectedNode]);

  // Mouse interaction
  const findNode = useCallback((mx: number, my: number): GNode | undefined => {
    const { nodes } = graphRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const dx = mx - n.x;
      const dy = my - n.y;
      if (dx * dx + dy * dy <= (n.r + 4) * (n.r + 4)) return n;
    }
    return undefined;
  }, []);

  const getCanvasPos = useCallback((e: React.MouseEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    const pos = getCanvasPos(e);
    const node = findNode(pos.x, pos.y);
    if (node) {
      dragRef.current = { node, ox: pos.x - node.x, oy: pos.y - node.y };
      node.pinned = true;
    }
  }, [findNode, getCanvasPos]);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    const pos = getCanvasPos(e);
    const { node, ox, oy } = dragRef.current;
    if (node) {
      node.x = pos.x - ox;
      node.y = pos.y - oy;
      return;
    }
    const hov = findNode(pos.x, pos.y);
    hoverRef.current = hov ?? null;
    if (hov) {
      setTooltip({ x: pos.x, y: pos.y, node: hov });
      canvasRef.current!.style.cursor = "pointer";
    } else {
      setTooltip(null);
      canvasRef.current!.style.cursor = "default";
    }
  }, [findNode, getCanvasPos]);

  const onMouseUp = useCallback(() => {
    const { node } = dragRef.current;
    if (node) node.pinned = false;
    dragRef.current = { node: null, ox: 0, oy: 0 };
  }, []);

  const onClick = useCallback((e: React.MouseEvent) => {
    const pos = getCanvasPos(e);
    const node = findNode(pos.x, pos.y);
    setSelectedNode(node ?? null);
  }, [findNode, getCanvasPos]);

  const isLoading = knowledgeQuery.isLoading || docsQuery.isLoading || indicesQuery.isLoading;

  return (
    <div className="space-y-4">
      <RuntimeCard title="Knowledge Graph">
        <p className="text-xs text-textMuted mb-3">
          Visualização interativa da base de conhecimento. Arraste os nós para reorganizar. Clique para ver detalhes.
        </p>

        {isLoading && <RuntimeLoading message="Carregando grafo..." />}

        {allLoaded && (
          <div className="relative rounded-lg border border-border overflow-hidden" style={{ height: 520, background: "radial-gradient(ellipse at center, rgba(30,30,50,1) 0%, rgba(10,10,20,1) 100%)" }}>
            <canvas
              ref={canvasRef}
              onMouseDown={onMouseDown}
              onMouseMove={onMouseMove}
              onMouseUp={onMouseUp}
              onMouseLeave={() => { onMouseUp(); hoverRef.current = null; setTooltip(null); }}
              onClick={onClick}
              style={{ width: "100%", height: "100%" }}
            />

            {/* Tooltip */}
            {tooltip && (
              <div
                className="absolute pointer-events-none z-10 rounded-lg border border-border bg-surface1/95 backdrop-blur px-3 py-2 shadow-xl text-xs max-w-[260px]"
                style={{ left: Math.min(tooltip.x + 12, (canvasRef.current?.clientWidth ?? 600) - 270), top: tooltip.y + 12 }}
              >
                <div className="font-semibold text-sm" style={{ color: tooltip.node.color }}>{tooltip.node.label}</div>
                <div className="text-textMuted mt-0.5">{TYPE_LABELS[tooltip.node.type]}</div>
                <div className="text-textDim mt-1">{tooltip.node.detail}</div>
              </div>
            )}

            {/* Legend */}
            <div className="absolute bottom-3 left-3 flex gap-3 text-[10px] bg-black/60 rounded-lg px-3 py-1.5 backdrop-blur">
              {(["index", "document", "item", "chunk-group"] as const).map((t) => (
                <div key={t} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: NODE_COLORS[t].fill }} />
                  <span className="text-white/70">{TYPE_LABELS[t]}</span>
                </div>
              ))}
            </div>

            {/* Stats overlay */}
            <div className="absolute top-3 right-3 text-[10px] bg-black/60 rounded-lg px-3 py-1.5 backdrop-blur text-white/50">
              {graphRef.current.nodes.length} nós &middot; {graphRef.current.edges.length} conexões
            </div>
          </div>
        )}

        {/* Selected node detail panel */}
        {selectedNode && (
          <div className="mt-3 p-3 rounded-lg border border-border bg-surface2">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-3 h-3 rounded-full" style={{ background: selectedNode.color }} />
              <span className="font-semibold text-sm">{selectedNode.label}</span>
              <span className="badge text-[10px]">{TYPE_LABELS[selectedNode.type]}</span>
            </div>
            <p className="text-xs text-textDim">{selectedNode.detail}</p>
          </div>
        )}
      </RuntimeCard>
    </div>
  );
};

/** Lighten a hex color by a percentage */
function lighten(hex: string, percent: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, (num >> 16) + Math.round(2.55 * percent));
  const g = Math.min(255, ((num >> 8) & 0xff) + Math.round(2.55 * percent));
  const b = Math.min(255, (num & 0xff) + Math.round(2.55 * percent));
  return `rgb(${r},${g},${b})`;
}

/* ------------------------------------------------------------------ */
/*  Main Panel Router                                                  */
/* ------------------------------------------------------------------ */

export const KnowledgeRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as KnowledgePath;

  switch (selectedPath) {
    case "/knowledge/items":
      return <KnowledgeItemsPanel />;
    case "/knowledge/documents":
      return <DocumentsPanel />;
    case "/knowledge/indices":
      return <IndicesPanel />;
    case "/knowledge/search":
      return <SearchPanel />;
    case "/knowledge/embeddings":
      return <EmbeddingsPanel />;
    case "/knowledge/graph":
      return <GraphPanel />;
    default:
      return (
        <RuntimeCard title="Knowledge">
          <p className="text-sm text-textMuted">Unknown knowledge path: {path}</p>
        </RuntimeCard>
      );
  }
};
