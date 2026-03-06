"use client";

import { useState } from "react";
import { AiChatInput } from "@/components/ai/AiChatInput";
import { AiChatMessage } from "@/components/ai/AiChatMessage";
import { AiQuickActions } from "@/components/ai/AiQuickActions";
import { AiRecommendationCard } from "@/components/ai/AiRecommendationCard";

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

const assistantReplies: Record<string, string> = {
  "Assess market viability": "Market viability is moderate-high. Consider refining target segment assumptions.",
  "Evaluate regulatory risks": "Regulatory exposure is medium. Add explicit controls for data consent and telecom compliance.",
  "Generate business case": "A draft business case is ready with revenue, margin, and payback assumptions.",
  "Compare with similar initiatives": "Two similar initiatives showed stronger outcomes when pricing bundles were tested earlier.",
};

export const AiAdvisorPanel = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "m1", role: "assistant", content: "Hello! I can help you analyze and improve this initiative." },
  ]);

  const pushAssistantReply = (text: string) => {
    setMessages((prev) => [
      ...prev,
      { id: `m-${Date.now()}-assistant`, role: "assistant", content: text },
    ]);
  };

  const handleQuickAction = (action: string) => {
    setMessages((prev) => [...prev, { id: `m-${Date.now()}-user`, role: "user", content: action }]);
    pushAssistantReply(assistantReplies[action] ?? "I generated a contextual recommendation for this action.");
  };

  const handleSend = (message: string) => {
    setMessages((prev) => [...prev, { id: `m-${Date.now()}-user`, role: "user", content: message }]);
    pushAssistantReply("Understood. I will use the initiative context and provide next-step recommendations.");
  };

  return (
    <aside className="section-card p-4 ai-side-panel">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-lg font-semibold">AI Product Advisor</h3>
        <span className="badge badge-blue">Beta</span>
      </div>

      <AiQuickActions actions={quickActions} onRun={handleQuickAction} />

      <div className="space-y-2 mt-4 max-h-[360px] overflow-y-auto pr-1">
        {messages.map((message) => (
          <AiChatMessage key={message.id} role={message.role} content={message.content} />
        ))}
      </div>

      <div className="mt-4">
        <AiChatInput onSend={handleSend} />
      </div>

      <div className="mt-4 space-y-2">
        <AiRecommendationCard title="Next best action" text="Complete competitor evidence and rerun AI analysis before governance submission." />
      </div>
    </aside>
  );
};
