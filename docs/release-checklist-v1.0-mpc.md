# Release Checklist - v1.0 MPC

## 1. Qualidade de código
- [ ] `npm run lint` executado sem erros
- [ ] `npm run typecheck` executado sem erros
- [ ] `npm test` executado com sucesso
- [ ] OpenAPI e Swagger sincronizados (`api/openapi.yaml` == `api/swagger.yaml`)

## 2. Banco de dados
- [ ] Migração `001_mpc_1_0_init.sql` aplicada
- [ ] Migração `002_resource_registry_prism.sql` aplicada
- [ ] Migração `003_governance_and_learning_enhancements.sql` aplicada
- [ ] Health check de banco validado (`/health/ready`)

## 3. Fluxo de negócio MPC
- [ ] Criar Epic (`POST /api/v1/epics`)
- [ ] Estruturar Epic (`PATCH /api/v1/epics/{id}/structure`)
- [ ] Rodar AI assessment (`POST /api/v1/epics/{id}/ai-assessment`)
- [ ] Gerar business case (`POST /api/v1/epics/{id}/business-case`)
- [ ] Aprovações por área (`POST /api/v1/epics/{id}/approvals`)
- [ ] Registrar decisão executiva (`POST /api/v1/epics/{id}/decision`)
- [ ] Validar publicação no initiative board (`GET /api/v1/initiative-board`)

## 4. Governança e insights
- [ ] Gate policies consultáveis e atualizáveis
- [ ] Collaboration map retornando dados
- [ ] Outcome insights e approval insights retornando dados

## 5. Resource Registry + PRiSM
- [ ] Recursos cadastrados
- [ ] Serviços cadastrados
- [ ] Mapeamentos criados
- [ ] Logs de acesso com PRiSM registrados
- [ ] Regras PRiSM de bloqueio validadas

## 6. Segurança e operação
- [ ] `AUTH_ENABLED=true` validado em ambiente alvo
- [ ] Chaves API por papel (`ADMIN`, `AUDITOR`, `SERVICE`) configuradas
- [ ] Logs HTTP com `x-request-id` validados

## 7. Deploy
- [ ] Imagem Docker construída
- [ ] Pipeline CI verde
- [ ] Pipeline CD publicou imagem no GHCR
- [ ] Tag de release criada (`v1.0.0` ou superior)
