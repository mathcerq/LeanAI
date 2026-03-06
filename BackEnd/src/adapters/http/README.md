# HTTP Adapters

Controllers e mapeamento de requests/responses para use cases.

Regras de adapter:

- Validação de payload em runtime (`422`) antes dos use cases.
- Validação de `uuid` em path/query params.
- Auth opcional por API key (`x-api-key`) com RBAC por endpoint.
- `x-request-id` propagado na resposta (gerado se ausente).
- Logs estruturados por request (status + duração).
- Health checks: `/health/live` e `/health/ready`.

Rotas disponíveis no `NodeHttpServerAdapter`:

- `POST /api/v1/epics`
- `GET /api/v1/epics`
- `GET /api/v1/epics/{id}`
- `PATCH /api/v1/epics/{id}/structure`
- `GET /api/v1/epics/{id}/ai-assessment`
- `POST /api/v1/epics/{id}/ai-assessment`
- `POST /api/v1/epics/{id}/business-case`
- `GET /api/v1/epics/{id}/artifacts`
- `POST /api/v1/epics/{id}/approvals`
- `POST /api/v1/epics/{id}/decision`
- `GET /api/v1/initiative-board`
- `GET /api/v1/initiative-board/collaboration-map?initiative_id=`
- `POST /api/v1/initiatives/{id}/join`
- `POST /api/v1/teams`
- `GET /api/v1/teams`
- `GET /api/v1/governance/gate-policies`
- `POST /api/v1/governance/gate-policies`
- `GET /api/v1/insights/outcomes`
- `GET /api/v1/insights/approvals`
- `POST /api/v1/ai-assessments/{id}/feedback`
- `GET /api/v1/ai-assessments/{id}/feedback`
- `POST /api/v1/knowledge-items`
- `GET /api/v1/knowledge-items`
- `POST /api/v1/resource-registry/resources`
- `GET /api/v1/resource-registry/resources`
- `POST /api/v1/resource-registry/services`
- `GET /api/v1/resource-registry/services`
- `POST /api/v1/resource-registry/mappings`
- `GET /api/v1/resource-registry/services/{id}/resources`
- `POST /api/v1/resource-registry/access-logs`
- `GET /api/v1/resource-registry/access-logs?service_id=&resource_id=`
