import { RunAiAssessmentCommand } from "../commands";
import {
  AiAssessmentPort,
  ClockPort,
  EventBusPort,
  IdGenerator,
} from "../../ports/integrations";
import {
  AiAssessmentRepositoryPort,
  AiFindingRepositoryPort,
  EpicRepositoryPort,
} from "../../ports/repositories";
import { AiAssessment, AiFinding } from "../../domain/ai/types";
import { Epic, EpicStage } from "../../domain/epic/types";
import { GatePolicyEnforcementService } from "../services/GatePolicyEnforcementService";
import { assert, moveEpicStage } from "./_shared";
import { nowIso } from "../../domain/events";

export class RunAiAssessmentUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly epics: EpicRepositoryPort,
    private readonly ai: AiAssessmentPort,
    private readonly assessments: AiAssessmentRepositoryPort,
    private readonly findings: AiFindingRepositoryPort,
    private readonly events: EventBusPort,
    private readonly gatePolicy?: GatePolicyEnforcementService,
  ) {}

  async execute(cmd: RunAiAssessmentCommand): Promise<AiAssessment> {
    const epic: Epic | null = await this.epics.getEpicById(cmd.epicId);
    assert(epic, "epic not found", "NOT_FOUND");
    assert(
      epic.stage === EpicStage.IDEA || epic.stage === EpicStage.STRUCTURE,
      "epic stage must be IDEA or STRUCTURE for AI analysis",
      "CONFLICT",
    );
    if (this.gatePolicy) {
      await this.gatePolicy.enforceTransition(epic, EpicStage.AI_ANALYSIS);
    }

    const aiResult = await this.ai.runAssessment(epic);
    const assessment: AiAssessment = {
      id: this.ids.next(),
      epicId: epic.id,
      score: aiResult.score,
      summary: aiResult.summary,
      recommendations: aiResult.recommendations ?? [],
      createdAt: this.clock.nowIso(),
    };

    await this.assessments.saveAssessment(assessment);

    if (aiResult.findings && aiResult.findings.length > 0) {
      for (const finding of aiResult.findings) {
        const entity: AiFinding = {
          id: this.ids.next(),
          assessmentId: assessment.id,
          domain: finding.domain,
          finding: finding.finding,
          severity: finding.severity,
        };
        await this.findings.saveFinding(entity);
      }
    }

    const nextEpic = moveEpicStage(epic, EpicStage.AI_ANALYSIS, this.clock.nowIso());
    nextEpic.maturityScore = aiResult.score;
    await this.epics.saveEpic(nextEpic);

    await this.events.publishEvent({
      name: "AiAssessmentCompleted",
      occurredAt: nowIso(),
      payload: { assessment },
    });

    return assessment;
  }
}
