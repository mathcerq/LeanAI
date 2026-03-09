/**
 * MCP Server - Model Context Protocol server over SSE transport.
 * Exposes LeanAI capabilities, skills, and knowledge as MCP tools.
 *
 * Protocol: JSON-RPC 2.0 over SSE (Server-Sent Events)
 * Spec: https://modelcontextprotocol.io
 */

import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { ToolRegistry, ToolCall } from "../ai/ToolRegistry";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

interface SseClient {
  id: string;
  res: ServerResponse;
}

export class McpServer {
  private toolRegistry: ToolRegistry;
  private clients: Map<string, SseClient> = new Map();

  constructor(private readonly db: PostgresClient) {
    this.toolRegistry = new ToolRegistry(db);
  }

  /** Start the MCP SSE server */
  start(port: number): void {
    const server = createServer(async (req, res) => {
      // CORS
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");

      if (req.method === "OPTIONS") {
        res.statusCode = 204;
        res.end();
        return;
      }

      const url = new URL(req.url ?? "/", "http://localhost");

      // SSE endpoint - client connects here
      if (req.method === "GET" && url.pathname === "/sse") {
        return this.handleSseConnect(req, res);
      }

      // JSON-RPC message endpoint
      if (req.method === "POST" && url.pathname === "/message") {
        return this.handleMessage(req, res);
      }

      // Health check
      if (req.method === "GET" && url.pathname === "/health") {
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ status: "ok", protocol: "mcp", transport: "sse", clients: this.clients.size }));
        return;
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ error: "not found" }));
    });

    server.listen(port, () => {
      console.log(JSON.stringify({ level: "info", message: "mcp_server_started", port, transport: "sse" }));
    });
  }

  /** Handle SSE connection */
  private handleSseConnect(_req: IncomingMessage, res: ServerResponse): void {
    const clientId = randomUUID();

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    // Send endpoint info
    this.sendSseEvent(res, "endpoint", `/message?sessionId=${clientId}`);

    const client: SseClient = { id: clientId, res };
    this.clients.set(clientId, client);

    res.on("close", () => {
      this.clients.delete(clientId);
    });
  }

  /** Handle incoming JSON-RPC message */
  private async handleMessage(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const sessionId = url.searchParams.get("sessionId");

    const body = await this.readBody(req);
    let rpcRequest: JsonRpcRequest;

    try {
      rpcRequest = JSON.parse(body) as JsonRpcRequest;
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid JSON" }));
      return;
    }

    const response = await this.handleRpcRequest(rpcRequest);

    // Send response via SSE if client connected
    if (sessionId) {
      const client = this.clients.get(sessionId);
      if (client) {
        this.sendSseEvent(client.res, "message", JSON.stringify(response));
      }
    }

    // Also respond directly
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(response));
  }

  /** Route JSON-RPC methods */
  private async handleRpcRequest(req: JsonRpcRequest): Promise<JsonRpcResponse> {
    const id = req.id ?? null;

    try {
      switch (req.method) {
        case "initialize":
          return this.handleInitialize(id, req.params);

        case "tools/list":
          return this.handleToolsList(id);

        case "tools/call":
          return this.handleToolsCall(id, req.params);

        case "resources/list":
          return this.handleResourcesList(id);

        case "resources/read":
          return this.handleResourcesRead(id, req.params);

        case "prompts/list":
          return this.handlePromptsList(id);

        case "prompts/get":
          return this.handlePromptsGet(id, req.params);

        case "ping":
          return { jsonrpc: "2.0", id, result: {} };

        default:
          return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${req.method}` } };
      }
    } catch (err) {
      return { jsonrpc: "2.0", id, error: { code: -32000, message: err instanceof Error ? err.message : "Internal error" } };
    }
  }

  // ── MCP Protocol Handlers ──

  private handleInitialize(id: string | number | null, params?: Record<string, unknown>): JsonRpcResponse {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: {
          tools: { listChanged: true },
          resources: { subscribe: false, listChanged: true },
          prompts: { listChanged: true },
        },
        serverInfo: {
          name: "leanai-mcp-server",
          version: "1.0.0",
        },
      },
    };
  }

  private async handleToolsList(id: string | number | null): Promise<JsonRpcResponse> {
    const toolDefs = await this.toolRegistry.getToolDefinitions();

    const mcpTools = toolDefs.map((t) => ({
      name: t.function.name,
      description: t.function.description,
      inputSchema: t.function.parameters,
    }));

    return { jsonrpc: "2.0", id, result: { tools: mcpTools } };
  }

  private async handleToolsCall(id: string | number | null, params?: Record<string, unknown>): Promise<JsonRpcResponse> {
    const toolName = params?.name as string;
    const toolArgs = params?.arguments as Record<string, unknown> ?? {};

    if (!toolName) {
      return { jsonrpc: "2.0", id, error: { code: -32602, message: "Missing tool name" } };
    }

    const toolCall: ToolCall = {
      id: randomUUID(),
      type: "function",
      function: { name: toolName, arguments: JSON.stringify(toolArgs) },
    };

    const result = await this.toolRegistry.executeTool(toolCall);
    let content: unknown;
    try {
      content = JSON.parse(result.content);
    } catch {
      content = result.content;
    }

    return {
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: typeof content === "string" ? content : JSON.stringify(content, null, 2) }],
      },
    };
  }

  private async handleResourcesList(id: string | number | null): Promise<JsonRpcResponse> {
    const { rows: docs } = await this.db.query(
      `SELECT id, title, status FROM knowledge_documents WHERE status = 'INDEXED' ORDER BY created_at DESC`,
    );

    const resources = docs.map((d: any) => ({
      uri: `leanai://knowledge/${d.id}`,
      name: d.title,
      description: `Knowledge document: ${d.title}`,
      mimeType: "text/plain",
    }));

    // Add system resources
    resources.unshift(
      { uri: "leanai://system/metrics", name: "System Metrics", description: "Current system metrics and counts", mimeType: "application/json" },
      { uri: "leanai://system/epics", name: "All Epics", description: "List of all product epics", mimeType: "application/json" },
    );

    return { jsonrpc: "2.0", id, result: { resources } };
  }

  private async handleResourcesRead(id: string | number | null, params?: Record<string, unknown>): Promise<JsonRpcResponse> {
    const uri = params?.uri as string;
    if (!uri) return { jsonrpc: "2.0", id, error: { code: -32602, message: "Missing uri" } };

    if (uri === "leanai://system/metrics") {
      const results = await Promise.all([
        this.db.query(`SELECT COUNT(*) AS cnt FROM epics`),
        this.db.query(`SELECT COUNT(*) AS cnt FROM initiatives`),
        this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_documents`),
        this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_chunks`),
      ]);
      const text = JSON.stringify({
        epics: Number(results[0].rows[0].cnt),
        initiatives: Number(results[1].rows[0].cnt),
        documents: Number(results[2].rows[0].cnt),
        chunks: Number(results[3].rows[0].cnt),
      }, null, 2);
      return { jsonrpc: "2.0", id, result: { contents: [{ uri, mimeType: "application/json", text }] } };
    }

    if (uri === "leanai://system/epics") {
      const { rows } = await this.db.query(`SELECT id, title, stage, maturity_score FROM epics ORDER BY created_at DESC`);
      return { jsonrpc: "2.0", id, result: { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(rows, null, 2) }] } };
    }

    const docMatch = uri.match(/^leanai:\/\/knowledge\/(.+)$/);
    if (docMatch) {
      const { rows } = await this.db.query(`SELECT title, content_text FROM knowledge_documents WHERE id = $1`, [docMatch[1]]);
      if (rows.length === 0) return { jsonrpc: "2.0", id, error: { code: -32602, message: "Document not found" } };
      return { jsonrpc: "2.0", id, result: { contents: [{ uri, mimeType: "text/plain", text: rows[0].content_text ?? rows[0].title }] } };
    }

    return { jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown resource: ${uri}` } };
  }

  private handlePromptsList(id: string | number | null): JsonRpcResponse {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        prompts: [
          {
            name: "analyze-epic",
            description: "Analyze a product epic for governance, risk, and strategic alignment",
            arguments: [{ name: "epic_id", description: "UUID of the epic to analyze", required: true }],
          },
          {
            name: "knowledge-qa",
            description: "Answer questions using the knowledge base",
            arguments: [{ name: "question", description: "The question to answer", required: true }],
          },
          {
            name: "system-overview",
            description: "Get a comprehensive overview of the LeanAI platform state",
            arguments: [],
          },
        ],
      },
    };
  }

  private async handlePromptsGet(id: string | number | null, params?: Record<string, unknown>): Promise<JsonRpcResponse> {
    const name = params?.name as string;
    const args = params?.arguments as Record<string, string> ?? {};

    switch (name) {
      case "analyze-epic":
        return {
          jsonrpc: "2.0", id,
          result: {
            messages: [
              { role: "user", content: { type: "text", text: `Please analyze epic ${args.epic_id}. Use the get_epic_details tool to fetch its data, then provide a governance assessment covering: regulatory compliance, financial viability, strategic alignment, market risk, and recommendations.` } },
            ],
          },
        };

      case "knowledge-qa":
        return {
          jsonrpc: "2.0", id,
          result: {
            messages: [
              { role: "user", content: { type: "text", text: `Using the knowledge_search tool, find relevant information to answer this question: "${args.question}". Cite the specific documents you found.` } },
            ],
          },
        };

      case "system-overview":
        return {
          jsonrpc: "2.0", id,
          result: {
            messages: [
              { role: "user", content: { type: "text", text: "Give me a comprehensive overview of the LeanAI platform. Use get_system_metrics, list_epics, list_initiatives, and list_resources to gather data, then summarize the current state." } },
            ],
          },
        };

      default:
        return { jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown prompt: ${name}` } };
    }
  }

  // ── Helpers ──

  private sendSseEvent(res: ServerResponse, event: string, data: string): void {
    res.write(`event: ${event}\ndata: ${data}\n\n`);
  }

  private readBody(req: IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error", reject);
    });
  }
}
