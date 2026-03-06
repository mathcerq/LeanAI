#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/BackEnd"
FRONTEND_DIR="$ROOT_DIR/AdminConsole"

BACKEND_PORT="${BACKEND_PORT:-3000}"
FRONTEND_PORT="${FRONTEND_PORT:-3001}"
HEALTH_URL="http://localhost:${BACKEND_PORT}/health/live"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Erro: comando '$1' nao encontrado no PATH."
    exit 1
  fi
}

echo "Validando pre-requisitos..."
require_cmd docker
require_cmd node
require_cmd npm
require_cmd curl

if ! docker info >/dev/null 2>&1; then
  echo "Erro: Docker daemon nao esta ativo. Abra o Docker Desktop e tente novamente."
  exit 1
fi

if [ ! -d "$BACKEND_DIR" ] || [ ! -d "$FRONTEND_DIR" ]; then
  echo "Erro: estrutura esperada nao encontrada (BackEnd/AdminConsole)."
  exit 1
fi

if [ ! -f "$BACKEND_DIR/.env" ] && [ -f "$BACKEND_DIR/.env.example" ]; then
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
fi

if [ ! -f "$FRONTEND_DIR/.env" ] && [ -f "$FRONTEND_DIR/.env.example" ]; then
  cp "$FRONTEND_DIR/.env.example" "$FRONTEND_DIR/.env"
fi

echo "Subindo backend (docker compose)..."
(
  cd "$BACKEND_DIR"
  docker compose up -d --build
)

echo "Aguardando backend em $HEALTH_URL ..."
for _ in $(seq 1 60); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    echo "Backend pronto."
    break
  fi
  sleep 2
done

if ! curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
  echo "Erro: backend nao respondeu no healthcheck ($HEALTH_URL)."
  echo "Verifique logs com: cd BackEnd && docker compose logs --tail=120 api"
  exit 1
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "Instalando dependencias do frontend..."
  (
    cd "$FRONTEND_DIR"
    npm install
  )
fi

echo "Iniciando Admin Console em http://localhost:${FRONTEND_PORT} ..."
echo "Backend: http://localhost:${BACKEND_PORT}"
echo "Para parar backend: cd BackEnd && docker compose down"
(
  cd "$FRONTEND_DIR"
  npm run dev -- -p "$FRONTEND_PORT"
)
