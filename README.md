# LeanAI Monorepo

Estrutura atual:

- `BackEnd/`: backend completo (API, migrations, testes, docs técnicas).
- `AdminConsole/`: frontend administrativo (Next.js + Tailwind + Zustand + TanStack Query).
- `LeanAIProduct/`: product user portal (Jira-style workspace for Product/Marketing).

## Execução local

Comando único (recomendado):

```bash
bash scripts/run-local.sh
```

Esse script:
- valida `docker`, `node`, `npm` e `curl`
- sobe o backend com Docker Compose (`BackEnd`)
- aguarda healthcheck em `http://localhost:3000/health/live`
- inicia o Admin Console em `http://localhost:3001`

Backend:

```bash
cd BackEnd
npm install
npm run dev
```

Admin Console:

```bash
cd AdminConsole
npm install
npm run dev
```

LeanAI Product User Portal:

```bash
cd LeanAIProduct
npm install
npm run dev -- -p 3002
```

One-command startup for backend + product portal:

```bash
bash scripts/run-product-portal.sh
```
