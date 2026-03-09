/**
 * LlmUsageLogger - logs every LLM API call to llm_usage_logs with token counts and cost.
 * Reads pricing from llm_pricing_config to calculate cost_usd automatically.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { randomUUID } from "node:crypto";

export interface LlmUsageEntry {
  feature: string;
  model: string;
  provider?: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  epicId?: string;
  documentId?: string;
  metadata?: Record<string, unknown>;
}

export class LlmUsageLogger {
  private pricingCache: Map<string, { input: number; output: number }> = new Map();
  private cacheLoadedAt = 0;
  private static CACHE_TTL_MS = 60_000;

  constructor(private readonly db: PostgresClient) {}

  private async loadPricing(): Promise<void> {
    if (Date.now() - this.cacheLoadedAt < LlmUsageLogger.CACHE_TTL_MS && this.pricingCache.size > 0) return;
    try {
      const { rows } = await this.db.query(
        `SELECT model_name, input_cost_per_1k, output_cost_per_1k FROM llm_pricing_config WHERE is_active = true`,
      );
      this.pricingCache.clear();
      for (const r of rows) {
        this.pricingCache.set(r.model_name as string, {
          input: Number(r.input_cost_per_1k),
          output: Number(r.output_cost_per_1k),
        });
      }
      this.cacheLoadedAt = Date.now();
    } catch {
      // table may not exist yet
    }
  }

  async log(entry: LlmUsageEntry): Promise<void> {
    try {
      await this.loadPricing();
      const pricing = this.pricingCache.get(entry.model);
      const costUsd = pricing
        ? (entry.promptTokens / 1000) * pricing.input + (entry.completionTokens / 1000) * pricing.output
        : 0;

      await this.db.query(
        `INSERT INTO llm_usage_logs (id, feature, model, provider, prompt_tokens, completion_tokens, total_tokens, cost_usd, epic_id, document_id, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          randomUUID(),
          entry.feature,
          entry.model,
          entry.provider ?? "OpenAI",
          entry.promptTokens,
          entry.completionTokens,
          entry.totalTokens,
          costUsd,
          entry.epicId ?? null,
          entry.documentId ?? null,
          JSON.stringify(entry.metadata ?? {}),
        ],
      );
    } catch {
      // non-critical: don't break the main flow if logging fails
    }
  }
}
