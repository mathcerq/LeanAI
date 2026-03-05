import { RegisterTeamCommand } from "../commands";
import { IdGenerator } from "../../ports/integrations";
import { TeamRepositoryPort } from "../../ports/repositories";
import { Team } from "../../domain/initiative/types";
import { assert } from "./_shared";

export class RegisterTeamUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly teams: TeamRepositoryPort,
  ) {}

  async execute(cmd: RegisterTeamCommand): Promise<Team> {
    assert(cmd.name?.trim(), "team name is required");
    assert(cmd.department?.trim(), "team department is required");

    const team: Team = {
      id: this.ids.next(),
      name: cmd.name,
      department: cmd.department,
    };

    await this.teams.saveTeam(team);
    return team;
  }
}
