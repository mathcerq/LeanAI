/**
 * AgentService - LLM agent with function calling loop.
 * Reads OpenAI API key from registered_resources, uses ToolRegistry for tool execution.
 */

import { randomUUID } from "node:crypto";
import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { ToolRegistry, ToolCall } from "./ToolRegistry";
import { LlmUsageLogger } from "./LlmUsageLogger";

interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AgentResponse {
  message: string;
  conversation_id: string;
  tool_calls_made: string[];
}

const MAX_TOOL_ROUNDS = 8;

export class AgentService {
  private toolRegistry: ToolRegistry;
  private usageLogger: LlmUsageLogger;

  constructor(private readonly db: PostgresClient) {
    this.toolRegistry = new ToolRegistry(db);
    this.usageLogger = new LlmUsageLogger(db);
  }

  /** Get OpenAI API key from registered resources */
  private async getOpenAiConfig(): Promise<{ apiKey: string; baseUrl: string; model: string }> {
    const { rows } = await this.db.query(
      `SELECT auth_config, connection_config, llm_model FROM registered_resources
       WHERE type = 'LLM' AND llm_provider = 'OpenAI' AND status = 'ACTIVE' LIMIT 1`,
    );
    if (rows.length === 0) throw new Error("No active OpenAI resource. Register one in AI Platform > Resources.");

    const token = rows[0].auth_config?.token ?? rows[0].auth_config?.api_key;
    if (!token) throw new Error("OpenAI resource has no API key.");

    return {
      apiKey: token as string,
      baseUrl: (rows[0].connection_config?.baseURL as string) ?? "https://api.openai.com/v1",
      model: (rows[0].llm_model as string) ?? "gpt-4o",
    };
  }

  /** Load system prompt from DB (falls back to default) */
  private async getSystemPrompt(name = "ai_advisor"): Promise<string> {
    try {
      const { rows } = await this.db.query(
        `SELECT prompt FROM system_prompts WHERE name = $1 AND is_active = true LIMIT 1`,
        [name],
      );
      if (rows.length > 0) return rows[0].prompt as string;
    } catch { /* table may not exist yet */ }
    return `You are LeanAI Assistant, an AI agent for the LeanAI Product Governance platform.
You help users manage product epics, initiatives, knowledge documents, resources, and governance policies.
You have access to tools that let you query the system. Use them to answer questions accurately.
Always prefer using tools over guessing. When the user asks about data, use the relevant tool first.
Respond in the same language the user writes in. Be concise and helpful.`;
  }

  /** Load previous conversation messages from DB */
  private async loadConversationHistory(conversationId: string): Promise<ConversationMessage[]> {
    try {
      const { rows } = await this.db.query(
        `SELECT role, content FROM conversation_messages WHERE conversation_id = $1 AND role IN ('user','assistant') ORDER BY created_at`,
        [conversationId],
      );
      return rows.map((r) => ({ role: r.role as "user" | "assistant", content: r.content as string }));
    } catch { return []; }
  }

  /** Persist a conversation message */
  private async saveMessage(
    conversationId: string,
    role: "user" | "assistant",
    content: string,
    epicId?: string,
    userId?: string,
    toolCalls: string[] = [],
  ): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO conversation_messages (conversation_id, epic_id, user_id, role, content, tool_calls, memory_type)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [conversationId, epicId ?? null, userId ?? null, role, content, toolCalls, role === "assistant" ? "summary" : "event"],
      );
    } catch { /* non-blocking */ }
  }

  /** Run agent with function calling loop */
  async chat(
    userMessage: string,
    conversationId?: string,
    history?: ConversationMessage[],
    epicId?: string,
    userId?: string,
  ): Promise<AgentResponse> {
    const config = await this.getOpenAiConfig();
    const tools = await this.toolRegistry.getToolDefinitions();
    const convId = conversationId ?? randomUUID();
    const toolCallsMade: string[] = [];

    const systemPrompt = await this.getSystemPrompt();

    const messages: Message[] = [
      { role: "system", content: systemPrompt },
    ];

    // Load persisted history for existing conversations
    if (conversationId) {
      const persisted = await this.loadConversationHistory(conversationId);
      for (const msg of persisted) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    // Add any additional in-memory history
    if (history) {
      for (const msg of history) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    messages.push({ role: "user", content: userMessage });

    // Persist user message
    await this.saveMessage(convId, "user", userMessage, epicId, userId);

    // Function calling loop
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          tools: tools.length > 0 ? tools : undefined,
          tool_choice: "auto",
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenAI API error (${response.status}): ${err}`);
      }

      const data = (await response.json()) as {
        choices: Array<{
          message: {
            role: string;
            content?: string | null;
            tool_calls?: ToolCall[];
          };
          finish_reason: string;
        }>;
        usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
      };

      // Log token usage
      if (data.usage) {
        this.usageLogger.log({
          feature: "agent_chat",
          model: config.model,
          promptTokens: data.usage.prompt_tokens,
          completionTokens: data.usage.completion_tokens,
          totalTokens: data.usage.total_tokens,
        });
      }

      const choice = data.choices[0];
      if (!choice) throw new Error("No response from OpenAI");

      const assistantMsg = choice.message;

      // If no tool calls, we're done
      if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
        const finalMsg = assistantMsg.content ?? "No response generated.";
        await this.saveMessage(convId, "assistant", finalMsg, epicId, undefined, toolCallsMade);
        return {
          message: finalMsg,
          conversation_id: convId,
          tool_calls_made: toolCallsMade,
        };
      }

      // Add assistant message with tool calls
      messages.push({
        role: "assistant",
        content: assistantMsg.content,
        tool_calls: assistantMsg.tool_calls,
      });

      // Execute all tool calls in parallel
      const toolResults = await Promise.all(
        assistantMsg.tool_calls.map(async (tc) => {
          toolCallsMade.push(tc.function.name);
          return this.toolRegistry.executeTool(tc);
        }),
      );

      // Add tool results to messages
      for (const result of toolResults) {
        messages.push(result as Message);
      }

      // Continue loop for next LLM response
    }

    // If we exhausted rounds, return last assistant content
    const exhaustedMsg = "I've used the maximum number of tool calls. Please try a more specific question.";
    await this.saveMessage(convId, "assistant", exhaustedMsg, epicId, undefined, toolCallsMade);
    return {
      message: exhaustedMsg,
      conversation_id: convId,
      tool_calls_made: toolCallsMade,
    };
  }
}
