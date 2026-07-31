# Doc-Index

Doc-Index is a self-hosted document library with local, reasoning-based search. Users can create
Markdown documents, upload Markdown or PDF files, organize documents in workspaces, share them with
team members, and ask natural-language questions over every document they can access.

The application uses [PageIndex](https://github.com/VectifyAI/PageIndex) for document structure and
[Ollama](https://ollama.com/) for retrieval and answer synthesis. It does not use a vector database
or a cloud LLM by default.

## Current stack

| Service | Technology | Responsibility |
| --- | --- | --- |
| `frontend` | React 19, TypeScript, Vite, Tailwind | Authentication, library, editor, workspaces, search UI |
| `backend` | Node.js, Express, TypeScript, Prisma | Auth, document metadata, permissions, persistence, API |
| `pageindex-service` | Python 3.11, FastAPI, PageIndex, LiteLLM | Indexes files and retrieves relevant sections |
| `postgres` | PostgreSQL 16 | Users, workspaces, documents, grants, search history |
| `ollama` | Ollama | Local model used during retrieval and answer generation |

Docker Compose persists PostgreSQL data, uploaded files, the Ollama model cache, and PageIndex
indexes in named volumes.

## Quick start with Docker

Prerequisites: Docker Desktop or Docker Engine with Compose v2, and about 8 GB of free disk space.

```powershell
Copy-Item .env.example .env
docker compose up --build -d
docker compose ps
```

Open:

- Frontend: http://localhost:5173
- Backend health: http://localhost:4000/health
- PageIndex health: http://localhost:8001/health
- Ollama: http://localhost:11434

The backend applies Prisma migrations during container startup. The `ollama-pull` one-shot service
downloads the configured model before PageIndex starts serving requests.

Create an account at `/signup`, create a workspace if team sharing is needed, and then create or
upload a document. Indexing runs asynchronously; search becomes available when its status is
`READY`.

## Local development

The simplest development setup keeps PostgreSQL, Ollama, and PageIndex in Docker while running the
Node and Vite processes on the host:

```powershell
docker compose up -d postgres ollama ollama-pull pageindex-service

Set-Location backend
npm ci
npx prisma generate
$env:DATABASE_URL = "postgresql://docindex:docindex@localhost:5432/docindex"
$env:JWT_SECRET = "local-development-secret"
$env:PAGEINDEX_SERVICE_URL = "http://localhost:8001"
npx prisma migrate deploy
npm run dev
```

In a second terminal:

```powershell
Set-Location frontend
npm ci
$env:VITE_API_BASE_URL = "http://localhost:4000"
npm run dev
```

The Python service can also run outside Docker. Install `pageindex-service/requirements.txt`, vendor
the PageIndex source as described in `docker/pageindex-service.Dockerfile`, and run
`uvicorn app.main:app --reload --port 8001` from `pageindex-service`.

## Configuration

The root `.env.example` is the authoritative configuration template. Important values are:

| Variable | Default | Purpose |
| --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `docindex` | PostgreSQL container credentials |
| `DATABASE_URL` | Compose connection string | Prisma connection used by the backend |
| `JWT_SECRET` | `change-me` | Signing key; replace in any shared deployment |
| `JWT_ACCESS_TTL` | `30m` | Access token lifetime |
| `JWT_REFRESH_TTL` | `7d` | Refresh token lifetime |
| `OLLAMA_BASE_URL` | `http://ollama:11434` | Ollama URL used by PageIndex |
| `OLLAMA_MODEL` | `qwen2.5:3b-instruct` | Model pulled and used for retrieval |
| `STORAGE_PATH` | `/data/storage` | Uploaded and Markdown source files |
| `PAGEINDEX_STORE_PATH` | `/data/pageindex_store` | Persisted PageIndex JSON trees |
| `PAGEINDEX_SERVICE_URL` | `http://pageindex-service:8001` | Backend-to-indexer URL |
| `VITE_API_BASE_URL` | `http://localhost:4000` | Browser-to-backend URL baked into the frontend build |

Never use the example JWT secret outside local development. `VITE_API_BASE_URL` is a build-time
frontend value, so rebuild the frontend image after changing it.

## Tests and builds

```powershell
Set-Location backend
npm ci
npm run build
npm test -- --runInBand

Set-Location ..\frontend
npm ci
npx tsc -b
npm run build
npm run lint
```

The backend tests require a reachable PostgreSQL database. Use a fresh test database when possible;
the development database may contain documents created by manual testing. GitHub Actions runs the
backend against a clean PostgreSQL 16 service and builds the frontend on every push and pull request.

## Documentation map

- [Architecture](docs/ARCHITECTURE.md): runtime components, data model, indexing and retrieval flows.
- [Project and API Reference](docs/REFERENCE.md): setup reference, API contracts, permissions, operations, and troubleshooting.
- [Initial plan](initial-plan.md): original project direction and historical decisions.

## Optional .NET Aspire host

`aspire/Doc-Index.AppHost` provides an optional .NET Aspire dashboard around the containerized
resources. It requires the .NET SDK 10.0+ and Docker:

```powershell
Set-Location aspire/Doc-Index.AppHost
dotnet run
```

Aspire assigns host ports dynamically. Use the dashboard output to find them. Unlike Compose, the
AppHost does not run the one-shot model pull, so pull the configured model manually if needed:
`docker exec <ollama-container> ollama pull qwen2.5:3b-instruct`.

## Persistence and deployment

For a server deployment, copy `.env.example` to `.env`, set a strong `JWT_SECRET`, set the public
frontend API URL, and run:

```bash
docker compose up --build -d
```

Back up the named volumes `pgdata`, `storage`, `pageindex_store`, and `ollama_data` when moving or
recovering an installation. See [Project and API Reference](docs/REFERENCE.md) for operational notes.

## Contribution conventions

Use `feature/*` branches from `develop`, keep `main` release-ready, and use Conventional Commits
such as `feat:`, `fix:`, `test:`, `docs:`, and `chore:`.
