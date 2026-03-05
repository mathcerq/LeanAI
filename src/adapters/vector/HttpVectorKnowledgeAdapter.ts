import { VectorKnowledgePort } from "../../ports/integrations";

interface HttpVectorKnowledgeAdapterOptions {
  endpoint: string;
  apiKey?: string;
  timeoutMs?: number;
}

export class HttpVectorKnowledgeAdapter implements VectorKnowledgePort {
  private readonly timeoutMs: number;

  constructor(private readonly options: HttpVectorKnowledgeAdapterOptions) {
    this.timeoutMs = options.timeoutMs ?? 10000;
  }

  async upsertKnowledgeItem(input: {
    id: string;
    title: string;
    content: string;
    source?: string;
  }): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      if (this.options.apiKey) headers.authorization = `Bearer ${this.options.apiKey}`;

      const response = await fetch(this.options.endpoint, {
        method: "POST",
        signal: controller.signal,
        headers,
        body: JSON.stringify({
          id: input.id,
          text: `${input.title}\n\n${input.content}`,
          metadata: {
            title: input.title,
            source: input.source,
          },
        }),
      });
      if (!response.ok) {
        throw new Error(`vector upsert failed with status ${response.status}`);
      }
    } finally {
      clearTimeout(timeout);
    }
  }
}
