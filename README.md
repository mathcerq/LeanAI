# Lean Portfolio AI Governance (MPC-1.0)

Plataforma para gestão de portfólio de produtos com validação por IA e governança executiva, seguindo arquitetura hexagonal.

## Bounded Contexts

- `portfolio`: ciclo de vida de propostas (`Epic`) e decisão executiva.
- `initiative`: iniciativas aprovadas, times e colaboração.
- `ai_learning`: feedback humano e base de conhecimento para melhoria contínua.

## Workflow

Estados do fluxo principal do `Epic`:

1. `IDEA`
2. `STRUCTURE`
3. `AI_ANALYSIS`
4. `BUSINESS_CASE`
5. `GOVERNANCE`
6. `DECISION`
7. `INITIATIVE_BOARD`

## Estrutura Inicial

- `api/openapi.yaml`: contrato HTTP da Fase 1 (MPC).
- `api/swagger.yaml`: especificação Swagger (espelho do OpenAPI).
- `docs/hexagonal-architecture.md`: modelo de domínio e desenho de portas/adapters.
- `docs/use-cases-and-ports.md`: catálogo de use cases e contratos de portas.
- `docs/v2-architecture-blueprint.md`: blueprint da arquitetura V2 (Agent Router, Capability, Skill, Decision/Governance).
- `docs/v2-use-cases-and-ports.md`: catálogo V2 de use cases, ports e eventos.
- `docs/architecture/c4/`: diagramas C4 (`C1`, `C2`, `C3`) da solução completa.
- `db/migrations/001_mpc_1_0_init.sql`: esquema Postgres inicial.
- `db/migrations/004_v2_agentic_core.sql`: esquema inicial da arquitetura agentic V2.
- `db/migrations/005_agent_router_skill_catalog.sql`: extensões V2 para Agent Router + Capability/Skill Catalog.
- `api/openapi-v2.yaml`: contrato preview da API V2.

## Estrutura Hexagonal (src)

```text
src
 ├ domain
 │   ├ epic
 │   ├ approval
 │   ├ initiative
 │   ├ ai
 │   └ resource
 ├ application
 │   ├ usecases
 │   └ services
 ├ ports
 │   ├ repositories
 │   └ integrations
 ├ adapters
 │   ├ http
 │   ├ database
 │   ├ ai
 │   ├ eventbus
 │   └ jira
 └ infrastructure
     ├ config
     └ database
```

## Banco de dados

Aplicar migração:

```bash
psql "$DATABASE_URL" -f db/migrations/001_mpc_1_0_init.sql
```

Ou aplicar todas as migrações em sequência:

```bash
export DATABASE_URL="postgres://user:pass@localhost:5432/leanai"
./scripts/apply-migrations.sh
```

## Bootstrap da aplicação

Composição principal:

- `src/infrastructure/config/buildApp.ts`
- `src/adapters/http/LeanPortfolioHttpHandlers.ts`
- `src/adapters/http/NodeHttpServerAdapter.ts`
- `src/infrastructure/config/startServer.ts`

Execução local:

```bash
npm install
npm run dev
```

Testes:

```bash
npm run typecheck
npm test
```

Com PostgreSQL:

```bash
export APP_STORAGE=postgres
export DATABASE_URL="postgres://user:pass@localhost:5432/leanai"
psql "$DATABASE_URL" -f db/migrations/001_mpc_1_0_init.sql
psql "$DATABASE_URL" -f db/migrations/002_resource_registry_prism.sql
psql "$DATABASE_URL" -f db/migrations/003_governance_and_learning_enhancements.sql
psql "$DATABASE_URL" -f db/migrations/004_v2_agentic_core.sql
psql "$DATABASE_URL" -f db/migrations/005_agent_router_skill_catalog.sql
npm run dev
```

Com autenticação API Key + RBAC:

```bash
export AUTH_ENABLED=true
export AUTH_API_KEYS="admin-key:ADMIN,auditor-key:AUDITOR,svc-key:SERVICE"
npm run dev
```

Convivência técnica V1 + V2 (preview):

```bash
export V2_PREVIEW_ENABLED=true
npm run dev
```

- `V1`: endpoints em `/api/v1/*` (estável)
- `V2 preview`: endpoints em `/api/v2/*` (experimental)

Header:

- `x-api-key: <your-key>`
- `x-request-id: <optional-correlation-id>`

## Docker Compose (API + Postgres + Migrations)

Subir stack completa:

```bash
cp .env.example .env
docker compose up -d --build
```

Endpoints:

- API: `http://localhost:3000`
- Health: `http://localhost:3000/health/live`
- Postgres: `localhost:5432`

Parar:

```bash
docker compose down
```

## Makefile

Comandos principais:

```bash
make install
make lint
make typecheck
make test
make up
make down
make logs
make migrate
make docker-build
make ci-local
make release-checklist
```

Health endpoints:

- `GET /health/live`
- `GET /health/ready`

Formato padrão de erro da API:

```json
{
  "message": "human-readable message",
  "code": "VALIDATION_ERROR | NOT_FOUND | CONFLICT | FORBIDDEN | UNAUTHORIZED | INTERNAL_ERROR"
}
```

## Resource Registry + PRiSM

Migração do módulo:

```bash
psql "$DATABASE_URL" -f db/migrations/002_resource_registry_prism.sql
```

## Gate Policy + Insights + Collaboration Map

Módulos adicionados:

- Gate Policy configurável (`/api/v1/governance/gate-policies`)
- Collaboration Map (`/api/v1/initiative-board/collaboration-map`)
- Insights de outcome e aprovações (`/api/v1/insights/outcomes`, `/api/v1/insights/approvals`)
- Estrutura formal do épico (`PATCH /api/v1/epics/{id}/structure`)

## Integrações Reais (opcional)

LLM:

- `LLM_ENABLED=true`
- `OPENAI_API_KEY=...`
- `OPENAI_MODEL=gpt-4.1-mini` (opcional)
- `OPENAI_BASE_URL=https://api.openai.com` (opcional)

Event bus webhook:

- `EVENTBUS_WEBHOOK_ENABLED=true`
- `EVENTBUS_WEBHOOK_URL=https://...`
- `EVENTBUS_WEBHOOK_TOKEN=...` (opcional)

Jira:

- `JIRA_ENABLED=true`
- `JIRA_BASE_URL=https://<your-domain>.atlassian.net`
- `JIRA_PROJECT_KEY=ABC`
- `JIRA_EMAIL=user@company.com`
- `JIRA_API_TOKEN=...`

Vector knowledge index:

- `VECTOR_ENABLED=true`
- `VECTOR_UPSERT_URL=https://...`
- `VECTOR_API_KEY=...` (opcional)

## AI Learning Loop + Team Registry

Endpoints adicionados na Fase 1:

- `POST/GET /api/v1/ai-assessments/{id}/feedback`
- `POST/GET /api/v1/knowledge-items`
- `POST/GET /api/v1/teams`
- `POST /api/v1/epics/{id}/business-case`
- `GET /api/v1/epics/{id}/artifacts`
- `GET /api/v1/epics/{id}/ai-assessment` (latest + findings)

## CI

Pipeline GitHub Actions em `.github/workflows/ci.yml` executa:

- `npm install`
- `npm run lint`
- `npm run typecheck`
- `npm test`
- build da imagem Docker (`Dockerfile`)

## CD

Pipeline GitHub Actions em `.github/workflows/cd.yml` publica imagem no GHCR:

- `ghcr.io/<owner>/<repo>:<branch>`
- `ghcr.io/<owner>/<repo>:sha-<commit>`
- `ghcr.io/<owner>/<repo>:vX.Y.Z` (quando houver tag)
- `ghcr.io/<owner>/<repo>:latest` (em tags `v*`)

## Release checklist

- Arquivo: `docs/release-checklist-v1.0-mpc.md`

## Estratégia de branches

- Frontend deve seguir em branch dedicada `frontend/*`.
- Backend segue em `main` e branches `backend/*`.
- Referência: `docs/branching-strategy.md`
