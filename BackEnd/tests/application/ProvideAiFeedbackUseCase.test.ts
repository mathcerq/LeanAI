import assert from "node:assert/strict";
import test from "node:test";
import { ProvideAiFeedbackUseCase } from "../../src/application/usecases/ProvideAiFeedbackUseCase";
import {
  InMemoryAiAssessmentRepository,
  InMemoryAiFeedbackRepository,
} from "../../src/adapters/database/inmemory/InMemoryRepositories";
import { ClockPort, EventBusPort, IdGenerator } from "../../src/ports/integrations";

class FixedClock implements ClockPort {
  nowIso(): string {
    return "2026-03-05T12:00:00.000Z";
  }
}

class SequenceId implements IdGenerator {
  private n = 1;
  next(): string {
    const suffix = String(this.n++).padStart(12, "0");
    return `00000000-0000-0000-0000-${suffix}`;
  }
}

class NoopEventBus implements EventBusPort {
  async publishEvent<TPayload>(_event: {
    name: string;
    occurredAt: string;
    payload: TPayload;
  }): Promise<void> {}
}

test("ProvideAiFeedbackUseCase stores feedback linked to an existing assessment", async () => {
  const assessments = new InMemoryAiAssessmentRepository();
  const feedback = new InMemoryAiFeedbackRepository();

  await assessments.saveAssessment({
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    epicId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    score: 80,
    summary: "ok",
    recommendations: [],
    createdAt: "2026-03-05T10:00:00.000Z",
  });

  const useCase = new ProvideAiFeedbackUseCase(
    new SequenceId(),
    new FixedClock(),
    assessments,
    feedback,
    new NoopEventBus(),
  );

  const result = await useCase.execute({
    assessmentId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    feedbackText: "Need stronger financial assumptions",
    providedBy: "cccccccc-cccc-cccc-cccc-cccccccccccc",
  });

  assert.equal(result.assessmentId, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
  assert.equal(result.feedbackText, "Need stronger financial assumptions");
  assert.equal(result.createdAt, "2026-03-05T12:00:00.000Z");

  const saved = await feedback.listFeedbackByAssessment("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
  assert.equal(saved.length, 1);
});
