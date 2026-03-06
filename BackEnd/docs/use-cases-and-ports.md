# Use Cases e Ports - Fase 1 (MPC)

## Use Cases

1. `SubmitEpic`
2. `RunAiAssessment`
3. `GenerateBusinessCase`
4. `RequestApproval`
5. `ApproveEpic`
6. `RecordDecision`
7. `PublishInitiative`
8. `JoinInitiative`
9. `RegisterResource`
10. `RegisterService`
11. `LinkServiceResource`
12. `RecordResourceAccess`
13. `RegisterTeam`
14. `ProvideAiFeedback`
15. `CreateKnowledgeItem`
16. `StructureEpic`
17. `ConfigureGatePolicy`

## Ports Contratadas

### `EpicRepositoryPort`
- `saveEpic`
- `getEpicById`
- `listEpics`

### `AiAssessmentPort`
- `runAssessment`
- retorno inclui `score`, `summary` e `findings` (opcional)

### `ArtifactRepositoryPort`
- `saveArtifact`
- `listArtifactsByEpic`

### `ApprovalRepositoryPort`
- `saveApproval`
- `getApprovalsByEpic`

### `InitiativeRepositoryPort`
- `saveInitiative`
- `listInitiatives`

### `TeamRepositoryPort`
- `saveTeam`
- `getTeamById`
- `listTeams`

### `ParticipationRepositoryPort`
- `saveParticipation`
- `listParticipations`

### `GatePolicyRepositoryPort`
- `savePolicy`
- `getPolicyByStage`
- `listPolicies`

### `AiFindingRepositoryPort` (suporte interno)
- `saveFinding`
- `listFindingsByAssessment`

### `AiFeedbackRepositoryPort`
- `saveFeedback`
- `listFeedbackByAssessment`

### `KnowledgeItemRepositoryPort`
- `saveKnowledgeItem`
- `listKnowledgeItems`

### `ResourceRepositoryPort`
- `saveResource`
- `getResourceById`
- `listResources`

### `ServiceRegistryRepositoryPort`
- `saveService`
- `getServiceById`
- `listServices`

### `ServiceResourceMappingRepositoryPort`
- `saveMapping`
- `getMapping`
- `listMappingsByService`

### `ResourceAccessLogRepositoryPort`
- `saveAccessLog`
- `listAccessLogs`

### `EventBusPort`
- `publishEvent`

### `JiraIntegrationPort`
- `createEpic`
- `createStories`

## Implementação Atual

- As interfaces de portas estão em `src/ports/repositories/` e `src/ports/integrations/`.
- Os use cases estão em `src/application/usecases/`.
- `JiraIntegrationPort` foi declarada e está pronta para adapter futuro.
- `RecordResourceAccess` aplica enforcement de política PRiSM antes da persistência.
