SHELL := /bin/sh

.PHONY: install lint typecheck test up down logs ps restart migrate docker-build ci-local release-checklist

install:
	npm install

lint:
	npm run lint

typecheck:
	npm run typecheck

test:
	npm test

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

ps:
	docker compose ps

restart:
	docker compose restart api

migrate:
	docker compose run --rm migrate

docker-build:
	docker build -t leanai:local .

ci-local: lint typecheck test docker-build

release-checklist:
	cat docs/release-checklist-v1.0-mpc.md
