import { AccessResult, PrismDecision, PrismRiskLevel } from "../../domain/resource/types";
import { AppError } from "../errors";

interface PrismPolicyInput {
  riskLevel: PrismRiskLevel;
  decision: PrismDecision;
  result: AccessResult;
}

interface PrismPolicyOutput {
  result: AccessResult;
  flags: string[];
}

export class PrismPolicyService {
  enforce(input: PrismPolicyInput): PrismPolicyOutput {
    if (input.decision === "ALLOW" && input.riskLevel === "CRITICAL") {
      throw new AppError("PRiSM policy violation: ALLOW not permitted for CRITICAL risk", {
        code: "FORBIDDEN",
      });
    }

    if (input.decision === "DENY") {
      return { result: "DENIED", flags: ["forced_denial_by_policy"] };
    }

    return { result: input.result, flags: [] };
  }
}
