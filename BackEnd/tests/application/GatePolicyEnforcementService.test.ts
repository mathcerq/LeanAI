import assert from "node:assert/strict";
import test from "node:test";
import {
  InMemoryAiAssessmentRepository,
  InMemoryApprovalRepository,
  InMemoryArtifactRepository,
  InMemoryDecisionRepository,
  InMemoryGatePolicyRepository,
} from "../../src/adapters/database/inmemory/InMemoryRepositories";
import { GatePolicyEnforcementService } from "../../src/application/services/GatePolicyEnforcementService";
import { EpicStage } from "../../src/domain/epic/types";

test("GatePolicyEnforcementService blocks transition when required approvals are missing", async () => {
  const policies = new InMemoryGatePolicyRepository();
  const approvals = new InMemoryApprovalRepository();
  const artifacts = new InMemoryArtifactRepository();
  const assessments = new InMemoryAiAssessmentRepository();
  const decisions = new InMemoryDecisionRepository();

  policies.seedDefaults([
    {
      id: "11111111-1111-1111-1111-111111111111",
      stage: EpicStage.GOVERNANCE,
      isEnabled: true,
      minMaturityScore: 60,
      requiredApprovalDepartments: ["REGULATORY", "FINANCIAL"],
      requireAssessment: false,
      requireBusinessCaseArtifacts: false,
      requireExecutiveDecision: false,
      createdAt: "2026-03-05T10:00:00.000Z",
      updatedAt: "2026-03-05T10:00:00.000Z",
    },
  ]);

  const service = new GatePolicyEnforcementService(policies, approvals, artifacts, assessments, decisions);

  await assert.rejects(
    () =>
      service.enforceTransition(
        {
          id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          title: "x",
          description: "y",
          stage: EpicStage.BUSINESS_CASE,
          maturityScore: 80,
          createdBy: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
          createdAt: "2026-03-05T10:00:00.000Z",
          updatedAt: "2026-03-05T10:00:00.000Z",
        },
        EpicStage.GOVERNANCE,
      ),
    /gate policy violation/i,
  );
});

test("GatePolicyEnforcementService ignores requireExecutiveDecision before INITIATIVE_BOARD", async () => {
  const policies = new InMemoryGatePolicyRepository();
  const approvals = new InMemoryApprovalRepository();
  const artifacts = new InMemoryArtifactRepository();
  const assessments = new InMemoryAiAssessmentRepository();
  const decisions = new InMemoryDecisionRepository();

  policies.seedDefaults([
    {
      id: "22222222-2222-2222-2222-222222222222",
      stage: EpicStage.DECISION,
      isEnabled: true,
      minMaturityScore: 0,
      requiredApprovalDepartments: [],
      requireAssessment: false,
      requireBusinessCaseArtifacts: false,
      requireExecutiveDecision: true,
      createdAt: "2026-03-05T10:00:00.000Z",
      updatedAt: "2026-03-05T10:00:00.000Z",
    },
  ]);

  const service = new GatePolicyEnforcementService(policies, approvals, artifacts, assessments, decisions);
  await service.enforceTransition(
    {
      id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      title: "x",
      description: "y",
      stage: EpicStage.GOVERNANCE,
      maturityScore: 80,
      createdBy: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      createdAt: "2026-03-05T10:00:00.000Z",
      updatedAt: "2026-03-05T10:00:00.000Z",
    },
    EpicStage.DECISION,
  );
});
