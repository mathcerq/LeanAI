# Configuration

Configuração de ambiente e bootstrap da aplicação.

Entrypoints:

- `src/infrastructure/config/bootstrap.ts` (factory in-memory)
- `src/infrastructure/config/startServer.ts` (HTTP server Node)
- `src/infrastructure/config/IntegrationFactory.ts` (seleção de integrações reais/mock)

Seleção de storage:

- `APP_STORAGE=memory` (default)
- `APP_STORAGE=postgres` (requer `DATABASE_URL`)

Autenticação:

- `AUTH_ENABLED=true|false` (default `false`)
- `AUTH_API_KEYS` formato `key:ROLE,key2:ROLE` com roles:
  - `ADMIN`
  - `AUDITOR`
  - `SERVICE`
  - `USER`

Integrações opcionais:

- LLM real:
  - `LLM_ENABLED=true`
  - `OPENAI_API_KEY`
  - `OPENAI_MODEL` (opcional)
  - `OPENAI_BASE_URL` (opcional)
- Event bus webhook:
  - `EVENTBUS_WEBHOOK_ENABLED=true`
  - `EVENTBUS_WEBHOOK_URL`
  - `EVENTBUS_WEBHOOK_TOKEN` (opcional)
- Jira:
  - `JIRA_ENABLED=true`
  - `JIRA_BASE_URL`
  - `JIRA_PROJECT_KEY`
  - `JIRA_EMAIL`
  - `JIRA_API_TOKEN`
- Vector index:
  - `VECTOR_ENABLED=true`
  - `VECTOR_UPSERT_URL`
  - `VECTOR_API_KEY` (opcional)
