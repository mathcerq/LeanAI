import { LinkServiceResourceCommand } from "../commands";
import { ClockPort, IdGenerator } from "../../ports/integrations";
import {
  ResourceRepositoryPort,
  ServiceRegistryRepositoryPort,
  ServiceResourceMappingRepositoryPort,
} from "../../ports/repositories";
import { ServiceResourceMapping } from "../../domain/resource/types";
import { assert } from "./_shared";

export class LinkServiceResourceUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly services: ServiceRegistryRepositoryPort,
    private readonly resources: ResourceRepositoryPort,
    private readonly mappings: ServiceResourceMappingRepositoryPort,
  ) {}

  async execute(cmd: LinkServiceResourceCommand): Promise<ServiceResourceMapping> {
    assert(cmd.purpose?.trim(), "mapping purpose is required");

    const service = await this.services.getServiceById(cmd.serviceId);
    assert(service, "service not found", "NOT_FOUND");

    const resource = await this.resources.getResourceById(cmd.resourceId);
    assert(resource, "resource not found", "NOT_FOUND");

    const existing = await this.mappings.getMapping(cmd.serviceId, cmd.resourceId);
    if (existing) return existing;

    const mapping: ServiceResourceMapping = {
      id: this.ids.next(),
      serviceId: cmd.serviceId,
      resourceId: cmd.resourceId,
      purpose: cmd.purpose,
      createdBy: cmd.createdBy,
      createdAt: this.clock.nowIso(),
    };

    await this.mappings.saveMapping(mapping);
    return mapping;
  }
}
