import { RegisterServiceCommand } from "../commands";
import { ClockPort, IdGenerator } from "../../ports/integrations";
import { ServiceRegistryRepositoryPort } from "../../ports/repositories";
import { RegisteredService } from "../../domain/resource/types";
import { assert } from "./_shared";

export class RegisterServiceUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly services: ServiceRegistryRepositoryPort,
  ) {}

  async execute(cmd: RegisterServiceCommand): Promise<RegisteredService> {
    assert(cmd.name?.trim(), "service name is required");

    const service: RegisteredService = {
      id: this.ids.next(),
      name: cmd.name,
      description: cmd.description,
      ownerTeam: cmd.ownerTeam,
      createdAt: this.clock.nowIso(),
    };

    await this.services.saveService(service);
    return service;
  }
}
