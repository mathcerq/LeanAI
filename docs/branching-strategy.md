# Branching Strategy

## Objetivo

Separar claramente a evolução do backend e do frontend, reduzindo conflito e facilitando releases independentes.

## Convenção

- `main`: branch estável de integração.
- `backend/*`: features/correções de backend.
- `frontend/*`: features/correções de frontend.

## Regra atual do projeto

- O frontend deve ser desenvolvido em branch dedicada `frontend/*`.
- O backend segue em `main`/`backend/*`.

## Fluxo recomendado

1. Criar branch a partir da `main`.
2. Desenvolver e validar localmente.
3. Abrir PR para `main`.
4. Exigir CI verde antes de merge.

## Exemplos

```bash
git checkout main
git pull
git checkout -b frontend/mvp-ui
```

```bash
git checkout main
git pull
git checkout -b backend/resource-registry-hardening
```
