/**
 * TaskPlanner - Transforms user goals into execution plans.
 * Uses LLM to decompose goals into concrete steps that reference
 * available capabilities and skills from the registry.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import type { PlanDefinition, PlanStep } from "../../domain/agent/types";

interface AvailableTool {
  name: string;
  description: string;
  type: "builtin" | "capability" | "skill";
}

export class TaskPlanner {
  constructor(private readonly db: PostgresClient) {}

  /** Get all available tools (built-in + dynamic) for planning context */
  async getAvailableTools(): Promise<AvailableTool[]> {
    const tools: AvailableTool[] = [
      { name: "knowledge_search", description: "Search knowledge base using semantic similarity", type: "builtin" },
      { name: "list_epics", description: "List all product epics", type: "builtin" },
      { name: "get_epic_details", description: "Get detailed epic info by ID", type: "builtin" },
      { name: "list_initiatives", description: "List all initiatives", type: "builtin" },
      { name: "list_resources", description: "List registered resources", type: "builtin" },
      { name: "get_system_metrics", description: "Get system-wide metrics", type: "builtin" },
      { name: "list_knowledge_documents", description: "List knowledge documents", type: "builtin" },
      { name: "list_gate_policies", description: "List governance gate policies", type: "builtin" },
    ];

    const { rows: capabilities } = await this.db.query(`SELECT name, description FROM capabilities`);
    for (const cap of capabilities) {
      const safeName = cap.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      tools.push({ name: `capability_${safeName}`, description: cap.description || cap.name, type: "capability" });
    }

    const { rows: skills } = await this.db.query(`SELECT name, type, description FROM skills`);
    for (const skill of skills) {
      const safeName = skill.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      tools.push({ name: `skill_${safeName}`, description: `[${skill.type}] ${skill.description || skill.name}`, type: "skill" });
    }

    return tools;
  }

  /**
   * Plan execution steps for a goal using LLM.
   * Falls back to simple heuristic planning if LLM is unavailable.
   */
  async plan(goal: string, context: Record<string, unknown> = {}): Promise<PlanDefinition> {
    const tools = await this.getAvailableTools();

    // Try LLM-based planning
    try {
      return await this.llmPlan(goal, context, tools);
    } catch {
      // Fallback to heuristic planning
      return this.heuristicPlan(goal, tools);
    }
  }

  private async llmPlan(
    goal: string,
    context: Record<string, unknown>,
    tools: AvailableTool[],
  ): Promise<PlanDefinition> {
    const { rows } = await this.db.query(
      `SELECT auth_config, connection_config, llm_model FROM registered_resources
       WHERE type = 'LLM' AND llm_provider = 'OpenAI' AND status = 'ACTIVE' LIMIT 1`,
    );
    if (rows.length === 0) throw new Error("No LLM available");

    const token = rows[0].auth_config?.token ?? rows[0].auth_config?.api_key;
    if (!token) throw new Error("No API key");
    const baseUrl = (rows[0].connection_config?.baseURL as string) ?? "https://api.openai.com/v1";
    const model = (rows[0].llm_model as string) ?? "gpt-4o";

    const toolList = tools.map((t) => `- ${t.name}: ${t.description} (${t.type})`).join("\n");

    const systemPrompt = `You are a task planner for the LeanAI Product Governance platform.
Given a user goal, decompose it into concrete steps using the available tools.

Available tools:
${toolList}

Respond ONLY with valid JSON in this format:
{
  "steps": [
    { "tool": "tool_name", "args": { ... }, "description": "what this step does" }
  ],
  "strategy": "sequential" or "parallel"
}

Context: ${JSON.stringify(context)}`;

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: goal },
        ],
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) throw new Error(`LLM error: ${response.status}`);
    const data = await response.json() as { choices: Array<{ message: { content?: string } }> };
    const content = data.choices[0]?.message?.content;
    if (!content) throw new Error("Empty LLM response");

    const parsed = JSON.parse(content) as { steps?: PlanStep[]; strategy?: string };
    return {
      steps: parsed.steps ?? [],
      strategy: parsed.strategy === "parallel" ? "parallel" : "sequential",
    };
  }

  /** Heuristic fallback: match goal keywords to available tools */
  private heuristicPlan(goal: string, tools: AvailableTool[]): PlanDefinition {
    const lower = goal.toLowerCase();
    const steps: PlanStep[] = [];

    // Knowledge-related goals
    if (lower.includes("knowledge") || lower.includes("search") || lower.includes("document")) {
      steps.push({ tool: "knowledge_search", args: { query: goal, top_k: 5 }, description: "Search knowledge base" });
    }

    // Epic-related goals
    if (lower.includes("epic") || lower.includes("initiative") || lower.includes("product")) {
      steps.push({ tool: "list_epics", args: {}, description: "List current epics" });
    }

    // Metrics/analytics goals
    if (lower.includes("metric") || lower.includes("analytic") || lower.includes("status") || lower.includes("overview")) {
      steps.push({ tool: "get_system_metrics", args: {}, description: "Get system metrics" });
    }

    // Governance goals
    if (lower.includes("governance") || lower.includes("policy") || lower.includes("gate")) {
      steps.push({ tool: "list_gate_policies", args: {}, description: "List gate policies" });
    }

    // If no heuristic matches, use knowledge search as default
    if (steps.length === 0) {
      steps.push({ tool: "knowledge_search", args: { query: goal, top_k: 5 }, description: "Search knowledge base for relevant info" });
      steps.push({ tool: "get_system_metrics", args: {}, description: "Get system overview" });
    }

    // Add relevant dynamic tools (capabilities/skills), avoiding duplicates
    const addedTools = new Set(steps.map((s) => s.tool));
    for (const t of tools) {
      if ((t.type === "skill" || t.type === "capability") && !addedTools.has(t.name)) {
        const desc = t.description.toLowerCase();
        if (lower.split(/\s+/).some((w) => w.length > 3 && desc.includes(w))) {
          steps.push({ tool: t.name, args: { input: goal }, description: `Execute ${t.name}` });
          addedTools.add(t.name);
        }
      }
    }

    return { steps, strategy: "sequential" };
  }
}
