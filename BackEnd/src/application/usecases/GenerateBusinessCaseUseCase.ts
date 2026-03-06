import { GenerateBusinessCaseCommand } from "../commands";
import { ClockPort, IdGenerator } from "../../ports/integrations";
import { ArtifactRepositoryPort, EpicRepositoryPort } from "../../ports/repositories";
import { Artifact, Epic, EpicStage } from "../../domain/epic/types";
import { GatePolicyEnforcementService } from "../services/GatePolicyEnforcementService";
import { assert, moveEpicStage } from "./_shared";

export class GenerateBusinessCaseUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly epics: EpicRepositoryPort,
    private readonly artifacts: ArtifactRepositoryPort,
    private readonly gatePolicy?: GatePolicyEnforcementService,
  ) {}

  async execute(cmd: GenerateBusinessCaseCommand): Promise<Artifact[]> {
    const epic: Epic | null = await this.epics.getEpicById(cmd.epicId);
    assert(epic, "epic not found", "NOT_FOUND");
    assert(epic.stage === EpicStage.AI_ANALYSIS, "epic stage must be AI_ANALYSIS", "CONFLICT");
    if (this.gatePolicy) {
      await this.gatePolicy.enforceTransition(epic, EpicStage.BUSINESS_CASE);
    }

    const createdAt = this.clock.nowIso();
    const artifacts: Artifact[] = [
      {
        id: this.ids.next(),
        epicId: epic.id,
        type: "BUSINESS_CASE",
        content: { source: "generated", epicId: epic.id },
        generatedByAi: true,
        createdAt,
      },
      {
        id: this.ids.next(),
        epicId: epic.id,
        type: "RISK_ASSESSMENT",
        content: { source: "generated", epicId: epic.id },
        generatedByAi: true,
        createdAt,
      },
      {
        id: this.ids.next(),
        epicId: epic.id,
        type: "FINANCIAL_MODEL",
        content: { source: "generated", epicId: epic.id },
        generatedByAi: true,
        createdAt,
      },
      {
        id: this.ids.next(),
        epicId: epic.id,
        type: "MARKET_ANALYSIS",
        content: { source: "generated", epicId: epic.id },
        generatedByAi: true,
        createdAt,
      },
    ];

    for (const artifact of artifacts) {
      await this.artifacts.saveArtifact(artifact);
    }

    const nextEpic = moveEpicStage(epic, EpicStage.BUSINESS_CASE, this.clock.nowIso());
    await this.epics.saveEpic(nextEpic);

    return artifacts;
  }
}
