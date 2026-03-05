import { AiAssessmentPort } from "../../ports/integrations";
import { Epic } from "../../domain/epic/types";

type DomainResult = {
  domain: "REGULATORY" | "FINANCIAL" | "RISK" | "MARKET" | "STRATEGY";
  score: number;
  finding: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  recommendation: string;
};

const normalize = (value?: string): string => (value ?? "").toLowerCase();

const analyzeRegulatory = (epic: Epic): DomainResult => {
  const text = normalize(epic.description);
  const isSensitive = /finance|telecom|health|insurance|bank/.test(text);
  return {
    domain: "REGULATORY",
    score: isSensitive ? 62 : 78,
    finding: isSensitive
      ? "Sensitive sector detected and compliance review is recommended."
      : "No critical regulatory blockers were identified at intake.",
    severity: isSensitive ? "MEDIUM" : "LOW",
    recommendation: "Validate applicable regulations and assign compliance owner before governance.",
  };
};

const analyzeFinancial = (epic: Epic): DomainResult => {
  const hasOpportunity = normalize(epic.marketOpportunity).length > 20;
  return {
    domain: "FINANCIAL",
    score: hasOpportunity ? 74 : 58,
    finding: hasOpportunity
      ? "Market opportunity has enough detail for initial business assumptions."
      : "Financial assumptions are incomplete for reliable projection.",
    severity: hasOpportunity ? "LOW" : "MEDIUM",
    recommendation: "Add baseline revenue/cost assumptions and sensitivity scenarios.",
  };
};

const analyzeRisk = (epic: Epic): DomainResult => {
  const hasProblem = normalize(epic.customerProblem).length > 20;
  return {
    domain: "RISK",
    score: hasProblem ? 71 : 55,
    finding: hasProblem
      ? "Customer problem is reasonably described with manageable delivery risk."
      : "Problem statement lacks depth and increases execution uncertainty.",
    severity: hasProblem ? "LOW" : "HIGH",
    recommendation: "Refine risk register with delivery, adoption and operational risks.",
  };
};

const analyzeMarket = (epic: Epic): DomainResult => {
  const hasMarket = normalize(epic.marketOpportunity).length > 30;
  return {
    domain: "MARKET",
    score: hasMarket ? 76 : 60,
    finding: hasMarket
      ? "Market context is present and can support benchmarking."
      : "Market context is shallow and weakens positioning confidence.",
    severity: hasMarket ? "LOW" : "MEDIUM",
    recommendation: "Attach benchmark references and competitor evidence in business case.",
  };
};

const analyzeStrategy = (epic: Epic): DomainResult => {
  const hasAlignment = normalize(epic.strategyAlignment).length > 20;
  return {
    domain: "STRATEGY",
    score: hasAlignment ? 79 : 57,
    finding: hasAlignment
      ? "Strategic alignment is explicit and supports portfolio prioritization."
      : "Strategic alignment is unclear for portfolio-level decisioning.",
    severity: hasAlignment ? "LOW" : "HIGH",
    recommendation: "Link initiative to OKRs and strategic themes before executive decision.",
  };
};

export class MockAiAssessmentAdapter implements AiAssessmentPort {
  async runAssessment(epic: Epic) {
    const modules: DomainResult[] = [
      analyzeRegulatory(epic),
      analyzeFinancial(epic),
      analyzeRisk(epic),
      analyzeMarket(epic),
      analyzeStrategy(epic),
    ];
    const score = Number((modules.reduce((acc, item) => acc + item.score, 0) / modules.length).toFixed(2));

    return {
      score,
      summary: "Multi-domain AI evaluation completed (regulatory, financial, risk, market, strategy).",
      recommendations: modules.map((item) => `${item.domain}: ${item.recommendation}`),
      findings: modules.map((item) => ({
        domain: item.domain,
        finding: item.finding,
        severity: item.severity,
      })),
    };
  }
}
