#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/BackEnd"
PORTAL_DIR="$ROOT_DIR/LeanAIProduct"

BACKEND_PORT="${BACKEND_PORT:-3000}"
PORTAL_PORT="${PORTAL_PORT:-3002}"
HEALTH_URL="http://localhost:${BACKEND_PORT}/health/live"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: '$1' command not found in PATH."
    exit 1
  fi
}

echo "Checking prerequisites..."
require_cmd docker
require_cmd node
require_cmd npm
require_cmd curl

if ! docker info >/dev/null 2>&1; then
  echo "Error: Docker daemon is not running. Open Docker Desktop and retry."
  exit 1
fi

if [ ! -f "$BACKEND_DIR/.env" ] && [ -f "$BACKEND_DIR/.env.example" ]; then
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
fi

if [ ! -f "$PORTAL_DIR/.env" ] && [ -f "$PORTAL_DIR/.env.example" ]; then
  cp "$PORTAL_DIR/.env.example" "$PORTAL_DIR/.env"
fi

echo "Starting backend stack..."
(
  cd "$BACKEND_DIR"
  docker compose up -d --build
)

echo "Waiting for backend at $HEALTH_URL ..."
for _ in $(seq 1 60); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    echo "Backend ready."
    break
  fi
  sleep 2
done

if ! curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
  echo "Error: backend healthcheck failed ($HEALTH_URL)."
  echo "Check logs: cd BackEnd && docker compose logs --tail=120 api"
  exit 1
fi

if [ ! -d "$PORTAL_DIR/node_modules" ]; then
  echo "Installing portal dependencies..."
  (
    cd "$PORTAL_DIR"
    npm install
  )
fi

echo "Starting LeanAI Product User Portal at http://localhost:${PORTAL_PORT} ..."
(
  cd "$PORTAL_DIR"
  npm run dev -- -p "$PORTAL_PORT"
)
