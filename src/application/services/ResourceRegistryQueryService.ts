import { UUID } from "../../domain/epic/types";
import {
  RegisteredResource,
  RegisteredService,
  ResourceAccessLog,
  ServiceResourceMapping,
} from "../../domain/resource/types";
import {
  ResourceAccessLogRepositoryPort,
  ResourceRepositoryPort,
  ServiceRegistryRepositoryPort,
  ServiceResourceMappingRepositoryPort,
} from "../../ports/repositories";

export class ResourceRegistryQueryService {
  constructor(
    private readonly resources: ResourceRepositoryPort,
    private readonly services: ServiceRegistryRepositoryPort,
    private readonly mappings: ServiceResourceMappingRepositoryPort,
    private readonly accessLogs: ResourceAccessLogRepositoryPort,
  ) {}

  async listResources(): Promise<RegisteredResource[]> {
    return this.resources.listResources();
  }

  async listServices(): Promise<RegisteredService[]> {
    return this.services.listServices();
  }

  async listServiceMappings(serviceId: UUID): Promise<ServiceResourceMapping[]> {
    return this.mappings.listMappingsByService(serviceId);
  }

  async listAccessLogs(filter?: { resourceId?: UUID; serviceId?: UUID }): Promise<ResourceAccessLog[]> {
    return this.accessLogs.listAccessLogs(filter);
  }
}
