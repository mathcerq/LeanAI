import assert from "node:assert/strict";
import test from "node:test";
import { InMemoryGatePolicyRepository } from "../../src/adapters/database/inmemory/InMemoryRepositories";
import { ConfigureGatePolicyUseCase } from "../../src/application/usecases/ConfigureGatePolicyUseCase";
import { EpicStage } from "../../src/domain/epic/types";
import { ClockPort, EventBusPort, IdGenerator } from "../../src/ports/integrations";

class FixedClock implements ClockPort {
  nowIso(): string {
    return "2026-03-05T12:00:00.000Z";
  }
}

class FixedId implements IdGenerator {
  next(): string {
    return "00000000-0000-0000-0000-000000000001";
  }
}

class NoopEventBus implements EventBusPort {
  async publishEvent<TPayload>(_event: { name: string; occurredAt: string; payload: TPayload }): Promise<void> {}
}

test("ConfigureGatePolicyUseCase prevents executive decision requirement before INITIATIVE_BOARD", async () => {
  const useCase = new ConfigureGatePolicyUseCase(
    new FixedId(),
    new FixedClock(),
    new InMemoryGatePolicyRepository(),
    new NoopEventBus(),
  );

  await assert.rejects(
    () =>
      useCase.execute({
        stage: EpicStage.DECISION,
        isEnabled: true,
        requireExecutiveDecision: true,
      }),
    /INITIATIVE_BOARD/i,
  );
});

