/**
 * EmbeddingService - calls OpenAI Embeddings API to generate vector embeddings.
 * Reads API key from registered_resources table (OpenAI resource).
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { LlmUsageLogger } from "./LlmUsageLogger";

export interface EmbeddingResult {
  text: string;
  embedding: number[];
  tokenCount: number;
}

export class EmbeddingService {
  private apiKey: string | null = null;
  private baseUrl = "https://api.openai.com/v1";
  private model = "text-embedding-3-small";
  private usageLogger: LlmUsageLogger;

  constructor(private readonly db: PostgresClient) {
    this.usageLogger = new LlmUsageLogger(db);
  }

  /** Load OpenAI API key from registered_resources */
  private async ensureApiKey(): Promise<string> {
    if (this.apiKey) return this.apiKey;

    const { rows } = await this.db.query(
      `SELECT auth_config, base_url, connection_config FROM registered_resources
       WHERE type = 'LLM' AND llm_provider = 'OpenAI' AND status = 'ACTIVE'
       LIMIT 1`,
    );

    if (rows.length === 0) {
      throw new Error("No active OpenAI resource found. Register an OpenAI resource first.");
    }

    const authConfig = rows[0].auth_config;
    const connConfig = rows[0].connection_config;

    const token = authConfig?.token ?? authConfig?.api_key;
    if (!token) throw new Error("OpenAI resource has no API key configured.");

    this.apiKey = token as string;
    if (connConfig?.baseURL) this.baseUrl = connConfig.baseURL as string;

    return this.apiKey;
  }

  /** Split text into chunks of approximately `chunkSize` tokens (rough: 1 token ≈ 4 chars) */
  splitIntoChunks(text: string, chunkSize: number = 500, overlap: number = 50): string[] {
    const charSize = chunkSize * 4;
    const charOverlap = overlap * 4;
    const chunks: string[] = [];

    // Split by paragraphs first, then merge into chunks
    const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);

    let current = "";
    for (const para of paragraphs) {
      if (current.length + para.length > charSize && current.length > 0) {
        chunks.push(current.trim());
        // Keep overlap from end of previous chunk
        current = current.slice(-charOverlap) + "\n\n" + para;
      } else {
        current = current ? current + "\n\n" + para : para;
      }
    }
    if (current.trim()) chunks.push(current.trim());

    // If no paragraph breaks, split by sentences
    if (chunks.length === 0 && text.trim().length > 0) {
      let pos = 0;
      while (pos < text.length) {
        chunks.push(text.slice(pos, pos + charSize).trim());
        pos += charSize - charOverlap;
      }
    }

    return chunks;
  }

  /** Generate embeddings for an array of texts via OpenAI API */
  async embed(texts: string[]): Promise<EmbeddingResult[]> {
    const apiKey = await this.ensureApiKey();

    // OpenAI supports batches up to 2048 inputs
    const batchSize = 100;
    const results: EmbeddingResult[] = [];

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);

      const response = await fetch(`${this.baseUrl}/embeddings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          input: batch,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenAI Embeddings API error (${response.status}): ${err}`);
      }

      const data = (await response.json()) as {
        data: Array<{ embedding: number[]; index: number }>;
        usage: { prompt_tokens: number; total_tokens: number };
      };

      const tokensPerInput = Math.ceil(data.usage.prompt_tokens / batch.length);

      // Log to global usage table
      this.usageLogger.log({
        feature: "embedding",
        model: this.model,
        promptTokens: data.usage.prompt_tokens,
        completionTokens: 0,
        totalTokens: data.usage.total_tokens,
      });

      for (const item of data.data) {
        results.push({
          text: batch[item.index],
          embedding: item.embedding,
          tokenCount: tokensPerInput,
        });
      }
    }

    return results;
  }

  /** Compute cosine similarity between two embedding vectors */
  static cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
