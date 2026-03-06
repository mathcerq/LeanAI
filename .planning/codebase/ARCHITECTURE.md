# Architecture

**Analysis Date:** 2026-03-06

## Pattern Overview

**Overall:** Hexagonal Architecture (Ports & Adapters) for the backend; Feature-based architecture for both frontend apps. Monorepo with three independent applications sharing no code.

**Key Characteristics:**
- Backend strictly follows Hexagonal Architecture with domain, ports, adapters, and application layers
- Two Next.js frontend apps (AdminConsole, LeanAIProduct) with similar stack but different concerns
- Command/Use Case pattern for all write operations in the backend
- Query Services for read-only operations separated from use cases
- Dependency injection via constructor injection (manual wiring, no DI framework)
- Domain events published through an EventBus port (in-memory or webhook adapter)
- Gate Policy enforcement as a cross-cutting service that guards Epic stage transitions

## Layers

**Domain Layer:**
- Purpose: Pure domain types, enums, and event definitions. No business logic -- types only.
- Location: `BackEnd/src/domain/`
- Contains: Type definitions per aggregate (epic, initiative, approval, governance, ai, ai_learning, resource)
- Depends on: Nothing
- Used by: All other backend layers

**Ports Layer:**
- Purpose: Defines interfaces (contracts) for repositories and external integrations
- Location: `BackEnd/src/ports/`
- Contains: `BackEnd/src/ports/repositories/index.ts` (16 repository port interfaces), `BackEnd/src/ports/integrations/index.ts` (5 integration port interfaces: IdGenerator, ClockPort, EventBusPort, AiAssessmentPort, VectorKnowledgePort, JiraIntegrationPort)
- Depends on: Domain types
- Used by: Application layer (depends on port interfaces), Adapter layer (implements port interfaces)

**Application Layer:**
- Purpose: Business logic orchestration via Use Cases (commands) and Query Services (reads)
- Location: `BackEnd/src/application/`
- Contains:
  - `BackEnd/src/application/usecases/` - 17 use case classes, one per command
  - `BackEnd/src/application/services/` - 6 query/enforcement services
  - `BackEnd/src/application/commands.ts` - Command DTOs (input types for use cases)
  - `BackEnd/src/application/errors.ts` - AppError class with typed error codes
- Depends on: Ports (interfaces), Domain types
- Used by: HTTP adapter

**Adapters Layer:**
- Purpose: Concrete implementations of port interfaces
- Location: `BackEnd/src/adapters/`
- Contains:
  - `BackEnd/src/adapters/database/inmemory/InMemoryRepositories.ts` - In-memory repository implementations
  - `BackEnd/src/adapters/database/postgres/PostgresRepositories.ts` - PostgreSQL repository implementations
  - `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts` - Raw Node.js HTTP server (no framework)
  - `BackEnd/src/adapters/http/LeanPortfolioHttpHandlers.ts` - HTTP handler class mapping routes to use cases
  - `BackEnd/src/adapters/http/RequestValidators.ts` - Input validation functions
  - `BackEnd/src/adapters/http/ApiKeyAuth.ts` - API key authentication with roles
  - `BackEnd/src/adapters/ai/` - OpenAI and mock AI assessment adapters
  - `BackEnd/src/adapters/eventbus/` - In-memory and webhook event bus adapters
  - `BackEnd/src/adapters/jira/` - Jira HTTP and mock integration adapters
  - `BackEnd/src/adapters/vector/` - HTTP and in-memory vector knowledge adapters
- Depends on: Ports (implements interfaces), Domain types
- Used by: Infrastructure (wiring)

**Infrastructure Layer:**
- Purpose: Application bootstrap, wiring, configuration, and server startup
- Location: `BackEnd/src/infrastructure/`
- Contains:
  - `BackEnd/src/infrastructure/config/buildApp.ts` - Wires in-memory app (all repositories, use cases, services, HTTP handlers)
  - `BackEnd/src/infrastructure/config/buildAppPostgres.ts` - Wires PostgreSQL-backed app
  - `BackEnd/src/infrastructure/config/startServer.ts` - Entry point: selects storage, starts HTTP server
  - `BackEnd/src/infrastructure/config/IntegrationFactory.ts` - Creates integration adapters from env vars
  - `BackEnd/src/infrastructure/config/SystemAdapters.ts` - Clock and ID generator implementations
  - `BackEnd/src/infrastructure/config/AuthConfig.ts` - Parses auth configuration from env
  - `BackEnd/src/infrastructure/database/PostgresClient.ts` - PostgreSQL connection pool wrapper
- Depends on: All layers (wires everything together)
- Used by: Server entry point

**Frontend - LeanAIProduct (Product User Portal):**
- Purpose: Jira-style workspace for Product/Marketing users to manage epics, initiatives, approvals
- Location: `LeanAIProduct/`
- Contains:
  - `LeanAIProduct/app/` - Next.js App Router pages with `(portal)` route group
  - `LeanAIProduct/src/components/` - UI components organized by domain (layout, workspace, dashboard, ai, approvals, initiatives, shared)
  - `LeanAIProduct/src/features/` - Custom hooks per feature domain (epics, dashboard, approvals, analytics, etc.)
  - `LeanAIProduct/src/stores/` - Zustand stores (portal-store, workspace-store, filters-store)
  - `LeanAIProduct/src/lib/` - API client, RBAC roles, utilities
  - `LeanAIProduct/src/types/` - TypeScript type definitions mirroring backend domain
  - `LeanAIProduct/src/providers/` - React context providers (QueryProvider, AppProviders)
- Depends on: BackEnd API

**Frontend - AdminConsole (Admin Panel):**
- Purpose: Administrative console for system configuration, governance, AI platform management
- Location: `AdminConsole/`
- Contains:
  - `AdminConsole/app/` - Next.js App Router with `(admin)` route group and catch-all `[...slug]` route
  - `AdminConsole/src/components/module/` - Data-driven module pages with runtime panels per route
  - `AdminConsole/src/components/module/runtime/` - 14 runtime panel components for live API interaction
  - `AdminConsole/src/config/modules.ts` - Route specification registry mapping routes to endpoints and components
  - `AdminConsole/src/config/navigation.ts` - Navigation structure definition
  - `AdminConsole/src/store/` - Zustand auth store
  - `AdminConsole/src/lib/api/` - API client layer
- Depends on: BackEnd API

## Data Flow

**Epic Lifecycle (Primary Flow):**

1. User submits epic via POST `/api/v1/epics` -> `NodeHttpServerAdapter` parses request, validates with `RequestValidators`
2. `LeanPortfolioHttpHandlers.createEpic()` calls `SubmitEpicUseCase.execute()`
3. Use case validates input, creates Epic entity with stage=IDEA, persists via `EpicRepositoryPort`, publishes `EpicCreated` event via `EventBusPort`
4. Epic progresses through stages: IDEA -> STRUCTURE -> AI_ANALYSIS -> BUSINESS_CASE -> GOVERNANCE -> DECISION -> INITIATIVE_BOARD
5. Each stage transition is guarded by `GatePolicyEnforcementService.enforceTransition()` which checks maturity score, required approvals, assessments, artifacts, and executive decisions
6. When decision is APPROVED, `RecordDecisionUseCase` auto-publishes initiative via `PublishInitiativeUseCase`, optionally creating Jira epic/stories via `JiraIntegrationPort`

**Frontend Data Flow (LeanAIProduct):**

1. Feature hooks (e.g., `useEpics` in `LeanAIProduct/src/features/epics/useEpics.ts`) use TanStack Query with `portalApi` methods
2. `portalApi` (`LeanAIProduct/src/lib/api/portal-api.ts`) calls `apiFetch` (`LeanAIProduct/src/lib/api/client.ts`)
3. `apiFetch` sends HTTP requests to `NEXT_PUBLIC_API_BASE_URL` (defaults to `http://localhost:3000`) with optional API key header
4. Mutations invalidate query cache on success for automatic refetch

**State Management:**
- Backend: Stateless request handling; all state in repositories (in-memory maps or PostgreSQL)
- Frontend: Zustand for client-side UI state (role, sidebar, filters, workspace), TanStack Query for server state cache
- `usePortalStore` (`LeanAIProduct/src/stores/portal-store.ts`) persists role and sidebar state to localStorage

## Key Abstractions

**Use Cases (Command Handlers):**
- Purpose: Each use case encapsulates one business operation
- Examples: `BackEnd/src/application/usecases/SubmitEpicUseCase.ts`, `BackEnd/src/application/usecases/RunAiAssessmentUseCase.ts`, `BackEnd/src/application/usecases/RecordDecisionUseCase.ts`
- Pattern: Constructor receives port interfaces; `execute(command)` method performs validation, domain logic, persistence, event publishing

**Repository Ports:**
- Purpose: Abstract data persistence behind interfaces
- Examples: `EpicRepositoryPort`, `ApprovalRepositoryPort`, `GatePolicyRepositoryPort` in `BackEnd/src/ports/repositories/index.ts`
- Pattern: CRUD-style interfaces with save, get, list methods returning domain types

**Integration Ports:**
- Purpose: Abstract external system communication
- Examples: `AiAssessmentPort`, `EventBusPort`, `JiraIntegrationPort`, `VectorKnowledgePort` in `BackEnd/src/ports/integrations/index.ts`
- Pattern: Each has a mock adapter (for dev/test) and a real adapter (for production)

**AppError:**
- Purpose: Typed application errors with HTTP status mapping
- Location: `BackEnd/src/application/errors.ts`
- Pattern: Error codes (VALIDATION_ERROR, NOT_FOUND, CONFLICT, FORBIDDEN, UNAUTHORIZED, INTERNAL_ERROR) auto-map to HTTP status codes

**Route Specifications (AdminConsole):**
- Purpose: Data-driven UI generation from route metadata
- Location: `AdminConsole/src/config/modules.ts`
- Pattern: Each route maps to a title, module, expected API endpoints, and component names. The `[...slug]` catch-all route renders the appropriate `ModulePage` based on path matching.

**Feature Hooks (LeanAIProduct):**
- Purpose: Encapsulate data fetching and mutations per domain feature
- Examples: `LeanAIProduct/src/features/epics/useEpics.ts`, `LeanAIProduct/src/features/dashboard/useDashboardSummary.ts`
- Pattern: Custom hooks wrapping TanStack Query's `useQuery`/`useMutation` with `portalApi` calls

## Entry Points

**Backend Server:**
- Location: `BackEnd/src/infrastructure/config/startServer.ts`
- Triggers: `npm run dev` (via `tsx`)
- Responsibilities: Reads `APP_STORAGE` env to select in-memory or Postgres mode, builds the app graph, configures auth, starts Node.js HTTP server on `PORT` (default 3000)

**LeanAIProduct App:**
- Location: `LeanAIProduct/app/layout.tsx` (root layout), `LeanAIProduct/app/(portal)/layout.tsx` (portal shell)
- Triggers: `npm run dev` (Next.js on port 3002)
- Responsibilities: Renders PortalShell with sidebar/topbar, wraps children in AppProviders (QueryProvider)

**AdminConsole App:**
- Location: `AdminConsole/app/layout.tsx` (root layout), `AdminConsole/app/(admin)/layout.tsx` (admin shell)
- Triggers: `npm run dev` (Next.js on port 3001)
- Responsibilities: Renders AppShell with sidebar, route-based module pages via catch-all slug

**Local Runner Scripts:**
- Location: `scripts/run-local.sh` (backend + AdminConsole), `scripts/run-product-portal.sh` (backend + LeanAIProduct)
- Triggers: Manual execution
- Responsibilities: Validate prerequisites, start Docker Compose for backend, wait for healthcheck, start frontend

## Error Handling

**Strategy:** Typed error propagation from use cases to HTTP responses

**Patterns:**
- Use cases throw `AppError` with specific codes for business rule violations (e.g., `CONFLICT` for gate policy violations, `NOT_FOUND` for missing entities)
- `LeanPortfolioHttpHandlers.toError()` converts `AppError` instances to `{ status, body: { message, code } }` responses
- `NodeHttpServerAdapter` catches unhandled errors at the route level: `AppError` instances return their status/code, other errors return 400 with `VALIDATION_ERROR`
- Frontend `apiFetch` throws `ApiError` with status and payload for non-OK responses
- Validation errors in request validators return `{ ok: false, message }` and are converted to 422 responses

## Cross-Cutting Concerns

**Logging:** Structured JSON logging via custom `ServerLogger` interface in `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`. Logs include `requestId`, `method`, `path`, `status`, `durationMs`, and `role`. Default implementation uses `console.log`/`console.warn`/`console.error`.

**Validation:** Two layers -- `RequestValidators` in the HTTP adapter validate request shape (required fields, types), while use cases validate business rules via `assert()` helper from `BackEnd/src/application/usecases/_shared.ts`.

**Authentication:** API key-based auth via `x-api-key` header. `ApiKeyAuth` adapter maps keys to roles (ADMIN, AUDITOR, SERVICE). Auth is optional (disabled by default). Role-based route guards in `NodeHttpServerAdapter` via `guard()` function. Frontend sends API key via `NEXT_PUBLIC_API_KEY` env var.

**Authorization:** Role-based access control. Backend guards specific routes (governance, teams, knowledge, resources, insights, access-logs) to specific roles. Frontend has `RoleGuard` component (`LeanAIProduct/src/components/layout/RoleGuard.tsx`) and RBAC utilities (`LeanAIProduct/src/lib/rbac/roles.ts`).

**Request Tracking:** Every HTTP request gets an `x-request-id` (from header or auto-generated UUID). Included in response headers and all log entries.

---

*Architecture analysis: 2026-03-06*
