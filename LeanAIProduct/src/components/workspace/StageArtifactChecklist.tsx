"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { portalApi } from "@/lib/api/portal-api";

interface StageArtifactChecklistProps {
  epicId: string;
  currentStage: string;
}

export const StageArtifactChecklist = ({ epicId, currentStage }: StageArtifactChecklistProps) => {
  const queryClient = useQueryClient();
  const [viewingArtifact, setViewingArtifact] = useState<{ id: string; type: string; markdown: string } | null>(null);

  const stageArtifactsQuery = useQuery({
    queryKey: ["workflow-stage-artifacts"],
    queryFn: portalApi.listWorkflowStageArtifacts,
    staleTime: 10 * 60 * 1000,
  });

  const epicArtifactsQuery = useQuery({
    queryKey: ["epic-artifacts", epicId],
    queryFn: () => portalApi.getEpicArtifacts(epicId),
    enabled: !!epicId,
  });

  const generateMutation = useMutation({
    mutationFn: ({ artifactType, template }: { artifactType: string; template?: string }) =>
      portalApi.generateArtifact(epicId, artifactType, template),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epic-artifacts", epicId] });
    },
  });

  // Deduplicate by artifact_type
  const allForStage = (stageArtifactsQuery.data ?? []).filter((a) => a.stage === currentStage);
  const seen = new Set<string>();
  const requirements = allForStage.filter((a) => {
    if (seen.has(a.artifact_type)) return false;
    seen.add(a.artifact_type);
    return true;
  });

  if (requirements.length === 0) return null;

  const existingArtifacts = epicArtifactsQuery.data ?? [];
  const existingMap = new Map(existingArtifacts.map((a) => [a.type, a]));

  const completed = requirements.filter((r) => existingMap.has(r.artifact_type));
  const total = requirements.length;
  const progress = total > 0 ? Math.round((completed.length / total) * 100) : 0;

  const handleView = async (artifactId: string, type: string) => {
    try {
      const data = await portalApi.getArtifactContent(epicId, artifactId);
      setViewingArtifact({ id: artifactId, type, markdown: data.markdown ?? JSON.stringify(data.content, null, 2) });
    } catch {
      setViewingArtifact({ id: artifactId, type, markdown: "Erro ao carregar conteúdo do artefato." });
    }
  };

  return (
    <>
      <div className="section-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Artefatos do Estágio</h3>
          <span className="text-xs text-textMuted">
            {completed.length}/{total} completos
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 rounded-full bg-surface2 mb-3">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progress}%`,
              background: progress === 100 ? "var(--color-green-500, #22c55e)" : "var(--lx-gold, #d4a843)",
            }}
          />
        </div>

        <div className="space-y-2">
          {requirements.map((req) => {
            const existing = existingMap.get(req.artifact_type);
            const done = !!existing;
            const hasContent = done && !!(existing.content as Record<string, unknown>)?.markdown;
            const isGenerating = generateMutation.isPending && generateMutation.variables?.artifactType === req.artifact_type;

            return (
              <div key={req.id} className="flex items-start gap-2.5">
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 mt-0.5 text-[10px] ${
                    done
                      ? "bg-green-500/20 border-green-500/50 text-green-400"
                      : req.required
                        ? "border-amber-500/50 text-amber-400"
                        : "border-border text-textMuted"
                  }`}
                >
                  {done ? "\u2713" : ""}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm ${done ? "text-textDim" : "text-textMain"}`}>
                      {req.artifact_type.replace(/_/g, " ")}
                    </span>
                    {req.required && !done && (
                      <span className="text-[10px] text-amber-400 font-medium">Obrigatório</span>
                    )}
                  </div>
                  {req.description && (
                    <p className="text-xs text-textMuted mt-0.5">{req.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {hasContent && existing && (
                    <button
                      className="text-[10px] text-[var(--lx-gold)] hover:underline"
                      onClick={() => handleView(existing.id, req.artifact_type)}
                    >
                      Ver
                    </button>
                  )}
                  <button
                    className="text-[10px] text-[var(--lx-gold)] hover:underline disabled:opacity-40"
                    disabled={isGenerating}
                    onClick={() => generateMutation.mutate({ artifactType: req.artifact_type, template: req.template })}
                  >
                    {isGenerating ? "Gerando..." : done ? "Regerar" : "Gerar com IA"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {generateMutation.isError && (
          <p className="text-xs text-red-400 mt-2">{(generateMutation.error as Error).message}</p>
        )}
      </div>

      {/* Artifact viewer modal */}
      {viewingArtifact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setViewingArtifact(null)}>
          <div
            className="border border-border rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[90vh] flex flex-col"
            style={{ backgroundColor: "var(--dk-surface, #18181B)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="font-semibold">{viewingArtifact.type.replace(/_/g, " ")}</h3>
              <button className="text-textMuted hover:text-textMain text-lg" onClick={() => setViewingArtifact(null)}>✕</button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 prose prose-sm max-w-none dark:prose-invert">
              <pre className="whitespace-pre-wrap text-sm text-textMain font-sans leading-relaxed">{viewingArtifact.markdown}</pre>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
