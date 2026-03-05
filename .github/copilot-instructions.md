<!-- Auto-generated guidance for AI coding agents. Update after exploring the repo. -->
# Copilot instructions — repo onboarding

Purpose
- Help an AI coding agent become productive quickly in this repository. If the repository contains code, update examples below to reference real files found during exploration.

Initial discovery steps (mandatory)
- Run `ls -la` and `git status` to confirm workspace contents and git state.
- Detect language/tooling by searching for these files (stop at first hit):
  - `package.json` (Node.js), `pyproject.toml`/`requirements.txt` (Python), `go.mod` (Go), `pom.xml` (Java), `Cargo.toml` (Rust).
- If none of the above exist, list top-level directories and ask the human for the project's entry points.

What to look for next
- Top-level services or directories (e.g., `api/`, `web/`, `worker/`, `ops/`) define service boundaries. Treat each as a separate component.
- Configuration files under `config/`, `.env`, or `helm/` indicate deployment and runtime expectations.
- CI workflows in `.github/workflows/` reveal build/test commands and required environment variables.

Conventions and patterns to follow
- If `package.json` exists prefer `npm run <script>` or `yarn <script>` as the canonical commands.
- If `pyproject.toml` or `requirements.txt` exists prefer `python -m venv .venv && .venv/bin/pip install -r requirements.txt` and `pytest` for tests.
- Look for monorepo patterns: repeated `package.json` files at subdirs → treat each subdir as an independent package.

Integration points
- Search for `DB_`, `REDIS_`, `SENTRY_`, `KAFKA_` environment variables to find external dependencies.
- CI and Dockerfiles indicate how services are built and packaged — prefer following those commands for local runs.

How to make edits
- Propose minimal, focused changes. Use existing scripts where possible rather than adding new ad-hoc commands.
- When adding or updating code, also update or add a small runnable example (one or two commands) and, if present, the corresponding `npm`/`pip` script.

When you can't find answers
- Ask the user which files are the primary entry points (server, CLI, frontend). Provide a short list of candidate files discovered.

After making changes
- Run project tests if tests are available. If there are no tests, run lint/format commands if present.

Notes for humans (maintainers)
- If this file is stale, update the "Initial discovery steps" with concrete examples (e.g., replace detection heuristics with `package.json` scripts or `Makefile` commands).

Feedback request
- If anything important is missing or this repo has custom tooling, tell the agent which files to prioritise (e.g., `path/to/service/entrypoint`).
