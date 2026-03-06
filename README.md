# LeanAI Monorepo

Estrutura atual:

- `BackEnd/`: backend completo (API, migrations, testes, docs técnicas).
- `AdminConsole/`: frontend administrativo (Next.js + Tailwind + Zustand + TanStack Query).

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
