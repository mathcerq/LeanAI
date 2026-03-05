import { RegisterResourceCommand } from "../commands";
import { ClockPort, IdGenerator } from "../../ports/integrations";
import { ResourceRepositoryPort } from "../../ports/repositories";
import { RegisteredResource } from "../../domain/resource/types";
import { assert } from "./_shared";

export class RegisterResourceUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly resources: ResourceRepositoryPort,
  ) {}

  async execute(cmd: RegisterResourceCommand): Promise<RegisteredResource> {
    assert(cmd.name?.trim(), "resource name is required");
    assert(cmd.baseUrl?.trim(), "resource baseUrl is required");

    const now = this.clock.nowIso();
    const resource: RegisteredResource = {
      id: this.ids.next(),
      name: cmd.name,
      type: cmd.type,
      baseUrl: cmd.baseUrl,
      authType: cmd.authType,
      authConfig: cmd.authConfig,
      description: cmd.description,
      status: "ACTIVE",
      createdBy: cmd.createdBy,
      createdAt: now,
      updatedAt: now,
    };

    await this.resources.saveResource(resource);
    return resource;
  }
}
