# LeanAI V2 - Use Cases and Ports

## 1. Agent Router

### Use cases
- `RouteJourneyStep`
- `ReRouteJourneyStep`

### Inbound command contract (exemplo)
```json
{
  "journey_run_id": "uuid",
  "step_key": "credit_analysis",
  "context": {},
  "constraints": {
    "max_cost": 12.5,
    "max_latency_ms": 5000
  }
}
```

### Outbound ports
- `CapabilityRepositoryPort.findEligibleCapabilities`
- `CapabilityPolicyResolverPort.resolvePolicies`
- `RoutingDecisionRepositoryPort.saveDecision`
- `CostEstimatorPort.estimate`

## 2. Capability Registry

### Use cases
- `RegisterCapability`
- `VersionCapability`
- `ActivateCapabilityVersion`
- `BindCapabilitySkillChain`

### Outbound ports
- `CapabilityRepositoryPort`
- `SkillRepositoryPort`
- `CapabilitySkillBindingRepositoryPort`

## 3. Skill Engine

### Use cases
- `ExecuteSkillChain`
- `RetrySkillRun`
- `AbortSkillRun`

### Outbound ports
- `SkillExecutionPort.execute`
- `SkillRunRepositoryPort`
- `EventBusPort.publishEvent`

## 4. Knowledge Graph

### Use cases
- `UpsertKnowledgeNode`
- `LinkKnowledgeEdge`
- `QueryKnowledgeContext`

### Outbound ports
- `KnowledgeGraphRepositoryPort`
- `VectorKnowledgePort` (opcional)

## 5. Decision Intelligence Engine

### Use cases
- `EvaluateDecision`
- `RecordDecisionIntelligence`

### Outbound ports
- `DecisionIntelligencePort.evaluate`
- `DecisionRecordRepositoryPort`
- `KnowledgeGraphQueryPort`

## 6. Governance AI

### Use cases
- `RunGovernanceChecks`
- `ApproveGovernanceException`
- `RejectGovernanceException`

### Outbound ports
- `GovernancePolicyRepositoryPort`
- `GovernanceCheckRepositoryPort`
- `PolicyAuditPort`

## 7. Suggested interfaces (TypeScript)

```ts
export interface AgentRouterPort {
  routeStep(input: {
    journeyRunId: string;
    stepKey: string;
    context: Record<string, unknown>;
  }): Promise<{
    capabilityId: string;
    capabilityVersionId: string;
    skillChain: Array<{ skillId: string; skillVersionId: string }>;
    confidence: number;
    reasoning: string;
  }>;
}
```

```ts
export interface SkillExecutionPort {
  execute(input: {
    skillKey: string;
    inputPayload: Record<string, unknown>;
    timeoutMs?: number;
  }): Promise<{
    outputPayload: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  }>;
}
```

```ts
export interface GovernancePolicyEnginePort {
  evaluate(input: {
    journeyRunId: string;
    stepKey: string;
    decisionRecordId?: string;
    context: Record<string, unknown>;
  }): Promise<{
    result: "APPROVED" | "REJECTED" | "REVIEW_REQUIRED" | "BLOCKED";
    findings: Array<{ code: string; message: string; severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" }>;
    requiresHumanApproval: boolean;
  }>;
}
```

## 8. Event contracts (mínimo)

- `JourneyStepRouted`
```json
{
  "journey_run_id": "uuid",
  "step_key": "credit_analysis",
  "route_decision_id": "uuid",
  "capability_id": "uuid",
  "confidence": 82.5
}
```

- `SkillRunCompleted`
```json
{
  "skill_run_id": "uuid",
  "journey_run_id": "uuid",
  "step_key": "credit_analysis",
  "duration_ms": 1240,
  "status": "COMPLETED"
}
```

- `GovernanceCheckCompleted`
```json
{
  "check_id": "uuid",
  "journey_run_id": "uuid",
  "result": "REVIEW_REQUIRED",
  "requires_human_approval": true
}
```

## 9. Non-functional requirements

- `Idempotência`: operação de execução de skill com chave idempotente.
- `Observabilidade`: logs estruturados + métricas de latência/custo por capability.
- `Auditabilidade`: decisão de roteamento e governança sempre persistidas.
- `Segurança`: enforcement de RBAC e trilha PRiSM para acessos externos.
