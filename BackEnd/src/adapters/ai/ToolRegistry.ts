/**
 * ToolRegistry - Reads capabilities/skills from DB and converts to OpenAI function_calling tools.
 * Also provides tool execution.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { EmbeddingService } from "./EmbeddingService";

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ToolResult {
  tool_call_id: string;
  role: "tool";
  content: string;
}

export class ToolRegistry {
  private embedding: EmbeddingService;

  constructor(private readonly db: PostgresClient) {
    this.embedding = new EmbeddingService(db);
  }

  /** Build OpenAI-compatible tool definitions from DB capabilities + built-in tools */
  async getToolDefinitions(): Promise<ToolDefinition[]> {
    const tools: ToolDefinition[] = [];

    // Built-in tools
    tools.push(
      {
        type: "function",
        function: {
          name: "knowledge_search",
          description: "Search the knowledge base using semantic similarity. Use this to find relevant documents and information.",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string", description: "The search query" },
              top_k: { type: "number", description: "Number of results (default 5)" },
            },
            required: ["query"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "list_epics",
          description: "List all product epics in the system with their current stage and maturity score.",
          parameters: { type: "object", properties: {} },
        },
      },
      {
        type: "function",
        function: {
          name: "get_epic_details",
          description: "Get detailed information about a specific epic including description, market opportunity, and strategy alignment.",
          parameters: {
            type: "object",
            properties: {
              epic_id: { type: "string", description: "UUID of the epic" },
            },
            required: ["epic_id"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "list_initiatives",
          description: "List all initiatives and their status.",
          parameters: { type: "object", properties: {} },
        },
      },
      {
        type: "function",
        function: {
          name: "list_resources",
          description: "List all registered resources (LLMs, APIs, databases).",
          parameters: { type: "object", properties: {} },
        },
      },
      {
        type: "function",
        function: {
          name: "get_system_metrics",
          description: "Get system-wide metrics: total epics, initiatives, users, knowledge items, etc.",
          parameters: { type: "object", properties: {} },
        },
      },
      {
        type: "function",
        function: {
          name: "list_knowledge_documents",
          description: "List all knowledge documents with their indexing status.",
          parameters: { type: "object", properties: {} },
        },
      },
      {
        type: "function",
        function: {
          name: "list_gate_policies",
          description: "List governance gate policies that control epic progression through workflow stages.",
          parameters: { type: "object", properties: {} },
        },
      },
    );

    // Dynamic tools from DB capabilities
    const { rows: capabilities } = await this.db.query(
      `SELECT name, description, input_schema, output_schema FROM capabilities`,
    );
    for (const cap of capabilities) {
      const safeName = cap.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      const inputSchema = cap.input_schema && Object.keys(cap.input_schema).length > 0
        ? cap.input_schema
        : { type: "object", properties: {} };

      tools.push({
        type: "function",
        function: {
          name: `capability_${safeName}`,
          description: cap.description || `Execute capability: ${cap.name}`,
          parameters: inputSchema,
        },
      });
    }

    // Dynamic tools from DB skills
    const { rows: skills } = await this.db.query(
      `SELECT name, type, description, input_schema, output_schema FROM skills`,
    );
    for (const skill of skills) {
      const safeName = skill.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      const inputSchema = skill.input_schema && Object.keys(skill.input_schema).length > 0
        ? skill.input_schema
        : { type: "object", properties: { input: { type: "string", description: "Input text to process" } }, required: ["input"] };

      tools.push({
        type: "function",
        function: {
          name: `skill_${safeName}`,
          description: `[${skill.type}] ${skill.description || skill.name}`,
          parameters: inputSchema,
        },
      });
    }

    return tools;
  }

  /** Execute a tool call and return the result */
  async executeTool(toolCall: ToolCall): Promise<ToolResult> {
    const name = toolCall.function.name;
    let args: Record<string, unknown> = {};
    try {
      args = JSON.parse(toolCall.function.arguments || "{}");
    } catch {
      return { tool_call_id: toolCall.id, role: "tool", content: JSON.stringify({ error: "Invalid JSON arguments" }) };
    }

    try {
      const result = await this.dispatch(name, args);
      return { tool_call_id: toolCall.id, role: "tool", content: JSON.stringify(result) };
    } catch (err) {
      return { tool_call_id: toolCall.id, role: "tool", content: JSON.stringify({ error: err instanceof Error ? err.message : "Tool execution failed" }) };
    }
  }

  private async dispatch(name: string, args: Record<string, unknown>): Promise<unknown> {
    switch (name) {
      case "knowledge_search": {
        const { IndexingService } = await import("../../application/services/IndexingService");
        const svc = new IndexingService(this.db);
        return svc.search(args.query as string, undefined, (args.top_k as number) ?? 5);
      }

      case "list_epics": {
        const { rows } = await this.db.query(`SELECT id, title, stage, maturity_score, created_at FROM epics ORDER BY created_at DESC`);
        return rows;
      }

      case "get_epic_details": {
        const { rows } = await this.db.query(`SELECT * FROM epics WHERE id = $1`, [args.epic_id]);
        if (rows.length === 0) return { error: "Epic not found" };
        return rows[0];
      }

      case "list_initiatives": {
        const { rows } = await this.db.query(`SELECT id, name, status, created_at FROM initiatives ORDER BY created_at DESC`);
        return rows;
      }

      case "list_resources": {
        const { rows } = await this.db.query(`SELECT id, name, type, base_url, status, llm_provider, llm_model FROM registered_resources ORDER BY created_at DESC`);
        return rows;
      }

      case "get_system_metrics": {
        const results = await Promise.all([
          this.db.query(`SELECT COUNT(*) AS cnt FROM epics`),
          this.db.query(`SELECT COUNT(*) AS cnt FROM initiatives`),
          this.db.query(`SELECT COUNT(*) AS cnt FROM users`),
          this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_items`),
          this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_documents`),
          this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_chunks`),
          this.db.query(`SELECT COUNT(*) AS cnt FROM registered_resources`),
        ]);
        return {
          epics: Number(results[0].rows[0].cnt),
          initiatives: Number(results[1].rows[0].cnt),
          users: Number(results[2].rows[0].cnt),
          knowledgeItems: Number(results[3].rows[0].cnt),
          documents: Number(results[4].rows[0].cnt),
          chunks: Number(results[5].rows[0].cnt),
          resources: Number(results[6].rows[0].cnt),
        };
      }

      case "list_knowledge_documents": {
        const { rows } = await this.db.query(`SELECT id, title, status, chunk_count, source, created_at FROM knowledge_documents ORDER BY created_at DESC`);
        return rows;
      }

      case "list_gate_policies": {
        const { rows } = await this.db.query(`SELECT * FROM gate_policies ORDER BY stage`);
        return rows;
      }

      default: {
        // Handle dynamic capability tools — resolve to skills and return context
        if (name.startsWith("capability_")) {
          const capName = name.replace(/^capability_/, "").replace(/_/g, " ");
          const { rows: capRows } = await this.db.query(
            `SELECT c.id, c.name, c.description, cs.skill_id, s.name AS skill_name, s.type AS skill_type, s.description AS skill_description
             FROM capabilities c
             LEFT JOIN capability_skills cs ON cs.capability_id = c.id
             LEFT JOIN skills s ON s.id = cs.skill_id
             WHERE LOWER(REPLACE(c.name, ' ', '_')) LIKE $1 OR LOWER(REPLACE(REPLACE(c.name, ' ', '_'), 'ã', 'a')) LIKE $1
             ORDER BY cs.execution_order ASC`,
            [`%${capName.replace(/ /g, "_")}%`],
          );
          if (capRows.length > 0) {
            const cap = capRows[0];
            const skills = capRows.filter((r: Record<string, unknown>) => r.skill_id).map((r: Record<string, unknown>) => ({
              name: r.skill_name,
              type: r.skill_type,
              description: r.skill_description,
            }));

            // If an epic_id was passed, get epic context
            let epicContext = null;
            if (args.epic_id) {
              const { rows: epicRows } = await this.db.query(`SELECT * FROM epics WHERE id = $1`, [args.epic_id]);
              if (epicRows.length > 0) epicContext = epicRows[0];
            }

            return {
              capability: cap.name,
              description: cap.description,
              skills,
              epic: epicContext,
              result: `Capability "${cap.name}" resolved with ${skills.length} skill(s): ${skills.map((s: Record<string, unknown>) => `${s.name} (${s.type})`).join(", ") || "no skills mapped"}`,
            };
          }
          return { message: `Capability "${capName}" not found in database.` };
        }

        // Handle dynamic skill tools — get skill info and related data
        if (name.startsWith("skill_")) {
          const skillName = name.replace(/^skill_/, "").replace(/_/g, " ");
          const { rows: skillRows } = await this.db.query(
            `SELECT id, name, type, description, input_schema, output_schema, policies
             FROM skills
             WHERE LOWER(REPLACE(name, ' ', '_')) LIKE $1
             LIMIT 1`,
            [`%${skillName.replace(/ /g, "_")}%`],
          );
          if (skillRows.length > 0) {
            const skill = skillRows[0];
            return {
              skill: skill.name,
              type: skill.type,
              description: skill.description,
              policies: skill.policies,
              result: `Skill "${skill.name}" (${skill.type}): ${skill.description}`,
            };
          }
          return { message: `Skill "${skillName}" not found in database.` };
        }

        return { error: `Unknown tool: ${name}` };
      }
    }
  }
}
