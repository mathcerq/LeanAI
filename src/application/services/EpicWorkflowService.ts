import { EpicStage } from "../../domain/epic/types";

const transitions: Record<EpicStage, EpicStage[]> = {
  [EpicStage.IDEA]: [EpicStage.STRUCTURE],
  [EpicStage.STRUCTURE]: [EpicStage.AI_ANALYSIS],
  [EpicStage.AI_ANALYSIS]: [EpicStage.BUSINESS_CASE],
  [EpicStage.BUSINESS_CASE]: [EpicStage.GOVERNANCE],
  [EpicStage.GOVERNANCE]: [EpicStage.DECISION],
  [EpicStage.DECISION]: [EpicStage.INITIATIVE_BOARD],
  [EpicStage.INITIATIVE_BOARD]: [],
};

export class EpicWorkflowService {
  canAdvance(from: EpicStage, to: EpicStage): boolean {
    return transitions[from].includes(to);
  }
}
