"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AiChatInput } from "@/components/ai/AiChatInput";
import { AiChatMessage } from "@/components/ai/AiChatMessage";
import { AiQuickActions, AiSpinner } from "@/components/ai/AiQuickActions";
import { AiRecommendationCard } from "@/components/ai/AiRecommendationCard";
import { portalApi } from "@/lib/api/portal-api";

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
}

export const AiAdvisorPanel = ({ epicId }: { epicId?: string }) => {
  const assessmentQuery = useQuery({
    queryKey: ["epic-assessment", epicId],
    queryFn: () => portalApi.getEpicAssessment(epicId!),
    enabled: !!epicId,
    retry: false,
  });

  const queryClient = useQueryClient();

  const epicQuery = useQuery({
    queryKey: ["epic", epicId],
    queryFn: () => portalApi.getEpicById(epicId!),
    enabled: !!epicId,
  });

  // Journey stages & workflow transitions
  const journeyQuery = useQuery({
    queryKey: ["journey-stages"],
    queryFn: portalApi.listJourneyStages,
    staleTime: 10 * 60 * 1000,
  });
  const transitionsQuery = useQuery({
    queryKey: ["workflow-transitions"],
    queryFn: portalApi.listWorkflowTransitions,
    staleTime: 10 * 60 * 1000,
  });

  // Load capabilities from DB
  const capabilitiesQuery = useQuery({
    queryKey: ["capabilities"],
    queryFn: portalApi.listCapabilities,
    staleTime: 5 * 60 * 1000,
  });

  // Load stage artifact configs (with templates)
  const stageArtifactsQuery = useQuery({
    queryKey: ["workflow-stage-artifacts"],
    queryFn: portalApi.listWorkflowStageArtifacts,
    staleTime: 10 * 60 * 1000,
  });

  // Build quick actions: stage artifacts for current stage + DB capabilities
  const currentStage = epicQuery.data?.stage ?? "IDEA";
  const stageArtifacts = (stageArtifactsQuery.data ?? []).filter((a) => a.stage === currentStage);

  // Deduplicate stage artifacts by type
  const seenTypes = new Set<string>();
  const uniqueStageArtifacts = stageArtifacts.filter((a) => {
    if (seenTypes.has(a.artifact_type)) return false;
    seenTypes.add(a.artifact_type);
    return true;
  });

  // Quick actions: only stage artifacts for current stage
  const quickActions = uniqueStageArtifacts.map((a) => `Gerar ${a.artifact_type.replace(/_/g, " ")}`);

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "m1", role: "assistant", content: "Olá! Sou seu AI Product Advisor. Selecione uma ação rápida abaixo ou me pergunte qualquer coisa sobre esta iniciativa." },
  ]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [runningAction, setRunningAction] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessing]);

  // Build context prefix so the agent knows which initiative we're discussing
  const buildContextMessage = (userMessage: string): string => {
    const epic = epicQuery.data;
    const assessment = assessmentQuery.data;

    // Only add full context on first message of conversation
    if (!conversationId) {
      const parts = [
        "[System: Always respond in Brazilian Portuguese (pt-BR). You are an AI Product Advisor for LeanAI. Use your available tools (capabilities, skills, knowledge_search, list_epics, get_epic_details, etc.) to provide data-driven answers.]",
      ];
      if (epic) {
        parts.push(
          `[Context: Initiative "${epic.title}" (ID: ${epic.id}) | Stage: ${epic.stage} | Owner: ${epic.owner ?? "N/A"}${
            assessment ? ` | AI Score: ${assessment.score}` : ""
          }${epic.description ? ` | Description: ${epic.description.slice(0, 300)}` : ""}]`
        );

        // Inject stage-aware KB search instruction
        const currentStage = epic.stage ?? "IDEA";
        const stageInfo = (journeyQuery.data ?? []).find((s) => s.name === currentStage);
        if (stageInfo?.kb_query) {
          parts.push(
            `[KB Instruction: This initiative is at stage "${currentStage}". Proactively search the Knowledge Base using knowledge_search tool with query "${stageInfo.kb_query}" to enrich your answers with relevant organizational documents and policies for this stage.]`
          );
        }
      }
      parts.push(`\nPergunta: ${userMessage}`);
      return parts.join("\n");
    }
    return userMessage;
  };

  const sendToAgent = async (userMessage: string) => {
    setIsProcessing(true);
    try {
      const contextMessage = buildContextMessage(userMessage);
      const result = await portalApi.agentChat(contextMessage, conversationId, epicId);
      setConversationId(result.conversation_id);

      // Format tool calls info if any
      let reply = result.message;
      if (result.tool_calls_made && result.tool_calls_made.length > 0) {
        const toolNames = result.tool_calls_made.map((t) =>
          t.replace(/^capability_/, "").replace(/^skill_/, "").replace(/_/g, " ")
        );
        reply += `\n\n_Ferramentas utilizadas: ${toolNames.join(", ")}_`;
      }

      setMessages((prev) => [
        ...prev,
        { id: `m-${Date.now()}-assistant`, role: "assistant", content: reply },
      ]);
    } catch (err) {
      // Fallback to local assessment-based response if agent endpoint fails
      const errorMsg = err instanceof Error ? err.message : "Erro desconhecido";
      const fallback = getLocalFallback(userMessage, errorMsg);
      setMessages((prev) => [
        ...prev,
        { id: `m-${Date.now()}-assistant`, role: "assistant", content: fallback },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const getLocalFallback = (action: string, errorDetail?: string): string => {
    const assessment = assessmentQuery.data;

    if (!assessment) {
      return `Não foi possível conectar ao agente de IA${errorDetail ? ` (${errorDetail})` : ""}. Verifique se o recurso LLM (OpenAI) está configurado em AI Platform > Resources no Admin Console.`;
    }

    const findings = assessment.findings ?? [];
    const score = assessment.score;

    if (action.toLowerCase().includes("mercado") || action.toLowerCase().includes("viabilidade")) {
      const marketFindings = findings.filter((f) => f.domain === "MARKET");
      return marketFindings.length > 0
        ? `Score de viabilidade de mercado: ${score}. Descobertas:\n${marketFindings.map((f) => `- [${f.severity}] ${f.finding}`).join("\n")}`
        : `Score geral de viabilidade: ${score}. Nenhuma descoberta específica de mercado foi identificada.`;
    }
    if (action.toLowerCase().includes("regulat") || action.toLowerCase().includes("risco")) {
      const regFindings = findings.filter((f) => f.domain === "REGULATORY");
      return regFindings.length > 0
        ? `Análise regulatória:\n${regFindings.map((f) => `- [${f.severity}] ${f.finding}`).join("\n")}`
        : "Nenhum risco regulatório identificado na análise atual.";
    }
    if (action.toLowerCase().includes("business case")) {
      const finFindings = findings.filter((f) => f.domain === "FINANCIAL");
      return `Score da análise: ${score}. ${assessment.summary}\n\nInsights financeiros:\n${finFindings.map((f) => `- [${f.severity}] ${f.finding}`).join("\n") || "Sem descobertas financeiras específicas."}`;
    }
    return assessment.summary || "Análise concluída. Verifique os detalhes nas descobertas.";
  };

  const handleQuickAction = async (action: string) => {
    setRunningAction(action);
    setMessages((prev) => [...prev, { id: `m-${Date.now()}-user`, role: "user", content: action }]);

    try {
      // Check if this is a stage artifact action ("Gerar ARTIFACT_TYPE")
      const artifactMatch = uniqueStageArtifacts.find(
        (a) => action === `Gerar ${a.artifact_type.replace(/_/g, " ")}`
      );

      if (artifactMatch && epicId) {
        // Generate artifact using the template from the stage config
        setMessages((prev) => [
          ...prev,
          { id: `m-${Date.now()}-generating`, role: "assistant", content: `Gerando "${artifactMatch.artifact_type.replace(/_/g, " ")}" com IA...` },
        ]);

        try {
          await portalApi.generateArtifact(epicId, artifactMatch.artifact_type, artifactMatch.template);
          queryClient.invalidateQueries({ queryKey: ["epic-artifacts", epicId] });
          setMessages((prev) => [
            ...prev,
            { id: `m-${Date.now()}-artifact`, role: "assistant", content: `Artefato "${artifactMatch.artifact_type.replace(/_/g, " ")}" gerado com sucesso! Veja na aba Documents > Artefatos do Estágio.` },
          ]);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Erro desconhecido";
          setMessages((prev) => [
            ...prev,
            { id: `m-${Date.now()}-error`, role: "assistant", content: `Erro ao gerar artefato: ${msg}` },
          ]);
        }
        return;
      }

      // Otherwise it's a capability action — handle as before
      const cap = (capabilitiesQuery.data ?? []).find((c) => c.name === action);
      if (cap && epicId) {
        const isAssessment = action.toLowerCase().includes("avaliação") || action.toLowerCase().includes("assessment");
        if (isAssessment) {
          try {
            await portalApi.runAiAssessment(epicId);
            assessmentQuery.refetch();
          } catch {
            // Continue with chat
          }
        }
      }

      // Send capability name + context to agent
      const contextualPrompt = epicId
        ? `Execute a capability "${action}" para a iniciativa selecionada. Analise os dados disponíveis e forneça insights detalhados.`
        : `Explique como a capability "${action}" funciona e o que ela analisa.`;

      await sendToAgent(contextualPrompt);
    } finally {
      setRunningAction(null);
    }
  };

  const handleSend = async (message: string) => {
    setMessages((prev) => [...prev, { id: `m-${Date.now()}-user`, role: "user", content: message }]);
    await sendToAgent(message);
  };

  const score = assessmentQuery.data?.score;
  const [executingAction, setExecutingAction] = useState(false);

  // Compute journey-driven next action
  const computeNextAction = () => {
    const epic = epicQuery.data;
    const transitions = transitionsQuery.data ?? [];
    const stages = journeyQuery.data ?? [];

    if (!epic || transitions.length === 0) {
      return {
        text: "Execute uma análise de IA para começar a obter insights sobre esta iniciativa.",
        stageBadge: undefined as string | undefined,
        canExecute: false,
        executeLabel: "Executar",
      };
    }

    const currentStage = epic.stage ?? "IDEA";
    const transition = transitions.find((t) => t.from_stage === currentStage);

    if (!transition) {
      return {
        text: "Esta iniciativa chegou ao final da jornada. Parabéns!",
        stageBadge: currentStage,
        canExecute: false,
        executeLabel: "Executar",
      };
    }

    const nextStage = stages.find((s) => s.name === transition.to_stage);
    const nextDisplayName = nextStage?.display_name ?? transition.to_stage;

    // Map stage transitions to actionable descriptions and labels
    const stageActions: Record<string, { text: string; label: string }> = {
      IDEA: {
        text: `Complete a descrição e detalhes da iniciativa para avançar para "${nextDisplayName}".`,
        label: "Estruturar",
      },
      STRUCTURE: {
        text: `A iniciativa está estruturada. Execute a análise de IA para avaliar viabilidade e avançar para "${nextDisplayName}".`,
        label: "Analisar com IA",
      },
      AI_ANALYSIS: {
        text: `Análise de IA concluída. Gere o Business Case para avançar para "${nextDisplayName}".`,
        label: "Gerar Business Case",
      },
      BUSINESS_CASE: {
        text: `Business Case pronto. Submeta para aprovação de governança para avançar para "${nextDisplayName}".`,
        label: "Submeter Governança",
      },
      GOVERNANCE: {
        text: `Aprovações de governança em andamento. Avance para "${nextDisplayName}" após aprovação.`,
        label: "Registrar Decisão",
      },
      DECISION: {
        text: `Decisão registrada. Promova para o board de iniciativas para avançar para "${nextDisplayName}".`,
        label: "Promover",
      },
    };

    const action = stageActions[currentStage] ?? {
      text: transition.condition || `Próximo passo: avançar para "${nextDisplayName}".`,
      label: "Executar",
    };

    // Condition from DB overrides default text if present
    const text = transition.condition
      ? `${transition.condition} → Próxima etapa: "${nextDisplayName}"`
      : action.text;

    return {
      text,
      stageBadge: currentStage,
      canExecute: currentStage !== "IDEA", // IDEA requires manual editing
      executeLabel: action.label,
    };
  };

  const nextActionInfo = computeNextAction();

  const handleExecuteNextAction = async () => {
    const epic = epicQuery.data;
    if (!epic || !epicId) return;

    setExecutingAction(true);
    const currentStage = epic.stage ?? "IDEA";

    try {
      // Use dynamic stage artifacts from DB config (with templates)
      const stageArtifactConfigs = (stageArtifactsQuery.data ?? []).filter((a) => a.stage === currentStage);
      // Deduplicate
      const seenExec = new Set<string>();
      const artifactsToGenerate = stageArtifactConfigs.filter((a) => {
        if (seenExec.has(a.artifact_type)) return false;
        seenExec.add(a.artifact_type);
        return true;
      });

      // Generate artifacts for the current stage using their templates
      const artifactResults = await Promise.allSettled(
        artifactsToGenerate.map((a) => portalApi.generateArtifact(epicId, a.artifact_type, a.template)),
      );
      const generatedCount = artifactResults.filter((r) => r.status === "fulfilled").length;

      // Also trigger StageAI
      await portalApi.triggerStageAI(epicId, currentStage).catch(() => {});
      assessmentQuery.refetch();

      const artifactMsg = generatedCount > 0
        ? ` ${generatedCount} artefato(s) gerado(s) — veja na aba Documents.`
        : "";
      setMessages((prev) => [
        ...prev,
        { id: `m-${Date.now()}-assistant`, role: "assistant", content: `Ação de IA executada para o estágio "${currentStage}".${artifactMsg}` },
      ]);

      // Refresh data
      queryClient.invalidateQueries({ queryKey: ["epic", epicId] });
      queryClient.invalidateQueries({ queryKey: ["epic-artifacts", epicId] });
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["epics"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro desconhecido";
      setMessages((prev) => [
        ...prev,
        { id: `m-${Date.now()}-assistant`, role: "assistant", content: `Erro ao executar ação: ${msg}` },
      ]);
    } finally {
      setExecutingAction(false);
    }
  };

  return (
    <div className="section-card flex flex-col h-[calc(100vh-200px)] min-h-[500px]">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[var(--lx-gold-dim)] border border-[var(--lx-gold-border)] flex items-center justify-center">
            <span className="text-[var(--lx-gold)] text-sm font-bold">AI</span>
          </div>
          <div>
            <h3 className="text-sm font-semibold">AI Product Advisor</h3>
            <p className="text-xs text-textMuted">Powered by LeanAI Engine</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {score != null && (
            <span className={`text-xs font-mono font-bold px-2 py-1 rounded-full ${score >= 70 ? "bg-green-500/10 text-green-400" : score >= 40 ? "bg-amber-500/10 text-amber-400" : "bg-red-500/10 text-red-400"}`}>
              Score: {score}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs text-green-400">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            Live
          </span>
        </div>
      </div>

      {/* Quick Actions — stage artifacts */}
      <div className="px-4 py-3 border-b border-border bg-surface2/30">
        {stageArtifactsQuery.isLoading ? (
          <div className="flex gap-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-8 w-36 rounded-full bg-surface2 animate-pulse" />
            ))}
          </div>
        ) : quickActions.length > 0 ? (
          <AiQuickActions actions={quickActions} onRun={handleQuickAction} disabled={isProcessing} runningAction={runningAction} />
        ) : (
          <p className="text-xs text-textMuted">Nenhum artefato configurado para o estágio {currentStage}. Configure em Admin Console &gt; Workflow &gt; Stage Artifacts.</p>
        )}
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((message) => (
          <AiChatMessage key={message.id} role={message.role} content={message.content} />
        ))}
        {isProcessing && (
          <div className="flex justify-start">
            <div className="rounded-xl px-4 py-3 bg-[var(--lx-gold-dim)] border border-[var(--lx-gold-border)] rounded-tl-sm">
              <div className="flex items-center gap-2 text-sm text-[var(--lx-gold)]">
                <AiSpinner size={18} />
                Analisando...
              </div>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Recommendation — journey-driven */}
      <div className="px-4 py-3 border-t border-border">
        <AiRecommendationCard
          title="Próxima melhor ação"
          text={nextActionInfo.text}
          stageBadge={nextActionInfo.stageBadge}
          onExecute={nextActionInfo.canExecute ? handleExecuteNextAction : undefined}
          executeLabel={nextActionInfo.executeLabel}
          executing={executingAction}
        />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-border">
        <AiChatInput onSend={handleSend} disabled={isProcessing} placeholder="Pergunte sobre esta iniciativa..." />
      </div>
    </div>
  );
};
