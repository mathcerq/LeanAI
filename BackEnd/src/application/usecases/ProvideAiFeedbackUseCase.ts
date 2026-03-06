import { ProvideAiFeedbackCommand } from "../commands";
import { ClockPort, EventBusPort, IdGenerator } from "../../ports/integrations";
import { AiAssessmentRepositoryPort, AiFeedbackRepositoryPort } from "../../ports/repositories";
import { AiFeedback } from "../../domain/ai_learning/types";
import { assert } from "./_shared";
import { nowIso } from "../../domain/events";

export class ProvideAiFeedbackUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly assessments: AiAssessmentRepositoryPort,
    private readonly feedback: AiFeedbackRepositoryPort,
    private readonly events: EventBusPort,
  ) {}

  async execute(cmd: ProvideAiFeedbackCommand): Promise<AiFeedback> {
    assert(cmd.feedbackText?.trim(), "feedback_text is required");

    const assessment = await this.assessments.getAssessmentById(cmd.assessmentId);
    assert(assessment, "assessment not found", "NOT_FOUND");

    const item: AiFeedback = {
      id: this.ids.next(),
      assessmentId: cmd.assessmentId,
      feedbackText: cmd.feedbackText,
      providedBy: cmd.providedBy,
      createdAt: this.clock.nowIso(),
    };

    await this.feedback.saveFeedback(item);
    await this.events.publishEvent({
      name: "AiFeedbackRecorded",
      occurredAt: nowIso(),
      payload: { feedback: item },
    });
    return item;
  }
}
