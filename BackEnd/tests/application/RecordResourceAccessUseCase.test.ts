import assert from "node:assert/strict";
import test from "node:test";
import { PrismPolicyService } from "../../src/application/services/PrismPolicyService";
import { RecordResourceAccessUseCase } from "../../src/application/usecases/RecordResourceAccessUseCase";
import {
  InMemoryResourceAccessLogRepository,
  InMemoryResourceRepository,
  InMemoryServiceRegistryRepository,
  InMemoryServiceResourceMappingRepository,
} from "../../src/adapters/database/inmemory/InMemoryRepositories";
import { ClockPort, IdGenerator } from "../../src/ports/integrations";
import { UUID } from "../../src/domain/epic/types";

class FixedClock implements ClockPort {
  nowIso(): string {
    return "2026-03-05T12:00:00.000Z";
  }
}

class SequenceIdGenerator implements IdGenerator {
  private index = 1;

  next(): UUID {
    const suffix = String(this.index++).padStart(12, "0");
    return `00000000-0000-0000-0000-${suffix}`;
  }
}

const SERVICE_ID = "11111111-1111-1111-1111-111111111111";
const RESOURCE_ID = "22222222-2222-2222-2222-222222222222";
const USER_ID = "33333333-3333-3333-3333-333333333333";

const createUseCase = async (resourceStatus: "ACTIVE" | "INACTIVE" = "ACTIVE") => {
  const services = new InMemoryServiceRegistryRepository();
  const resources = new InMemoryResourceRepository();
  const mappings = new InMemoryServiceResourceMappingRepository();
  const accessLogs = new InMemoryResourceAccessLogRepository();

  await services.saveService({
    id: SERVICE_ID,
    name: "portfolio-engine",
    createdAt: "2026-03-05T00:00:00.000Z",
  });

  await resources.saveResource({
    id: RESOURCE_ID,
    name: "OpenAI API",
    type: "LLM",
    baseUrl: "https://api.openai.com",
    authType: "API_KEY",
    status: resourceStatus,
    createdBy: USER_ID,
    createdAt: "2026-03-05T00:00:00.000Z",
    updatedAt: "2026-03-05T00:00:00.000Z",
  });

  await mappings.saveMapping({
    id: "44444444-4444-4444-4444-444444444444",
    serviceId: SERVICE_ID,
    resourceId: RESOURCE_ID,
    purpose: "Generate AI assessments",
    createdBy: USER_ID,
    createdAt: "2026-03-05T00:00:00.000Z",
  });

  const useCase = new RecordResourceAccessUseCase(
    new SequenceIdGenerator(),
    new FixedClock(),
    services,
    resources,
    mappings,
    accessLogs,
    new PrismPolicyService(),
  );

  return { useCase, accessLogs };
};

test("RecordResourceAccessUseCase applies PRiSM forced denial flag", async () => {
  const { useCase, accessLogs } = await createUseCase();

  const log = await useCase.execute({
    serviceId: SERVICE_ID,
    resourceId: RESOURCE_ID,
    operation: "POST /v1/chat/completions",
    result: "SUCCESS",
    prism: {
      purpose: "maturity_analysis",
      dataClassification: "internal",
      riskLevel: "MEDIUM",
      decision: "DENY",
      policyVersion: "2026.03",
    },
  });

  assert.equal(log.result, "DENIED");
  assert.deepEqual(log.metadata?.prismPolicyFlags, ["forced_denial_by_policy"]);
  assert.equal(log.accessedAt, "2026-03-05T12:00:00.000Z");

  const persisted = await accessLogs.listAccessLogs();
  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].result, "DENIED");
});

test("RecordResourceAccessUseCase rejects access when resource is inactive", async () => {
  const { useCase } = await createUseCase("INACTIVE");

  await assert.rejects(
    () =>
      useCase.execute({
        serviceId: SERVICE_ID,
        resourceId: RESOURCE_ID,
        operation: "GET /status",
        result: "SUCCESS",
        prism: {
          purpose: "health_probe",
          dataClassification: "public",
          riskLevel: "LOW",
          decision: "ALLOW",
          policyVersion: "2026.03",
        },
      }),
    /resource is not active/,
  );
});

test("RecordResourceAccessUseCase rejects ALLOW for CRITICAL risk", async () => {
  const { useCase } = await createUseCase();

  await assert.rejects(
    () =>
      useCase.execute({
        serviceId: SERVICE_ID,
        resourceId: RESOURCE_ID,
        operation: "POST /v1/chat/completions",
        result: "SUCCESS",
        prism: {
          purpose: "critical_data_processing",
          dataClassification: "restricted",
          riskLevel: "CRITICAL",
          decision: "ALLOW",
          policyVersion: "2026.03",
        },
      }),
    /PRiSM policy violation/,
  );
});
