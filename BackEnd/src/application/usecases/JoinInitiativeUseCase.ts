import { JoinInitiativeCommand } from "../commands";
import {
  ClockPort,
  EventBusPort,
  IdGenerator,
} from "../../ports/integrations";
import { InitiativeRepositoryPort, ParticipationRepositoryPort, TeamRepositoryPort } from "../../ports/repositories";
import { Participation } from "../../domain/initiative/types";
import { nowIso } from "../../domain/events";
import { assert } from "./_shared";

export class JoinInitiativeUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly initiatives: InitiativeRepositoryPort,
    private readonly teams: TeamRepositoryPort,
    private readonly participations: ParticipationRepositoryPort,
    private readonly events: EventBusPort,
  ) {}

  async execute(cmd: JoinInitiativeCommand): Promise<Participation> {
    const initiative = await this.initiatives.getInitiativeById(cmd.initiativeId);
    assert(initiative, "initiative not found", "NOT_FOUND");
    const team = await this.teams.getTeamById(cmd.teamId);
    assert(team, "team not found", "NOT_FOUND");

    const participation: Participation = {
      id: this.ids.next(),
      initiativeId: cmd.initiativeId,
      teamId: cmd.teamId,
      stage: cmd.stage,
      joinedAt: this.clock.nowIso(),
    };

    await this.participations.saveParticipation(participation);
    await this.events.publishEvent({
      name: "TeamJoinedInitiative",
      occurredAt: nowIso(),
      payload: { participation },
    });
    return participation;
  }
}
