"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AiChatInput } from "@/components/ai/AiChatInput";
import { AiChatMessage } from "@/components/ai/AiChatMessage";
import { AiQuickActions } from "@/components/ai/AiQuickActions";
import { AiRecommendationCard } from "@/components/ai/AiRecommendationCard";
import { portalApi } from "@/lib/api/portal-api";

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
}

const quickActions = [
  "Assess market viability",
  "Evaluate regulatory risks",
  "Generate business case",
  "Compare with similar initiatives",
];

export const AiAdvisorPanel = ({ epicId }: { epicId?: string }) => {
  const assessmentQuery = useQuery({
    queryKey: ["epic-assessment", epicId],
    queryFn: () => portalApi.getEpicAssessment(epicId!),
    enabled: !!epicId,
    retry: false,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "m1", role: "assistant", content: "Hello! I can help you analyze and improve this initiative. Use the quick actions or ask me anything." },
  ]);

  const [isProcessing, setIsProcessing] = useState(false);

  const getContextualReply = (action: string): string => {
    const assessment = assessmentQuery.data;
    if (!assessment) {
      return "No AI assessment available yet. Run an AI analysis first to get contextual insights.";
    }

    const findings = assessment.findings ?? [];
    const score = assessment.score;

    switch (action) {
      case "Assess market viability": {
        const marketFindings = findings.filter((f) => f.domain === "MARKET");
        if (marketFindings.length > 0) {
          return `Market viability score: ${score}. Findings:\n${marketFindings.map((f) => `• [${f.severity}] ${f.finding}`).join("\n")}`;
        }
        return `Overall viability score is ${score}. No specific market findings were identified in the latest analysis.`;
      }
      case "Evaluate regulatory risks": {
        const regFindings = findings.filter((f) => f.domain === "REGULATORY");
        if (regFindings.length > 0) {
          return `Regulatory analysis:\n${regFindings.map((f) => `• [${f.severity}] ${f.finding}`).join("\n")}`;
        }
        return "No regulatory risks were identified in the current analysis. Consider running a new assessment if regulations have changed.";
      }
      case "Generate business case": {
        const finFindings = findings.filter((f) => f.domain === "FINANCIAL");
        return `Based on the assessment (score: ${score}), ${assessment.summary}\n\nFinancial insights:\n${finFindings.map((f) => `• [${f.severity}] ${f.finding}`).join("\n") || "No specific financial findings."}`;
      }
      case "Compare with similar initiatives":
        return `Based on the current score of ${score}, this initiative ${score >= 70 ? "is performing above average" : "needs improvement"}. ${assessment.recommendations?.[0] ?? ""}`;
      default:
        return assessment.summary || "Analysis complete. Check the AI Analysis tab for detailed results.";
    }
  };

  const handleQuickAction = async (action: string) => {
    setMessages((prev) => [...prev, { id: `m-${Date.now()}-user`, role: "user", content: action }]);

    if (action === "Assess market viability" && epicId) {
      setIsProcessing(true);
      try {
        const result = await portalApi.runAiAssessment(epicId);
        const marketFindings = (result.findings ?? []).filter((f) => f.domain === "MARKET");
        const reply = marketFindings.length > 0
          ? `New analysis complete (score: ${result.score}):\n${marketFindings.map((f) => `• [${f.severity}] ${f.finding}`).join("\n")}\n\n${result.summary}`
          : `Analysis complete with score ${result.score}. ${result.summary}`;
        setMessages((prev) => [...prev, { id: `m-${Date.now()}-assistant`, role: "assistant", content: reply }]);
      } catch {
        setMessages((prev) => [...prev, { id: `m-${Date.now()}-assistant`, role: "assistant", content: getContextualReply(action) }]);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    setMessages((prev) => [...prev, { id: `m-${Date.now()}-assistant`, role: "assistant", content: getContextualReply(action) }]);
  };

  const handleSend = (message: string) => {
    setMessages((prev) => [...prev, { id: `m-${Date.now()}-user`, role: "user", content: message }]);
    const assessment = assessmentQuery.data;
    const contextReply = assessment
      ? `Based on the current assessment (score: ${assessment.score}): ${assessment.summary}\n\nRegarding your question: ${assessment.recommendations?.[0] ?? "I recommend running a fresh analysis for more specific insights."}`
      : "I don't have analysis data for this initiative yet. Please run an AI Analysis first from the AI Analysis tab.";
    setMessages((prev) => [...prev, { id: `m-${Date.now()}-assistant`, role: "assistant", content: contextReply }]);
  };

  const nextAction = assessmentQuery.data?.recommendations?.[0] ?? "Run an AI analysis to get started with insights for this initiative.";

  return (
    <aside className="section-card p-4 ai-side-panel">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-lg font-semibold">AI Product Advisor</h3>
        <span className="badge badge-blue">Live</span>
      </div>

      <AiQuickActions actions={quickActions} onRun={handleQuickAction} />

      <div className="space-y-2 mt-4 max-h-[360px] overflow-y-auto pr-1">
        {messages.map((message) => (
          <AiChatMessage key={message.id} role={message.role} content={message.content} />
        ))}
        {isProcessing && <AiChatMessage role="assistant" content="Analyzing..." />}
      </div>

      <div className="mt-4">
        <AiChatInput onSend={handleSend} />
      </div>

      <div className="mt-4 space-y-2">
        <AiRecommendationCard title="Next best action" text={nextAction} />
      </div>
    </aside>
  );
};
