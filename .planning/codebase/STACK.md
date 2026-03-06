# Technology Stack

**Analysis Date:** 2026-03-06

## Languages

**Primary:**
- TypeScript 5.x - Used across all three applications (BackEnd, AdminConsole, LeanAIProduct)

**Secondary:**
- SQL - Database migrations in `BackEnd/db/migrations/`
- Bash - Local runner scripts in `scripts/`

## Runtime

**Environment:**
- Node.js 22 (specified in all Dockerfiles: `node:22-alpine`)

**Package Manager:**
- npm (all three apps use `package.json` + npm commands)
- Lockfile: Not detected (no `package-lock.json` committed)

## Monorepo Structure

This is a **multi-app monorepo** without a workspace manager. Three independent npm projects:

| App | Name | Location | Purpose |
|-----|------|----------|---------|
| BackEnd | `lean-portfolio-ai-governance` | `BackEnd/` | REST API server |
| AdminConsole | `leanai-admin-console` | `AdminConsole/` | Admin dashboard (Next.js) |
| LeanAIProduct | `leanai-product-user-portal` | `LeanAIProduct/` | Product user portal (Next.js) |

## Frameworks

**Core:**
- Next.js 14.2.x - Frontend framework for both AdminConsole and LeanAIProduct
- Node.js `http` module (raw) - BackEnd HTTP server, no Express/Fastify (`BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`)

**State Management:**
- Zustand 5.x - Client-side state management (both frontends)
- TanStack React Query 5.x - Server state / data fetching (both frontends)

**UI:**
- Tailwind CSS 3.4.x - Styling (both frontends)
- Recharts 2.15.x - Charts/data visualization (LeanAIProduct only)
- TanStack React Table 8.x - Table components (LeanAIProduct only)

**Forms:**
- React Hook Form 7.x + Zod 3.x + @hookform/resolvers 3.x - Form handling with schema validation (LeanAIProduct only)

**Testing:**
- Node.js built-in test runner (`tsx --test`) - BackEnd tests only
- No test framework detected for frontends

**Build/Dev:**
- tsx 4.x - TypeScript execution for BackEnd (dev + test)
- PostCSS 8.x + Autoprefixer 10.x - CSS processing (both frontends)
- openapi-typescript-codegen 0.29.x - API client generation from OpenAPI spec (both frontends)

**Linting:**
- ESLint 8.x + @typescript-eslint - BackEnd
- Next.js built-in ESLint - Both frontends

## Key Dependencies

**Critical (BackEnd):**
- `pg` ^8.13.1 - PostgreSQL client (only production dependency)

**Critical (LeanAIProduct):**
- `next` ^14.2.25 - Application framework
- `react` ^18.3.1 / `react-dom` ^18.3.1 - UI library
- `@tanstack/react-query` ^5.66.0 - Data fetching
- `zustand` ^5.0.3 - State management
- `zod` ^3.24.2 - Runtime schema validation
- `recharts` ^2.15.1 - Data visualization
- `@tanstack/react-table` ^8.21.3 - Table rendering
- `react-hook-form` ^7.55.0 - Form management

**Critical (AdminConsole):**
- `next` ^14.2.25 - Application framework
- `react` ^18.3.1 / `react-dom` ^18.3.1 - UI library
- `@tanstack/react-query` ^5.66.0 - Data fetching
- `zustand` ^5.0.3 - State management

**Infrastructure:**
- Docker + Docker Compose - Containerization and local orchestration
- PostgreSQL 16 Alpine - Database (via Docker)

## Configuration

**TypeScript:**
- Target: ES2022 (all apps)
- BackEnd: `NodeNext` module resolution, strict mode (`BackEnd/tsconfig.json`)
- Frontends: `bundler` module resolution, strict mode, path alias `@/*` -> `./src/*` (`LeanAIProduct/tsconfig.json`, `AdminConsole/tsconfig.json`)

**Environment:**
- BackEnd: `.env` file loaded via `process.env` (no dotenv library, relies on Docker/shell)
- Frontends: `NEXT_PUBLIC_*` env vars for client-side config
- See `BackEnd/.env.example`, `LeanAIProduct/.env.example`, `AdminConsole/.env.example`

**Tailwind:**
- Dark mode via `class` strategy
- Custom CSS variable-based theme: `lxGold`, `surface`, `surface2`, `border`, `textMain`, `textDim`, `textMuted`
- Config: `LeanAIProduct/tailwind.config.ts`, `AdminConsole/tailwind.config.ts`

**Next.js:**
- React strict mode enabled
- Standalone output mode (for Docker deployment)
- Config: `LeanAIProduct/next.config.ts`, `AdminConsole/next.config.ts`

**ESLint:**
- BackEnd: `BackEnd/.eslintrc.cjs`
- Frontends: `LeanAIProduct/.eslintrc.json`, `AdminConsole/.eslintrc.json`

**Build:**
- BackEnd Dockerfile: `BackEnd/Dockerfile` (single-stage, runs `npm run dev` in production -- see CONCERNS)
- Frontend Dockerfiles: `LeanAIProduct/Dockerfile`, `AdminConsole/Dockerfile` (multi-stage with standalone output)
- Docker Compose: `BackEnd/docker-compose.yml` (postgres + migrate + api services)

## API Specification

- OpenAPI spec: `BackEnd/api/openapi.yaml`
- Swagger spec: `BackEnd/api/swagger.yaml`
- Code generation: `npm run generate:api` in both frontends generates typed client from `../BackEnd/api/openapi.yaml`

## Platform Requirements

**Development:**
- Node.js 22
- Docker + Docker Desktop (for PostgreSQL and backend)
- npm

**Production:**
- Docker containers (node:22-alpine base)
- PostgreSQL 16
- All integrations (OpenAI, Jira, Vector DB, Webhooks) are optional and feature-flagged

## Scripts

**Local Development:**
- `scripts/run-local.sh` - Starts backend (docker compose) + AdminConsole frontend
- `scripts/run-product-portal.sh` - Starts backend + LeanAIProduct portal

**BackEnd:**
- `npm run dev` - Start server via tsx
- `npm run lint` - ESLint
- `npm run typecheck` - TypeScript check
- `npm test` - Run tests via tsx built-in runner
- `npm run build` - Docker build

**Frontends (both):**
- `npm run dev` - Next.js dev server
- `npm run build` - Production build
- `npm run lint` - Next.js lint
- `npm run typecheck` - TypeScript check
- `npm run generate:api` - Generate API client from OpenAPI spec

---

*Stack analysis: 2026-03-06*
