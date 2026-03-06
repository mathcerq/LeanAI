# AdminConsole

Frontend administrativo do LeanAI, baseado no PRD v1.0.

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Zustand
- TanStack Query
- OpenAPI Generated Client (placeholder)

## Estrutura

- `app/`: rotas e layouts
- `src/components/layout/`: shell, sidebar, topbar, RBAC guard
- `src/config/`: navegação e catálogo de módulos/rotas
- `src/store/`: estado global (auth role)
- `src/lib/api/`: cliente HTTP + pasta gerada por OpenAPI
- `prd/`: snapshot do PRD usado no scaffold

## Como rodar

```bash
npm install
npm run dev
```

URL padrão: `http://localhost:3000`

## Integração com backend

Variável:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000
NEXT_PUBLIC_API_KEY=
```

Use `NEXT_PUBLIC_API_KEY` quando o backend estiver com `AUTH_ENABLED=true`.

Geração de client OpenAPI:

```bash
npm run generate:api
```
