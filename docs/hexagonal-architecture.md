# Arquitetura Hexagonal - Lean Portfolio AI Governance

## Objetivo

Isolar regras de negócio do modelo de decisão orientado por IA, mantendo a evolução de interfaces (API, banco, integrações de IA) desacoplada do núcleo de domínio.

## Bounded Contexts e Agregados

### 1) Portfolio

Agregado raiz: `Epic`

Entidades relacionadas:
- `Artifact`
- `Approval`
- `AiAssessment`
- `AiFinding`
- `Decision`
- `GatePolicy` (regra de passagem entre estágios, persistida e configurável)

Responsabilidades:
- Captura e evolução de proposta.
- Controle de estágio e maturidade.
- Condução de análise de IA e consolidação de achados.
- Governança e decisão final.

### 2) Initiative

Agregado raiz: `Initiative`

Entidades relacionadas:
- `Team`
- `Participation`
- `CollaborationStage` (enum de estágio de participação)

Responsabilidades:
- Criar iniciativa a partir de `Epic` aprovado.
- Coordenar colaboração entre áreas/times.

### 3) AI Learning

Agregado raiz: `KnowledgeItem`

Entidades relacionadas:
- `AiFeedback`

Responsabilidades:
- Persistir feedback humano de avaliações.
- Alimentar aprendizado e evolução dos modelos de IA.
- Publicar conhecimento para indexação vetorial (adapter configurável).

### 4) Resource Governance

Agregados:
- `RegisteredResource`
- `RegisteredService`
- `ServiceResourceMapping`
- `ResourceAccessLog` (com contexto `PRiSM`)

Responsabilidades:
- Catalogar APIs externas e LLMs com modelo de autenticação.
- Mapear quais serviços internos estão autorizados a usar cada recurso.
- Registrar trilha de acesso auditável para governança e conformidade.
- Aplicar enforcement básico de política PRiSM no registro de acesso.

## Portas (Ports)

### Inbound Ports (use cases)

- `CreateEpic`
- `AdvanceEpicStage`
- `GenerateAiAssessment`
- `RegisterAiFindings`
- `RecordApproval`
- `RecordDecision`
- `CreateInitiativeFromEpic`
- `AddTeamParticipation`
- `SubmitAiFeedback`
- `PublishKnowledgeItem`
- `ConfigureGatePolicy`
- `StructureEpic`

### Outbound Ports

- `EpicRepositoryPort`
- `ArtifactRepositoryPort`
- `ApprovalRepositoryPort`
- `AiAssessmentRepositoryPort`
- `DecisionRepositoryPort`
- `InitiativeRepositoryPort`
- `ParticipationRepositoryPort`
- `TeamRepositoryPort`
- `GatePolicyRepositoryPort`
- `ResourceRepositoryPort`
- `ServiceRegistryRepositoryPort`
- `ServiceResourceMappingRepositoryPort`
- `ResourceAccessLogRepositoryPort`
- `AiAssessmentPort` (integração LLM/modelos/serviços de análise)
- `EventBusPort` (integração assíncrona)
- `JiraIntegrationPort` (integração corporativa opcional)
- `VectorKnowledgePort` (indexação de conhecimento para busca semântica)

## Adapters sugeridos

- Inbound:
  - REST API (HTTP/JSON)
  - CLI administrativa (opcional)
  - Consumer de eventos (opcional)
- Outbound:
  - Postgres adapters (repositórios)
  - Provedor de IA externo/interno
  - Message broker (eventos de decisão e feedback)

## Regras de domínio relevantes

- `Epic` inicia em `IDEA`.
- Um `Epic` deve ter `Decision` antes de seguir para `INITIATIVE_BOARD`.
- `Decision = APPROVED` habilita criação de `Initiative`.
- `Approval` é por departamento e com status controlado (`APPROVED`, `REJECTED`, `REQUEST_CHANGES`, com `PENDING` interno).
- `AiFinding` deve possuir severidade e domínio explícitos.
- `AiFeedback` precisa referenciar uma `AiAssessment`.
- `GatePolicy` pode bloquear avanço de estágio por score, aprovações, assessment, artifacts e decisão executiva.

## Mapeamento com o fluxo visual

1. Ideação e estrutura alimentam o agregado `Epic`.
2. Camada de IA gera `AiAssessment` + `AiFindings`.
3. Business case e governança consolidam `Artifacts` + `Approvals`.
4. Decisão executiva cria `Decision`.
5. Initiative board cria `Initiative` + `Participation`.
6. Loop de aprendizado persiste `AiFeedback` e `KnowledgeItems`.
