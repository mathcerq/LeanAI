# LeanAI V2 - Architecture Blueprint

## Objetivo

Evoluir o MPC para uma arquitetura orientada a jornadas, capacidades e skills, com roteamento inteligente, explicabilidade de decisão e governança avançada.

Escopo V2 desta blueprint:

- Agent Router
- Capability Registry
- Skill Engine
- Knowledge Graph
- Decision Intelligence Engine
- Governance AI

## Camadas lógicas

1. Camada de Estratégia (Journey)
- Define templates de jornada, passos, status e contexto de execução.
- Orquestra evolução de processo de ponta a ponta.

2. Camada de Inteligência (Capability)
- Resolve "o que deve ser feito" por domínio.
- Mapeia capacidades versionadas e acoplamento com políticas.

3. Camada de Execução (Skill)
- Resolve "como fazer" via skills técnicas.
- Executa cadeia de skills com retries, timeouts e trilha auditável.

## Componentes V2

### 1) Agent Router

Responsabilidade:
- Selecionar capability e cadeia de skills por passo da jornada.

Entradas:
- Contexto da jornada.
- Catálogo de capabilities/skills.
- Políticas de risco/compliance/custo.

Saídas:
- `RoutingDecision` com capacidade, versões, cadeia de skills, custo/latência estimados e justificativa.

Persistência:
- `agent_route_decisions`.

### 2) Capability Registry

Responsabilidade:
- Catalogar capabilities e suas versões, contratos, owners e risco.

Entidades principais:
- `capabilities`
- `capability_versions`
- `capability_skill_bindings`

### 3) Skill Engine

Responsabilidade:
- Executar skills de forma confiável e auditável.

Entidades principais:
- `skills`
- `skill_versions`
- `skill_runs`
- `journey_step_runs` (controle de execução por passo)

### 4) Knowledge Graph

Responsabilidade:
- Conectar contexto operacional e de decisão para memória organizacional.

Entidades principais:
- `knowledge_nodes`
- `knowledge_edges`

Usos:
- Busca de contexto.
- Rastreabilidade de decisões.
- Reuso de aprendizado em novos runs.

### 5) Decision Intelligence Engine

Responsabilidade:
- Produzir recomendação, score e confiança com explicação estruturada.

Entidade principal:
- `decision_records`

### 6) Governance AI

Responsabilidade:
- Aplicar políticas de governança, risco e compliance sobre propostas e execuções.

Entidades principais:
- `governance_policies_ai`
- `governance_checks_ai`

Resultado:
- Aprovar, rejeitar, bloquear ou exigir revisão humana (`human-in-the-loop`).

## Bounded Contexts V2 (hexagonal)

1. Journey Orchestration
- Agregados: `JourneyTemplate`, `JourneyRun`, `JourneyStepRun`

2. Capability Intelligence
- Agregados: `Capability`, `CapabilityVersion`, `CapabilitySkillBinding`

3. Skill Execution
- Agregados: `Skill`, `SkillVersion`, `SkillRun`

4. Decision Intelligence
- Agregado: `DecisionRecord`

5. Governance AI
- Agregados: `GovernancePolicyAi`, `GovernanceCheckAi`

6. Knowledge Graph
- Agregados: `KnowledgeNode`, `KnowledgeEdge`

## Fluxo ponta a ponta (referência)

1. Criar `JourneyRun` a partir de `JourneyTemplate`.
2. Para cada passo, Router seleciona capability e skill chain.
3. Skill Engine executa skills e grava `skill_runs`.
4. Resultados alimentam Knowledge Graph.
5. Decision Intelligence produz `decision_record`.
6. Governance AI avalia políticas e gera `governance_checks_ai`.
7. Jornada avança passo, conclui ou entra em revisão humana.

## Use cases V2 (inbound)

- `RegisterCapability`
- `VersionCapability`
- `RegisterSkill`
- `VersionSkill`
- `BindCapabilitySkillChain`
- `CreateJourneyTemplate`
- `StartJourneyRun`
- `RouteJourneyStep`
- `ExecuteSkillChain`
- `RecordDecisionIntelligence`
- `RunGovernanceAiChecks`
- `ApproveGovernanceException`
- `UpsertKnowledgeNode`
- `LinkKnowledgeEdge`

## Ports V2 (outbound)

- `JourneyTemplateRepositoryPort`
- `JourneyRunRepositoryPort`
- `CapabilityRepositoryPort`
- `SkillRepositoryPort`
- `RoutingDecisionRepositoryPort`
- `SkillExecutionPort`
- `DecisionIntelligencePort`
- `GovernancePolicyEnginePort`
- `KnowledgeGraphRepositoryPort`
- `PolicyAuditPort`
- `EventBusPort` (reuso)

## Eventos de domínio V2

- `JourneyRunStarted`
- `JourneyStepRouted`
- `SkillRunStarted`
- `SkillRunCompleted`
- `SkillRunFailed`
- `DecisionIntelligenceRecorded`
- `GovernanceCheckCompleted`
- `GovernanceExceptionApproved`
- `KnowledgeGraphUpdated`

## Contrato de API V2

Arquivo de referência:
- `api/openapi-v2.yaml`

Principais grupos:
- Journey
- Agent Router
- Capability Registry
- Skill Engine
- Decision Intelligence
- Governance AI
- Knowledge Graph

## Banco de dados V2

Migração de referência:
- `db/migrations/004_v2_agentic_core.sql`
- `db/migrations/005_agent_router_skill_catalog.sql`

Observação:
- Migração foi desenhada para ser aditiva (não quebrar a Fase 1/MPC).

## Regras de governança obrigatórias

- Toda decisão do Router deve ser persistida com justificativa e confiança.
- Execução de skill sensível deve gerar trilha auditável de entrada/saída.
- Regras bloqueantes de Governance AI interrompem avanço de jornada.
- Toda exceção deve exigir aprovação humana registrada.

## Estratégia de rollout

1. Fase V2.1
- Capability Registry + Skill Registry + Journey Templates.

2. Fase V2.2
- Agent Router determinístico (regras) + Skill Engine.

3. Fase V2.3
- Decision Intelligence + Governance AI.

4. Fase V2.4
- Knowledge Graph integrado ao roteamento e decisão.

## Definition of Done V2

- Journey executa de ponta a ponta com roteamento persistido.
- Capabilities e skills versionadas e auditáveis.
- Decisão explicável com score/confiança.
- Governança automatizada + trilha de exceções humanas.
- Telemetria e eventos disponíveis para analytics.
