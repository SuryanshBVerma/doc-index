# Architecture

Generated from a live code-graph index of this repository (`codebase-memory` MCP —
211 nodes / 370 edges across the backend and frontend `src/` trees). This reflects what
the code actually does, not just what was planned.

## System overview

```mermaid
flowchart LR
    subgraph Frontend [frontend — React + TS + Tailwind]
        UI[App / Login / Page / Upload / Library / GlobalSearch]
    end

    subgraph Backend [backend — Node + Express + TS]
        Auth[routes/auth]
        Docs[routes/documents]
        Search[routes/search]
        Me[routes/me]
        Health[routes/health]
        Mid[middleware/auth · requireAuth]
        Jobs[jobs/indexDocument]
        SvcExtract[services/extractText]
        SvcTree[services/treeIndex]
        SvcRetr[services/retrieval]
        SvcSearch[services/globalSearch]
        SvcGemini[services/gemini · askGemini]
        Pool[db/pool]
    end

    DB[(PostgreSQL: users, documents, tree_nodes)]
    Gemini[(Google Gemini API)]
    Disk[[uploads/ — original files]]

    UI -->|"/api/auth/*"| Auth
    UI -->|"/api/documents/*"| Docs
    UI -->|"/api/search"| Search
    UI -->|"/api/me"| Me
    UI -->|"/api/health"| Health

    Docs --> Mid
    Search --> Mid
    Me --> Mid

    Docs -->|fire-and-forget| Jobs
    Jobs --> SvcExtract
    Jobs --> SvcTree
    SvcTree --> SvcGemini
    SvcGemini --> Gemini

    Docs --> SvcRetr
    SvcRetr --> SvcExtract
    SvcRetr --> SvcGemini

    Search --> SvcSearch
    SvcSearch --> SvcExtract
    SvcSearch --> SvcGemini

    Auth --> Pool
    Docs --> Pool
    Search --> Pool
    Me --> Pool
    Pool --> DB
    SvcExtract --> Disk
    Docs --> Disk
```

## Why this architecture (vs. traditional vector RAG)

This project deliberately does **not** use a vector database or chunking. Instead it follows
[PageIndex](https://github.com/VectifyAI/PageIndex)'s approach, reimplemented natively in
Node/TypeScript (rather than shelling out to PageIndex's Python package) so the whole stack
stays one language:

1. **Tree Index generation** (`services/treeIndex.ts` + `jobs/indexDocument.ts`) — Gemini reads
   a document's real pages and produces a hierarchical outline (title/summary/page-range per
   node), persisted flat in `tree_nodes` with `node_id`/`parent_node_id` links.
2. **Reasoning-based retrieval** (`services/retrieval.ts`, `services/globalSearch.ts`) — a
   two-step call: Gemini first picks the relevant node(s) from the *outline* (titles+summaries
   only — cheap), then a second call answers using only those sections' real page text
   (grounded, cited, no hallucinated pages).

`services/gemini.ts` (`askGemini`) is the single seam for all LLM calls — the highest fan-in
node in the backend graph (5 callers) — so swapping models or providers means editing one file.

## Module map (from Leiden community detection over the call graph)

| Cluster | Members | Cohesion | Top nodes |
|---|---|---|---|
| Frontend app shell | 12 | 0.81 | `authedFetch`, `App`, `loadDocuments`, `getToken`, `clearToken` |
| Backend LLM/retrieval core | 11 | 0.87 | `askGemini`, `extractText`, `selectRelevantNodes`, `answerFromSections` |
| Frontend auth | 5 | 1.00 | `requestToken`, `login`, `signup`, `submit`, `setToken` |
| Backend tree indexing | 4 | 0.60 | `buildTreeIndex`, `TREE_PROMPT`, `extractJson`, `flatten` |
| Frontend Page view | 3 | 0.50 | `Page`, `buildHierarchy`, `TreeNode` |
| Frontend global search | 2 | 0.50 | `GlobalSearch`, `openCitation` |

`authedFetch` (fan-in 6) and `askGemini` (fan-in 5) are the two structural hubs — nearly every
frontend request funnels through the former, every Gemini call through the latter.

## Backend API

All routes except `/api/health` and `/api/auth/*` require `Authorization: Bearer <jwt>`
(enforced by `middleware/auth.ts`'s `requireAuth`).

| Method | Path | File | Purpose |
|---|---|---|---|
| GET | `/api/health` | `routes/health.ts` | Liveness check |
| POST | `/api/auth/signup` | `routes/auth.ts` | Create account, returns JWT |
| POST | `/api/auth/login` | `routes/auth.ts` | Verify credentials, returns JWT |
| GET | `/api/me` | `routes/me.ts` | Decoded JWT payload (smoke-test route) |
| POST | `/api/documents` | `routes/documents.ts` | Upload a file (multer), inserts `documents` row, fires `indexDocument` |
| GET | `/api/documents` | `routes/documents.ts` | List all documents (library view) |
| GET | `/api/documents/:id/tree` | `routes/documents.ts` | Fetch a document's flat `tree_nodes` list |
| POST | `/api/documents/:id/retry` | `routes/documents.ts` | Delete existing nodes, re-run indexing |
| POST | `/api/documents/:id/ask` | `routes/documents.ts` | Single-document reasoning Q&A (`services/retrieval.ts`) |
| POST | `/api/search` | `routes/search.ts` | Cross-document reasoning search (`services/globalSearch.ts`) over every `ready` document |

## Data model (`backend/src/db/schema.sql`)

```mermaid
erDiagram
    users ||--o{ documents : uploads
    documents ||--o{ tree_nodes : "generates (flat, self-referencing parent_node_id)"

    users {
        serial id PK
        text email UK
        text password_hash
        timestamptz created_at
    }
    documents {
        serial id PK
        text title
        text filename
        text status "queued|processing|ready|failed"
        int uploaded_by FK
        timestamptz created_at
    }
    tree_nodes {
        serial id PK
        int document_id FK
        text node_id
        text parent_node_id "self-ref, nullable"
        text title
        int start_index
        int end_index
        text summary
    }
```

`tree_nodes` is deliberately flat (not a native tree/adjacency structure) — the frontend's
`buildHierarchy()` (in `pages/Page.tsx`) reconstructs the nested outline client-side from
`parent_node_id` links, mirroring PageIndex's own `node_id` scheme.

## Request flows

**Upload → index (async, status-driven):**
`Upload.tsx` → `POST /api/documents` → row inserted as `queued` → `indexDocument()` fires
without blocking the response → `processing` → `extractText()` (PDF page-by-page or raw
text) → `buildTreeIndex()` asks Gemini for a JSON outline → flattened rows inserted inside a
transaction → `ready` (or `failed`, surfaced with a **Retry** button in `Page.tsx`). The
frontend polls `GET /api/documents` every 3s while anything is `queued`/`processing`.

**Single-document Q&A:** `Page.tsx`'s ask form → `POST /api/documents/:id/ask` →
`selectRelevantNodes()` (Gemini reasons over titles/summaries only) → `answerFromSections()`
(Gemini answers from the real page text of just those sections) → citations returned and
rendered as clickable links that scroll/highlight the matching node in the tree.

**Global search:** `GlobalSearch.tsx` → `POST /api/search` → same two-step reasoning as above,
but the outline spans every `ready` document's nodes at once (tagged `doc:<id>/node:<id>`) —
so an answer can legitimately cite sections from multiple different documents in one response.

## Frontend structure

- `App.tsx` — top-level shell (topbar/sidebar/library/page-view switch), owns the polling loop
  and the `openDoc`/`openHighlight` state that lets a search citation deep-link into a
  document's tree view.
- `auth.ts` — token storage (`localStorage`) + `authedFetch()` wrapper (auto-attaches
  `Authorization`, clears token on 401). Every authenticated call in the app goes through it.
- `pages/Login.tsx` — combined sign-in/sign-up form (mode toggle, no separate route).
- `pages/Page.tsx` — tree outline (`buildHierarchy` + recursive `TreeNode`), single-document
  ask form, retry-on-failure.
- `components/Upload.tsx`, `components/Library.tsx`, `components/GlobalSearch.tsx` — library
  view pieces.
- `types.ts` — shared response shapes (`Document`, `TreeNode`, `Citation`, `GlobalCitation`).

## Configuration (env vars actually read by the code)

| Var | Read in | Purpose |
|---|---|---|
| `PORT` | `index.ts` | Backend listen port (default 4000) |
| `DATABASE_URL` | `db/pool.ts` | Postgres connection string |
| `JWT_SECRET` | `middleware/auth.ts`, `routes/auth.ts` | JWT signing/verification key |
| `JWT_EXPIRES_IN` | `routes/auth.ts` | Token lifetime (default 24h) |
| `GEMINI_API_KEY` | `services/gemini.ts` | Google AI Studio key |
| `GEMINI_MODEL` | `services/gemini.ts` | Model id (default `gemini-flash-latest` — see note below) |

**Model name note:** Gemini deprecates/restricts pinned model names over time (`gemini-1.5-flash`
and even `gemini-2.5-flash` have both 404'd against fresh API keys as of this writing).
`gemini-flash-latest` is the current working default; if indexing/search starts failing with a
404 "model not found," check `GET https://generativelanguage.googleapis.com/v1beta/models?key=...`
for currently-supported models before assuming it's a code bug.

## Deployment

`docker-compose.yml` runs three services: `postgres` (healthchecked), `backend`
(`docker-entrypoint.sh` retries migrations until Postgres is ready, then starts the server —
no forced seed account since sign-up exists), and `frontend` (nginx serving the Vite build,
reverse-proxying `/api/*` to the backend container). See the root [README](README.md) for
setup commands.
