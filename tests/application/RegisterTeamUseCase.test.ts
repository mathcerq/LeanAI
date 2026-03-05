import assert from "node:assert/strict";
import test from "node:test";
import { RegisterTeamUseCase } from "../../src/application/usecases/RegisterTeamUseCase";
import { InMemoryTeamRepository } from "../../src/adapters/database/inmemory/InMemoryRepositories";
import { IdGenerator } from "../../src/ports/integrations";

class SequenceId implements IdGenerator {
  private n = 1;
  next(): string {
    const suffix = String(this.n++).padStart(12, "0");
    return `00000000-0000-0000-0000-${suffix}`;
  }
}

test("RegisterTeamUseCase creates and persists team", async () => {
  const teams = new InMemoryTeamRepository();
  const useCase = new RegisterTeamUseCase(new SequenceId(), teams);

  const team = await useCase.execute({
    name: "Marketing",
    department: "Growth",
  });

  assert.equal(team.name, "Marketing");
  assert.equal(team.department, "Growth");

  const loaded = await teams.getTeamById(team.id);
  assert.ok(loaded);
  assert.equal(loaded?.name, "Marketing");
});
