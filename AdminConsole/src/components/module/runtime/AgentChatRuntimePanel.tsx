"use client";

import { useState, useRef, useEffect } from "react";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard } from "@/components/module/runtime/RuntimeHelpers";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  toolCalls?: string[];
}

export const AgentChatRuntimePanel = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const result = await leanAiApi.agentChat(text, conversationId, history);

      setConversationId(result.conversation_id);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.message, toolCalls: result.tool_calls_made },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Erro: ${err instanceof Error ? err.message : "Falha na comunicacao com o agente."}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setConversationId(undefined);
  };

  return (
    <div className="space-y-4">
      <RuntimeCard title="LeanAI Agent">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs text-textMuted">
            Agente com acesso a: epics, initiatives, knowledge base, resources, metricas e gate policies.
            Usa function calling para consultar dados reais do sistema.
          </p>
          {messages.length > 0 && (
            <button className="text-xs text-red-400 hover:text-red-300" onClick={clearChat}>
              Limpar conversa
            </button>
          )}
        </div>

        {/* Chat messages */}
        <div
          ref={scrollRef}
          className="border border-border rounded-lg p-4 space-y-4 min-h-[300px] max-h-[500px] overflow-y-auto bg-white"
        >
          {messages.length === 0 && (
            <div className="text-center text-textMuted text-sm py-12">
              <p className="font-medium mb-2">Fale com o LeanAI Agent</p>
              <p className="text-xs">Exemplos:</p>
              <div className="flex flex-wrap gap-2 justify-center mt-2">
                {[
                  "Quantos epics temos no sistema?",
                  "Busque na knowledge base sobre Anatel",
                  "Quais recursos LLM estao registrados?",
                  "Me de um overview geral do sistema",
                ].map((q) => (
                  <button
                    key={q}
                    className="text-xs bg-gray-50 border border-border rounded-full px-3 py-1 hover:bg-gray-100"
                    onClick={() => { setInput(q); }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-lg px-4 py-2 ${
                msg.role === "user"
                  ? "bg-[#C4A962] text-white"
                  : "bg-gray-50 border border-border text-gray-800"
              }`}>
                <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
                {msg.toolCalls && msg.toolCalls.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-200">
                    <span className="text-xs text-textMuted">Tools usadas: </span>
                    {msg.toolCalls.map((t, j) => (
                      <span key={j} className="inline-block text-xs bg-blue-50 text-blue-700 rounded px-1.5 py-0.5 mr-1 mt-0.5">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-50 border border-border rounded-lg px-4 py-2 text-sm text-textMuted animate-pulse">
                Pensando...
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="flex gap-2 mt-3">
          <input
            className="form-input flex-1"
            placeholder="Digite sua mensagem..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            disabled={loading}
          />
          <button
            className="btn btn-primary"
            onClick={sendMessage}
            disabled={loading || !input.trim()}
          >
            {loading ? "..." : "Enviar"}
          </button>
        </div>
      </RuntimeCard>

      <RuntimeCard title="MCP Server">
        <div className="text-sm space-y-2">
          <p>O MCP Server esta rodando na porta <code className="bg-gray-100 px-1 rounded">4015</code> (SSE transport).</p>
          <div className="bg-gray-50 border border-border rounded p-3 font-mono text-xs space-y-1">
            <p className="text-textMuted"># Conectar via SSE:</p>
            <p>GET http://72.61.52.70:4015/sse</p>
            <p className="text-textMuted mt-2"># Enviar mensagem JSON-RPC:</p>
            <p>POST http://72.61.52.70:4015/message?sessionId=&lt;id&gt;</p>
            <p className="text-textMuted mt-2"># Listar tools:</p>
            <p>{`{"jsonrpc":"2.0","id":1,"method":"tools/list"}`}</p>
            <p className="text-textMuted mt-2"># Chamar tool:</p>
            <p>{`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"knowledge_search","arguments":{"query":"anatel"}}}`}</p>
          </div>
          <p className="text-xs text-textMuted">
            O MCP Server expoe todas as capabilities, skills e knowledge como tools MCP.
            Pode ser usado por Claude Desktop, IDEs, ou qualquer client MCP compativel.
          </p>
        </div>
      </RuntimeCard>
    </div>
  );
};
