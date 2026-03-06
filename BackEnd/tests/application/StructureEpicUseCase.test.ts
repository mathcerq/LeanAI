import assert from "node:assert/strict";
import test from "node:test";
import { StructureEpicUseCase } from "../../src/application/usecases/StructureEpicUseCase";
import { InMemoryEpicRepository } from "../../src/adapters/database/inmemory/InMemoryRepositories";
import { ClockPort } from "../../src/ports/integrations";
import { EpicStage } from "../../src/domain/epic/types";

class FixedClock implements ClockPort {
  nowIso(): string {
    return "2026-03-05T12:00:00.000Z";
  }
}

test("StructureEpicUseCase updates structure fields and moves stage to STRUCTURE", async () => {
  const epics = new InMemoryEpicRepository();
  await epics.saveEpic({
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    title: "New Product",
    description: "desc",
    stage: EpicStage.IDEA,
    maturityScore: 0,
    createdBy: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    createdAt: "2026-03-05T10:00:00.000Z",
    updatedAt: "2026-03-05T10:00:00.000Z",
  });

  const useCase = new StructureEpicUseCase(new FixedClock(), epics);
  const result = await useCase.execute({
    epicId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    marketOpportunity: "Large market opportunity",
  });

  assert.equal(result.stage, EpicStage.STRUCTURE);
  assert.equal(result.marketOpportunity, "Large market opportunity");
  assert.equal(result.updatedAt, "2026-03-05T12:00:00.000Z");
});
