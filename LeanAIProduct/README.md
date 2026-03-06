# LeanAI Product User Portal

Jira-style Product Governance Workspace for Product and Marketing teams.

## Tech stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Zustand
- TanStack Query
- React Hook Form + Zod
- TanStack Table
- Recharts

## Run

```bash
npm install
npm run dev -- -p 3002
```

Open: `http://localhost:3002`

## Environment

```bash
cp .env.example .env
```

- `NEXT_PUBLIC_API_BASE_URL`: LeanAI backend base URL
- `NEXT_PUBLIC_API_KEY`: optional API key for protected environments

## API

Current implementation uses typed local wrappers in `src/lib/api/portal-api.ts`.

