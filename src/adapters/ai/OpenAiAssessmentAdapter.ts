import { Epic } from "../../domain/epic/types";
import { AiAssessmentPort } from "../../ports/integrations";

interface OpenAiAssessmentAdapterOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export class OpenAiAssessmentAdapter implements AiAssessmentPort {
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly options: OpenAiAssessmentAdapterOptions) {
    this.model = options.model ?? "gpt-4.1-mini";
    this.baseUrl = (options.baseUrl ?? "https://api.openai.com").replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? 20000;
  }

  async runAssessment(epic: Epic) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.options.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                "You are an AI governance analyst. Return strict JSON only with keys: score, summary, recommendations, findings.",
            },
            {
              role: "user",
              content: JSON.stringify({
                epic: {
                  title: epic.title,
                  description: epic.description,
                  marketOpportunity: epic.marketOpportunity,
                  customerProblem: epic.customerProblem,
                  strategyAlignment: epic.strategyAlignment,
                },
                requirements: {
                  score: "number between 0 and 100",
                  recommendations: "array of strings",
                  findings:
                    "array of objects {domain: REGULATORY|FINANCIAL|RISK|MARKET|STRATEGY, finding: string, severity: LOW|MEDIUM|HIGH|CRITICAL}",
                },
              }),
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`openai request failed with status ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("openai response content is empty");

      const parsed = JSON.parse(content) as {
        score?: number;
        summary?: string;
        recommendations?: string[];
        findings?: Array<{
          domain: "REGULATORY" | "FINANCIAL" | "RISK" | "MARKET" | "STRATEGY";
          finding: string;
          severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
        }>;
      };

      return {
        score: typeof parsed.score === "number" ? parsed.score : 0,
        summary: parsed.summary ?? "AI assessment completed",
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        findings: Array.isArray(parsed.findings) ? parsed.findings : [],
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
