# Codebase Structure

**Analysis Date:** 2026-03-06

## Directory Layout

```
LeanAI/                              # Monorepo root
├── BackEnd/                         # Backend API (Hexagonal Architecture)
│   ├── api/                         # OpenAPI spec
│   ├── db/
│   │   └── migrations/              # PostgreSQL migration SQL files
│   ├── docs/                        # Technical documentation
│   ├── scripts/                     # Backend-specific scripts
│   ├── src/
│   │   ├── adapters/                # Port implementations
│   │   │   ├── ai/                  # AI assessment adapters (OpenAI, Mock)
│   │   │   ├── database/
│   │   │   │   ├── inmemory/        # In-memory repository implementations
│   │   │   │   └── postgres/        # PostgreSQL repository implementations
│   │   │   ├── eventbus/            # Event bus adapters (InMemory, Webhook)
│   │   │   ├── http/                # HTTP server, handlers, validators, auth
│   │   │   ├── jira/                # Jira integration adapters (HTTP, Mock)
│   │   │   └── vector/              # Vector knowledge adapters (HTTP, InMemory)
│   │   ├── application/
│   │   │   ├── usecases/            # 17 use case classes (one per command)
│   │   │   ├── services/            # Query services and enforcement services
│   │   │   ├── commands.ts          # Command DTOs
│   │   │   └── errors.ts            # AppError class
│   │   ├── domain/                  # Domain types (pure interfaces/enums)
│   │   │   ├── ai/types.ts
│   │   │   ├── ai_learning/types.ts
│   │   │   ├── approval/types.ts
│   │   │   ├── epic/types.ts
│   │   │   ├── governance/types.ts
│   │   │   ├── initiative/types.ts
│   │   │   ├── resource/types.ts
│   │   │   └── events.ts            # Domain event type definitions
│   │   ├── infrastructure/
│   │   │   ├── config/              # Bootstrap, wiring, server startup
│   │   │   └── database/            # PostgreSQL client wrapper
│   │   └── ports/
│   │       ├── integrations/index.ts  # Integration port interfaces
│   │       └── repositories/index.ts  # Repository port interfaces
│   ├── tests/
│   │   ├── http/                    # HTTP-level integration tests
│   │   └── application/             # Application-level unit tests
│   ├── docker-compose.yml           # Postgres + migrations + API services
│   ├── Dockerfile                   # Backend container image
│   ├── package.json
│   └── tsconfig.json
├── AdminConsole/                    # Admin frontend (Next.js)
│   ├── app/
│   │   ├── layout.tsx               # Root layout
│   │   ├── page.tsx                 # Root page (redirects)
│   │   ├── not-found.tsx
│   │   └── (admin)/
│   │       ├── layout.tsx           # Admin shell layout
│   │       ├── dashboard/page.tsx   # Dashboard page
│   │       └── [...slug]/page.tsx   # Catch-all for module pages
│   ├── prd/                         # Product requirements docs
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/              # AppShell, Sidebar, Topbar, RoleGuard
│   │   │   ├── module/
│   │   │   │   ├── ModulePage.tsx    # Generic data-driven module page
│   │   │   │   └── runtime/         # 14 runtime panel components
│   │   │   └── ui/                  # Reusable UI primitives
│   │   ├── config/
│   │   │   ├── modules.ts           # Route spec registry (routes -> endpoints -> components)
│   │   │   └── navigation.ts        # Sidebar navigation structure
│   │   ├── lib/
│   │   │   ├── api/
│   │   │   │   ├── client.ts        # Base API fetch wrapper
│   │   │   │   ├── leanai.ts        # Typed API methods
│   │   │   │   └── generated/       # OpenAPI-generated types
│   │   │   └── rbac.ts              # Role-based access control
│   │   ├── providers/
│   │   │   ├── AppProviders.tsx
│   │   │   └── QueryProvider.tsx
│   │   ├── store/
│   │   │   └── auth-store.ts        # Zustand auth state
│   │   └── types/
│   │       └── auth.ts
│   ├── package.json
│   └── tailwind.config.ts
├── LeanAIProduct/                   # Product User Portal (Next.js)
│   ├── app/
│   │   ├── layout.tsx               # Root layout with AppProviders
│   │   ├── page.tsx                 # Root page (redirects to dashboard)
│   │   ├── not-found.tsx
│   │   └── (portal)/
│   │       ├── layout.tsx           # Portal shell layout
│   │       ├── dashboard/page.tsx
│   │       ├── my-initiatives/page.tsx
│   │       ├── epics/
│   │       │   └── [epicId]/page.tsx  # Epic workspace (detail page)
│   │       ├── initiative-board/page.tsx
│   │       ├── approval-center/page.tsx
│   │       └── analytics/page.tsx
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/              # PortalShell, PortalSidebar, PortalTopbar, RoleGuard
│   │   │   ├── workspace/           # Epic workspace components (detail page panels)
│   │   │   ├── dashboard/           # Dashboard widgets (KpiCard, charts, tables)
│   │   │   ├── ai/                  # AI advisor components (chat, recommendations)
│   │   │   ├── approvals/           # Approval queue table
│   │   │   ├── initiatives/         # Initiative list/kanban/filters
│   │   │   └── shared/              # Reusable shared components (badges, cards, states)
│   │   ├── features/                # Feature hooks (data fetching per domain)
│   │   │   ├── ai-analysis/useAiAnalysis.ts
│   │   │   ├── analytics/useAnalytics.ts
│   │   │   ├── approvals/useApprovalCenter.ts
│   │   │   ├── business-case/useBusinessCase.ts
│   │   │   ├── dashboard/useDashboardSummary.ts
│   │   │   ├── documents/useDocuments.ts
│   │   │   ├── epics/useEpics.ts
│   │   │   ├── governance/useGovernance.ts
│   │   │   └── initiative-board/useInitiativeBoard.ts
│   │   ├── stores/
│   │   │   ├── portal-store.ts      # UI state (role, sidebar, nav, feature flags)
│   │   │   ├── workspace-store.ts   # Epic workspace state
│   │   │   └── filters-store.ts     # List filter state
│   │   ├── lib/
│   │   │   ├── api/
│   │   │   │   ├── client.ts        # Base API fetch wrapper (apiFetch)
│   │   │   │   ├── portal-api.ts    # Typed API methods for portal
│   │   │   │   ├── mock-adapters.ts # Mock data for development
│   │   │   │   └── generated/       # OpenAPI-generated types
│   │   │   ├── auth/session.ts      # Session utilities
│   │   │   ├── rbac/roles.ts        # Portal role definitions and permissions
│   │   │   └── utils/format.ts      # Formatting helpers
│   │   ├── providers/
│   │   │   ├── AppProviders.tsx
│   │   │   └── QueryProvider.tsx
│   │   ├── types/                   # Domain type definitions (mirrors backend)
│   │   │   ├── epic.ts
│   │   │   ├── initiative.ts
│   │   │   ├── approval.ts
│   │   │   └── analysis.ts
│   │   └── mocks/                   # Mock data files
│   ├── package.json
│   └── tailwind.config.ts
├── scripts/
│   ├── run-local.sh                 # Start backend + AdminConsole
│   └── run-product-portal.sh        # Start backend + LeanAIProduct
├── .github/                         # GitHub config (repo level)
├── .planning/                       # Planning and analysis docs
└── README.md                        # Monorepo overview
```

## Directory Purposes

**`BackEnd/src/domain/`:**
- Purpose: Pure type definitions for domain aggregates
- Contains: One subdirectory per aggregate, each with a `types.ts` file; plus `events.ts` for domain event types
- Key files: `BackEnd/src/domain/epic/types.ts` (Epic, EpicStage, Artifact, Decision), `BackEnd/src/domain/initiative/types.ts`, `BackEnd/src/domain/resource/types.ts`

**`BackEnd/src/ports/`:**
- Purpose: Interface definitions that decouple application logic from infrastructure
- Contains: Two index files exporting all port interfaces
- Key files: `BackEnd/src/ports/repositories/index.ts` (16 repository interfaces), `BackEnd/src/ports/integrations/index.ts` (5 integration interfaces)

**`BackEnd/src/adapters/`:**
- Purpose: Concrete implementations of port interfaces
- Contains: Subdirectories per integration concern (database, http, ai, eventbus, jira, vector)
- Key files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts` (HTTP routing), `BackEnd/src/adapters/http/LeanPortfolioHttpHandlers.ts` (handler class)

**`BackEnd/src/application/usecases/`:**
- Purpose: One class per business command, orchestrating domain logic
- Contains: 17 use case files plus `_shared.ts` (assert helper)
- Key files: `BackEnd/src/application/usecases/SubmitEpicUseCase.ts`, `BackEnd/src/application/usecases/RunAiAssessmentUseCase.ts`

**`BackEnd/src/application/services/`:**
- Purpose: Query services (read-only) and enforcement services
- Contains: 6 service files
- Key files: `BackEnd/src/application/services/GatePolicyEnforcementService.ts`, `BackEnd/src/application/services/QueryServices.ts`

**`BackEnd/src/infrastructure/config/`:**
- Purpose: Application composition root -- wires all dependencies together
- Contains: Bootstrap, build functions, server startup, integration factory, auth config
- Key files: `BackEnd/src/infrastructure/config/buildApp.ts` (in-memory wiring), `BackEnd/src/infrastructure/config/startServer.ts` (entry point)

**`LeanAIProduct/src/features/`:**
- Purpose: Custom React hooks that encapsulate data fetching and mutations per feature domain
- Contains: One file per feature, each exporting hooks using TanStack Query
- Key files: `LeanAIProduct/src/features/epics/useEpics.ts`, `LeanAIProduct/src/features/dashboard/useDashboardSummary.ts`

**`LeanAIProduct/src/components/workspace/`:**
- Purpose: Components for the epic detail/workspace page (the core user experience)
- Contains: Panel components for each tab/section of the epic workspace
- Key files: `LeanAIProduct/src/components/workspace/OverviewForm.tsx`, `LeanAIProduct/src/components/workspace/AiInsightsPanel.tsx`, `LeanAIProduct/src/components/workspace/ApprovalWorkflowPanel.tsx`

**`AdminConsole/src/components/module/runtime/`:**
- Purpose: Runtime panels that provide live API interaction within admin module pages
- Contains: 14 panel components, one per admin module area
- Key files: `AdminConsole/src/components/module/runtime/GatePoliciesRuntimePanel.tsx`, `AdminConsole/src/components/module/runtime/ResourceRegistryRuntimePanel.tsx`

## Key File Locations

**Entry Points:**
- `BackEnd/src/infrastructure/config/startServer.ts`: Backend HTTP server entry point
- `LeanAIProduct/app/layout.tsx`: Product portal root layout
- `AdminConsole/app/layout.tsx`: Admin console root layout
- `scripts/run-local.sh`: One-command local development runner (backend + admin)
- `scripts/run-product-portal.sh`: One-command local runner (backend + portal)

**Configuration:**
- `BackEnd/docker-compose.yml`: Docker services (Postgres, migrations, API)
- `BackEnd/.env.example`: Required environment variables
- `BackEnd/package.json`: Backend dependencies and scripts
- `LeanAIProduct/package.json`: Product portal dependencies
- `AdminConsole/package.json`: Admin console dependencies
- `BackEnd/tsconfig.json`: TypeScript configuration for backend

**Core Logic:**
- `BackEnd/src/application/usecases/`: All business commands
- `BackEnd/src/application/services/GatePolicyEnforcementService.ts`: Stage transition gates
- `BackEnd/src/application/commands.ts`: Command DTO definitions
- `BackEnd/src/adapters/http/LeanPortfolioHttpHandlers.ts`: HTTP handler orchestration
- `BackEnd/src/infrastructure/config/IntegrationFactory.ts`: External service adapter selection

**API Contract:**
- `BackEnd/api/`: OpenAPI specification (shared between frontend apps)
- `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`: Route definitions (line-by-line URL matching)
- `LeanAIProduct/src/lib/api/portal-api.ts`: Frontend API client methods
- `AdminConsole/src/lib/api/leanai.ts`: Admin API client methods

**Testing:**
- `BackEnd/tests/http/`: HTTP integration tests
- `BackEnd/tests/application/`: Application-level unit tests

## Naming Conventions

**Files:**
- Backend domain types: `types.ts` inside aggregate directory (e.g., `domain/epic/types.ts`)
- Backend use cases: `PascalCaseUseCase.ts` (e.g., `SubmitEpicUseCase.ts`)
- Backend services: `PascalCaseService.ts` (e.g., `GatePolicyEnforcementService.ts`)
- Backend adapters: `PascalCaseAdapter.ts` (e.g., `OpenAiAssessmentAdapter.ts`, `InMemoryRepositories.ts`)
- Frontend components: `PascalCase.tsx` (e.g., `PortalShell.tsx`, `KpiCard.tsx`)
- Frontend hooks: `useCamelCase.ts` (e.g., `useEpics.ts`, `useDashboardSummary.ts`)
- Frontend stores: `kebab-case-store.ts` (e.g., `portal-store.ts`, `filters-store.ts`)
- Frontend types: `kebab-case.ts` (e.g., `epic.ts`, `approval.ts`)
- Next.js pages: `page.tsx` inside route directory

**Directories:**
- Backend: `camelCase` or `snake_case` for domain aggregates (e.g., `ai_learning/`)
- Frontend: `kebab-case` for feature directories (e.g., `ai-analysis/`, `business-case/`)
- Next.js route groups: Parenthesized (e.g., `(portal)/`, `(admin)/`)
- Next.js dynamic routes: Bracketed (e.g., `[epicId]/`, `[...slug]/`)

## Where to Add New Code

**New Backend Use Case:**
- Command DTO: Add interface to `BackEnd/src/application/commands.ts`
- Use case class: Create `BackEnd/src/application/usecases/NewFeatureUseCase.ts`
- HTTP handler method: Add to `BackEnd/src/adapters/http/LeanPortfolioHttpHandlers.ts`
- HTTP route: Add to `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`
- Request validator: Add to `BackEnd/src/adapters/http/RequestValidators.ts`
- Wire in builder: Add to `BackEnd/src/infrastructure/config/buildApp.ts` (and `buildAppPostgres.ts`)

**New Backend Domain Aggregate:**
- Types: Create `BackEnd/src/domain/new_aggregate/types.ts`
- Repository port: Add interface to `BackEnd/src/ports/repositories/index.ts`
- In-memory implementation: Add to `BackEnd/src/adapters/database/inmemory/InMemoryRepositories.ts`
- Postgres implementation: Add to `BackEnd/src/adapters/database/postgres/PostgresRepositories.ts`
- Migration: Create `BackEnd/db/migrations/NNN_description.sql`

**New Integration Adapter:**
- Port interface: Add to `BackEnd/src/ports/integrations/index.ts`
- Mock adapter: Create `BackEnd/src/adapters/[name]/MockXxxAdapter.ts`
- Real adapter: Create `BackEnd/src/adapters/[name]/XxxAdapter.ts`
- Factory: Add to `BackEnd/src/infrastructure/config/IntegrationFactory.ts`

**New LeanAIProduct Page:**
- Page: Create `LeanAIProduct/app/(portal)/new-page/page.tsx`
- Feature hook: Create `LeanAIProduct/src/features/new-feature/useNewFeature.ts`
- Components: Create in `LeanAIProduct/src/components/new-feature/`
- API method: Add to `LeanAIProduct/src/lib/api/portal-api.ts`
- Navigation: Update `LeanAIProduct/src/components/layout/portal-navigation.ts`

**New AdminConsole Module:**
- Route spec: Add entry to `AdminConsole/src/config/modules.ts`
- Navigation: Add to `AdminConsole/src/config/navigation.ts`
- Runtime panel: Create `AdminConsole/src/components/module/runtime/NewModuleRuntimePanel.tsx`
- Register panel: Add to `AdminConsole/src/components/module/runtime/RouteRuntimePanels.tsx`

**New Shared Component (LeanAIProduct):**
- Create in `LeanAIProduct/src/components/shared/`

**New Type Definition (LeanAIProduct):**
- Create in `LeanAIProduct/src/types/`

## Special Directories

**`BackEnd/db/migrations/`:**
- Purpose: PostgreSQL schema migration SQL files
- Generated: No (hand-written)
- Committed: Yes
- Note: Applied sequentially by `docker-compose.yml` migrate service. Files named `NNN_description.sql`.

**`LeanAIProduct/src/lib/api/generated/`:**
- Purpose: Auto-generated TypeScript types from OpenAPI spec
- Generated: Yes (via `npm run generate:api` using `openapi-typescript-codegen`)
- Committed: Yes
- Source: `BackEnd/api/openapi.yaml`

**`AdminConsole/src/lib/api/generated/`:**
- Purpose: Auto-generated TypeScript types from OpenAPI spec
- Generated: Yes (via `npm run generate:api`)
- Committed: Yes
- Source: `BackEnd/api/openapi.yaml`

**`LeanAIProduct/src/mocks/`:**
- Purpose: Mock data for development without backend
- Generated: No
- Committed: Yes

**`AdminConsole/prd/`:**
- Purpose: Product requirements documentation
- Generated: No
- Committed: Yes

**`.planning/`:**
- Purpose: Planning and codebase analysis documents (used by GSD tooling)
- Generated: Yes (by codebase mapping)
- Committed: Yes

---

*Structure analysis: 2026-03-06*
