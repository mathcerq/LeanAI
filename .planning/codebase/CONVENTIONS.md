# Coding Conventions

**Analysis Date:** 2026-03-06

## Project Structure

This is a monorepo with three applications:
- **BackEnd** (`BackEnd/`) - Node.js API server (TypeScript, no framework)
- **AdminConsole** (`AdminConsole/`) - Next.js admin dashboard
- **LeanAIProduct** (`LeanAIProduct/`) - Next.js product user portal

## Naming Patterns

**Files (BackEnd):**
- Use PascalCase for classes/modules: `StructureEpicUseCase.ts`, `InMemoryRepositories.ts`
- Use PascalCase for adapters: `NodeHttpServerAdapter.ts`, `MockAiAssessmentAdapter.ts`
- Use camelCase for shared/utility modules: `commands.ts`, `errors.ts`
- Prefix shared use-case helpers with underscore: `_shared.ts`
- Test files use the tested module name + `.test.ts`: `StructureEpicUseCase.test.ts`

**Files (Frontend - LeanAIProduct & AdminConsole):**
- Use PascalCase for React components: `OverviewForm.tsx`, `StatusBadge.tsx`, `PortalShell.tsx`
- Use camelCase for hooks: `useEpics.ts`, `useAiAnalysis.ts`, `useApprovalCenter.ts`
- Use kebab-case for stores: `workspace-store.ts`, `portal-store.ts`, `filters-store.ts`
- Use kebab-case for utility files: `portal-api.ts`, `mock-adapters.ts`, `portal-navigation.ts`
- Use kebab-case for feature directories: `ai-analysis/`, `business-case/`, `initiative-board/`

**Functions:**
- Use camelCase for all functions and methods: `saveEpic()`, `getEpicById()`, `listEpics()`
- Use `use` prefix for React hooks: `useEpics()`, `useWorkspaceStore()`
- Use verb-first naming for use cases: `execute()` (single entry point per use case class)
- Use `validate` prefix for validators: `validateCreateEpicRequest()`

**Variables:**
- Use camelCase for variables and parameters: `epicId`, `maturityScore`, `requestId`
- Use UPPER_SNAKE_CASE for constants: `UUID_REGEX`, `ADMIN_KEY`, `SERVICE_ID`
- Use `readonly` modifier for class fields that should not change

**Types:**
- Use PascalCase for types and interfaces: `Epic`, `EpicStage`, `AppErrorCode`
- Suffix port interfaces with `Port`: `EpicRepositoryPort`, `ClockPort`, `EventBusPort`
- Suffix repository ports with `RepositoryPort`: `EpicRepositoryPort`, `TeamRepositoryPort`
- Use `type` for type aliases and union types: `type UUID = string`, `type AppErrorCode = "..." | "..."`
- Use `interface` for object shapes and contracts: `interface Epic { ... }`
- Use `enum` for finite domain values in backend: `enum EpicStage { IDEA = "IDEA", ... }`
- Use string literal union types for the same values in frontend: `type EpicStage = "IDEA" | "STRUCTURE" | ...`

**API payloads (HTTP layer):**
- Use snake_case for JSON request/response field names: `market_opportunity`, `team_id`, `base_url`
- Use camelCase for internal domain models: `marketOpportunity`, `teamId`, `baseUrl`
- Conversion happens in the HTTP handler/validator layer

## Code Style

**Formatting:**
- No Prettier configured; formatting relies on editor defaults
- Indent with 2 spaces (observed across all files)
- Use double quotes for strings (TypeScript)
- Trailing commas used in multi-line structures
- Line length is ~120 characters max (soft limit)

**Linting:**
- BackEnd: `@typescript-eslint/parser` + `@typescript-eslint/eslint-plugin` with no custom rules (`BackEnd/.eslintrc.cjs`)
- Frontend apps: `next/core-web-vitals` ESLint config (`AdminConsole/.eslintrc.json`, `LeanAIProduct/.eslintrc.json`)

**TypeScript strictness:**
- `strict: true` in all `tsconfig.json` files
- BackEnd targets `ES2022` with `NodeNext` module resolution
- Frontend targets `ES2022` with `bundler` module resolution

## Import Organization

**Order (BackEnd):**
1. Node.js built-in modules: `import { randomUUID } from "node:crypto";`
2. Local project imports using relative paths: `import { Epic } from "../../domain/epic/types";`

**Order (Frontend):**
1. Third-party packages: `import { useForm } from "react-hook-form";`
2. Local imports using `@/` path alias: `import { portalApi } from "@/lib/api/portal-api";`

**Path Aliases:**
- Frontend apps use `@/*` mapped to `./src/*` (configured in `tsconfig.json`)
- BackEnd uses relative paths only (no aliases)

**Barrel Files:**
- Use `index.ts` barrel files for ports: `BackEnd/src/ports/repositories/index.ts`
- Do NOT use barrel files for components or features in the frontend

## Error Handling

**BackEnd patterns:**

Use the custom `AppError` class with semantic error codes:
```typescript
// BackEnd/src/application/errors.ts
throw new AppError("epic not found", { code: "NOT_FOUND" });
throw new AppError("invalid input", { code: "VALIDATION_ERROR" });
throw new AppError("access denied", { code: "FORBIDDEN" });
```

Use the `assert()` helper for precondition checks in use cases:
```typescript
// BackEnd/src/application/usecases/_shared.ts
assert(epic, "epic not found", "NOT_FOUND");
assert(epic.stage === EpicStage.IDEA, "wrong stage", "CONFLICT");
```

HTTP layer catches `AppError` and maps to HTTP status codes:
```typescript
// BackEnd/src/adapters/http/NodeHttpServerAdapter.ts
if (isAppError(error)) {
  return respond(error.status, { message: error.message, code: error.code });
}
```

Error codes map to HTTP statuses: `VALIDATION_ERROR` -> 400, `NOT_FOUND` -> 404, `CONFLICT` -> 409, `FORBIDDEN` -> 403, `UNAUTHORIZED` -> 401, `INTERNAL_ERROR` -> 500.

**Frontend patterns:**

Use a custom `ApiError` class for HTTP errors:
```typescript
// LeanAIProduct/src/lib/api/client.ts
throw new ApiError(response.status, payload);
```

React Query handles error state via `epicsQuery.error` / `epicsQuery.isError`.

Some API methods use try/catch with fallback endpoints:
```typescript
// LeanAIProduct/src/lib/api/portal-api.ts
try {
  return await apiFetch<T>("/api/v1/governance/gate-policies");
} catch {
  return apiFetch<T>("/api/v1/gate-policies");
}
```

## Logging

**Framework:** Console-based JSON structured logging (BackEnd only)

**Pattern:**
```typescript
// BackEnd/src/adapters/http/NodeHttpServerAdapter.ts
const defaultLogger: ServerLogger = {
  info: (message, data) => console.log(JSON.stringify({ level: "info", message, ...data })),
  warn: (message, data) => console.warn(JSON.stringify({ level: "warn", message, ...data })),
  error: (message, data) => console.error(JSON.stringify({ level: "error", message, ...data })),
};
```

Log every HTTP request with: `requestId`, `method`, `path`, `status`, `durationMs`, `role`.

## Comments

**When to Comment:**
- Comments are rare across the codebase
- No JSDoc/TSDoc annotations observed
- Code is written to be self-documenting through clear naming

## Function Design

**Use Case classes:**
- One public method: `execute(command: XCommand): Promise<Result>`
- Constructor receives all dependencies (ports/repositories) as `private readonly` parameters
- Pure business logic; no HTTP or framework concerns

**Repository port interfaces:**
- Methods named with verbs: `save`, `get`, `list`
- Return `Promise<T | null>` for single lookups, `Promise<T[]>` for listings
- Use domain types as parameters and return values

**HTTP Validators:**
- Pure functions returning `ValidationResult<T>` discriminated union: `{ ok: true; value: T } | { ok: false; message: string }`
- Each validator handles its own field parsing and type checking

## Module Design

**Exports:**
- Use named exports everywhere; no default exports
- Export `const` for functions: `export const validateCreateEpicRequest = ...`
- Export `class` for use cases and services: `export class StructureEpicUseCase { ... }`

**React Components:**
- Export as named `const` arrow functions: `export const StatusBadge = ({ status }: ...) => { ... }`
- Inline prop types (no separate Props interface): `({ defaultValues, onSaveDraft }: { ... })`

**Hooks:**
- One hook file per feature: `useEpics.ts`, `useAiAnalysis.ts`
- Export multiple hooks from one file when related: `useEpics` + `useEpicById`
- Use React Query for all server state
- Use Zustand for client-side UI state

## Validation Patterns

**BackEnd - manual validators** (no Zod on backend):
- Custom validator helpers in `BackEnd/src/adapters/http/RequestValidators.ts`
- Helper functions: `str()`, `uuid()`, `enumStr()`, `numberField()`, `boolField()`, `objectField()`, `enumArray()`
- Wrap all field extraction in `validate()` which catches exceptions and returns `ValidationResult<T>`

**Frontend - Zod schemas:**
- Use Zod for form validation in `LeanAIProduct`
- Integrate with `react-hook-form` via `@hookform/resolvers/zod`
- Define schemas as `const` next to the form component:
```typescript
// LeanAIProduct/src/components/workspace/OverviewForm.tsx
const overviewSchema = z.object({
  initiativeName: z.string().min(3, "Name is required"),
  ...
});
type OverviewFormValues = z.infer<typeof overviewSchema>;
```

## CSS / Styling

**Framework:** Tailwind CSS 3.x on both frontend apps
- Use utility classes directly in JSX
- Custom utility classes for repeated patterns: `section-card`, `form-input`, `btn`, `btn-primary`, `btn-ghost`, `badge`, `badge-green`, etc.
- Responsive breakpoints: `lg:grid-cols-2`, `md:grid-cols-2`
- Custom color tokens: `text-textMuted`, `border-border`

## State Management

**Server State:** React Query (`@tanstack/react-query`) for all API calls
- Query keys use string arrays: `["epics"]`, `["epic", epicId]`
- Mutations invalidate related queries on success
- Wrapped in `QueryProvider` component

**Client State:** Zustand stores
- Store files in `LeanAIProduct/src/stores/`
- Created with `create<StateType>((set) => ({ ... }))`
- Named with `use` prefix: `useWorkspaceStore`

## Authentication Patterns

**BackEnd:**
- API key-based auth via `x-api-key` header
- Roles: `ADMIN`, `AUDITOR`, `SERVICE`, `USER`
- Guard function checks auth before route handling
- Auth is disabled by default; enabled via config

**Frontend (LeanAIProduct):**
- RBAC with portal roles: `PRODUCT_MANAGER`, `MARKETING_MANAGER`, `FINANCE_ANALYST`, etc.
- Route-level permissions in `LeanAIProduct/src/lib/rbac/roles.ts`
- Action-level permissions: `canPerformAction(role, "initiative:create")`
- Default session with hardcoded demo user in `LeanAIProduct/src/lib/auth/session.ts`

---

*Convention analysis: 2026-03-06*
