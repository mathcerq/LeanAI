import { RecordResourceAccessCommand } from "../commands";
import { ClockPort, IdGenerator } from "../../ports/integrations";
import {
  ResourceAccessLogRepositoryPort,
  ResourceRepositoryPort,
  ServiceRegistryRepositoryPort,
  ServiceResourceMappingRepositoryPort,
} from "../../ports/repositories";
import { ResourceAccessLog } from "../../domain/resource/types";
import { assert } from "./_shared";
import { PrismPolicyService } from "../services/PrismPolicyService";

export class RecordResourceAccessUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly services: ServiceRegistryRepositoryPort,
    private readonly resources: ResourceRepositoryPort,
    private readonly mappings: ServiceResourceMappingRepositoryPort,
    private readonly accessLogs: ResourceAccessLogRepositoryPort,
    private readonly prismPolicy: PrismPolicyService,
  ) {}

  async execute(cmd: RecordResourceAccessCommand): Promise<ResourceAccessLog> {
    const service = await this.services.getServiceById(cmd.serviceId);
    assert(service, "service not found", "NOT_FOUND");

    const resource = await this.resources.getResourceById(cmd.resourceId);
    assert(resource, "resource not found", "NOT_FOUND");
    assert(resource.status === "ACTIVE", "resource is not active", "CONFLICT");

    // Mapping is optional — allow simulation even without a formal mapping
    const mapping = await this.mappings.getMapping(cmd.serviceId, cmd.resourceId);

    assert(cmd.operation?.trim(), "operation is required");
    assert(cmd.prism?.purpose?.trim(), "PRiSM purpose is required");
    assert(cmd.prism?.dataClassification?.trim(), "PRiSM dataClassification is required");
    assert(cmd.prism?.policyVersion?.trim(), "PRiSM policyVersion is required");

    const policy = this.prismPolicy.enforce({
      riskLevel: cmd.prism.riskLevel,
      decision: cmd.prism.decision,
      result: cmd.result,
    });

    const log: ResourceAccessLog = {
      id: this.ids.next(),
      resourceId: cmd.resourceId,
      serviceId: cmd.serviceId,
      operation: cmd.operation,
      actorId: cmd.actorId,
      requestId: cmd.requestId,
      result: policy.result,
      httpStatusCode: cmd.httpStatusCode,
      errorMessage: cmd.errorMessage,
      prism: cmd.prism,
      metadata: {
        ...(cmd.metadata ?? {}),
        prismPolicyFlags: policy.flags,
      },
      accessedAt: this.clock.nowIso(),
    };

    await this.accessLogs.saveAccessLog(log);
    return log;
  }
}
