# Doc-Index

A fully local, self-hosted document retrieval and upload system with team-based access control
and natural-language search, powered by [PageIndex](https://github.com/VectifyAI/PageIndex)
(vectorless, reasoning-based RAG) running entirely on [Ollama](https://ollama.com/) — no cloud
services, no external API calls.

## Architecture

| Service            | Stack                                      | Purpose                                                   |
| ------------------ | ------------------------------------------- | ---------------------------------------------------------- |
| `frontend`          | React + Vite + TypeScript + Tailwind + BlockNote | Web UI: auth, workspaces, documents, editor, search        |
| `backend`           | Node.js + Express + TypeScript + Prisma     | Auth, workspaces, documents, permissions, search API        |
| `pageindex-service` | Python + FastAPI                            | Wraps the PageIndex OSS library; indexing + retrieval, LLM calls via LiteLLM → Ollama |
| `postgres`          | Postgres 16                                 | Users, workspaces, documents, permissions                   |
| `ollama`            | Ollama                                      | Local LLM used for tree-index building and retrieval reasoning |

Everything is orchestrated with Docker Compose. Uploaded files and PageIndex tree indexes are
persisted to named volumes so data survives container restarts.

## Prerequisites

- Docker Desktop (or Docker Engine + Compose v2)
- ~8GB free disk space (Ollama model + Docker images)

## Quick start

```powershell
# 1. Copy the example environment file and adjust values if needed
cp .env.example .env

# 2. Start the whole stack
docker compose up --build
```

This brings up Postgres, Ollama (auto-pulling the default model via the one-shot `ollama-pull`
service), the PageIndex microservice, the backend API, and the frontend.

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000
- PageIndex service: http://localhost:8001
- Ollama: http://localhost:11434

The backend automatically applies database migrations (`prisma migrate deploy`) on startup, so a
fresh Postgres instance is ready to use immediately.

## Alternative: run with .NET Aspire

`docker compose` above is the primary, documented, CI-tested way to run this project. An optional
[.NET Aspire](https://aspire.dev/) AppHost is also included under `aspire/Doc-Index.AppHost` for
developers who prefer Aspire's dashboard (live logs/traces/resource graph across every service,
including the Node, Python, and container resources) over `docker compose logs`.

Requires the [.NET SDK](https://dotnet.microsoft.com/download) (10.0+) in addition to Docker:

```powershell
cd aspire/Doc-Index.AppHost
dotnet run
```

This builds and starts the same five resources (Postgres, Ollama, pageindex-service, backend,
frontend) as containers via Docker, wired together the same way as `docker-compose.yml`. Open the
dashboard URL printed in the console to see live status, logs, and the exact host ports Aspire
assigned (they're randomized per run — check the dashboard rather than assuming fixed ports).

Note: the AppHost doesn't reproduce the `ollama-pull` one-shot model-pull step; pull the model
manually once via `docker exec <ollama-container> ollama pull qwen2.5:3b-instruct` if needed.

## Configuration

All configuration lives in `.env` (see `.env.example` for every documented value):

- `DATABASE_URL`, `POSTGRES_*` — Postgres connection
- `JWT_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL` — auth token settings
- `OLLAMA_BASE_URL`, `OLLAMA_MODEL` — LLM provider; default is `qwen2.5:3b-instruct`, chosen to run
  well on modest hardware (no GPU required). Change `OLLAMA_MODEL` to swap models (e.g.
  `qwen2.5:1.5b-instruct` for even lighter machines, or `qwen2.5:7b-instruct`/`llama3.1:8b` if you
  have more RAM/a GPU) without any code changes — the `ollama-pull` service will pull the new model
  on next `docker compose up`
- `STORAGE_PATH`, `PAGEINDEX_STORE_PATH` — where uploaded files and PageIndex tree indexes are
  stored inside the containers (backed by named volumes)
- `PAGEINDEX_SERVICE_URL` — how the backend reaches the PageIndex microservice
- `VITE_API_BASE_URL` — baked into the frontend at image build time; the URL the browser uses to
  reach the backend

## Local development (without Docker)

- **Backend**: `cd backend && npm install && npm run dev` (requires a local Postgres reachable via
  `DATABASE_URL` in `backend/.env`, and `npx prisma migrate dev` to apply the schema)
- **Frontend**: `cd frontend && npm install && npm run dev`
- **pageindex-service**: requires Python 3.11+; install `pageindex-service/requirements.txt`, then
  vendor the real PageIndex OSS library (`git clone https://github.com/VectifyAI/PageIndex.git`
  and copy its `pageindex/` folder next to `app/`), then `uvicorn app.main:app --reload`

## Testing

```powershell
# Backend (Jest, requires a reachable Postgres — e.g. `docker compose up postgres -d`)
cd backend; npm test

# pageindex-service (no local Python required — runs inside Docker)
docker compose build pageindex-service
docker run --rm doc-index-pageindex-service:latest python -m pytest -q

# Frontend build/lint
cd frontend; npm run build; npm run lint
```

CI (`.github/workflows/ci.yml`) runs all three on every push/PR to `main` and `develop`.

## Migrating to a server

Since everything is containerized and configured via `.env`, moving to a server is just:

```bash
git clone <this-repo>
cd Doc-Index
cp .env.example .env   # edit JWT_SECRET, VITE_API_BASE_URL, etc. for your domain
docker compose up --build -d
```

Named volumes (`pgdata`, `ollama_data`, `storage`, `pageindex_store`) hold all persistent state —
back them up like any other Docker volumes if you need to migrate data between hosts.

## Branching strategy

- `main` — stable/release only
- `develop` — integration branch
- `feature/*` — cut from `develop`, merged back via `git merge --no-ff`

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`,
`chore:`, `docs:`, `test:`, `refactor:`).
