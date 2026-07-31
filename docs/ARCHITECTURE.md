# Architecture

This document describes the current implementation. The authoritative persistence model is
`backend/prisma/schema.prisma`; the authoritative runtime wiring is `docker-compose.yml`.

## Runtime topology

```mermaid
flowchart LR
    Browser[React + Vite browser app]
    API[Express backend]
    DB[(PostgreSQL 16)]
    Files[(storage volume)]
    Indexer[FastAPI PageIndex service]
    Trees[(PageIndex store volume)]
    Ollama[Ollama + local model]

    Browser -->|JWT REST requests| API
    API --> DB
    API -->|source files| Files
    API -->|index and retrieve| Indexer
    Indexer --> Files
    Indexer --> Trees
    Indexer --> Ollama
```

Compose also runs `ollama-pull`, a one-shot service that downloads `OLLAMA_MODEL` after Ollama is
healthy. The frontend is static files served by nginx. It calls the backend directly using the
build-time `VITE_API_BASE_URL`; nginx is not an API reverse proxy.

## Responsibilities

### Frontend

`frontend/src/App.tsx` defines the public login/signup routes and protected application routes:
dashboard, document library, new Markdown document, file upload, document reader, workspaces, and
search. `frontend/src/api/client.ts` attaches the access JWT and refreshes it once after a 401.

### Backend

The Express app mounts `/auth`, `/workspaces`, `/documents`, `/search`, `/me`, and `/health`.
`requireAuth` protects every application route except health and authentication. Prisma owns all
database access. Files remain on the backend storage volume, while the PageIndex service owns the
derived index files.

### PageIndex service

The Python service exposes `/index`, `/index/{document_id}/status`, and `/retrieve`:

1. PDF files are processed with PageIndex Flash.
2. Markdown files are converted into a PageIndex heading tree.
3. The resulting tree is written as `<document_id>.json` in `PAGEINDEX_STORE_PATH`.
4. Retrieval flattens accessible trees into a section catalog.
5. Ollama selects relevant sections and synthesizes an answer from their text.

This is vectorless retrieval: there is no embedding model or vector database in the current stack.
The backend filters document IDs before calling `/retrieve`, so the retrieval service never decides
permissions by itself.

## Document lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: create or upload
    PENDING --> INDEXING: backend starts PageIndex request
    INDEXING --> READY: index succeeds
    INDEXING --> FAILED: index request fails
    FAILED --> INDEXING: owner/editor requests reindex
    READY --> INDEXING: Markdown content changes
```

Only `READY` documents with a non-null `pageIndexDocId` are included in library search. A document
can still be viewed while indexing or after failure, but it cannot contribute to search until it is
indexed successfully.

## Access model

Documents have one broad access level:

| Level | Who can view |
| --- | --- |
| `PRIVATE` | Owner and users with an explicit grant |
| `TEAM` | Members of the selected workspace, plus explicit grants |
| `PUBLIC` | Any authenticated user, plus the owner |

Explicit document grants are `VIEW` or `EDIT`. The owner always has edit access. Only the owner can
change broad access, manage grants, or delete a document. An `EDIT` grant permits Markdown content
updates and reindexing but does not grant permission-management or delete access.

When a document is not `TEAM`, its `workspaceId` is cleared. Changing a document to `TEAM` requires
the owner to select a workspace where the owner is a member.

## Data model

```mermaid
erDiagram
    User ||--o{ Workspace : owns
    User ||--o{ WorkspaceMember : joins
    Workspace ||--o{ WorkspaceMember : contains
    User ||--o{ Document : owns
    Workspace ||--o{ Document : scopes
    Document ||--o{ DocumentPermission : grants
    User ||--o{ DocumentPermission : receives
    User ||--o{ SearchHistory : creates

    User { string id PK; string email UK; string name; UserRole role }
    Workspace { string id PK; string ownerId FK; string name }
    WorkspaceMember { string workspaceId FK; string userId FK; WorkspaceRole role }
    Document { string id PK; string ownerId FK; string workspaceId FK; AccessLevel accessLevel; DocumentSourceType sourceType; IndexingStatus indexingStatus; string pageIndexDocId }
    DocumentPermission { string documentId FK; string userId FK; DocumentPermissionLevel permission }
    SearchHistory { string userId FK; string question; string answer; Json results }
```

## Request flows

**Create or upload:** the backend creates a document with `PENDING`, stores the Markdown content or
uploaded file, and starts indexing without blocking the HTTP response. The PageIndex result changes
the row to `READY` or `FAILED`.

**Search:** the backend computes accessible, ready document IDs; the PageIndex service chooses up
to `top_k` sections and asks Ollama to synthesize a grounded answer. Successful searches, including
the no-access result, are written to the authenticated user's `SearchHistory` rows. The API returns
the answer and section previews.

**Edit:** the owner or an `EDIT` grantee updates Markdown content through `PATCH /documents/:id`.
The current implementation writes the source file and updates metadata; call
`POST /documents/:id/reindex` afterward when a fresh index is required.

## Source layout

| Path | Purpose |
| --- | --- |
| `backend/src/routes` | REST endpoints and request validation |
| `backend/src/services/permissions.ts` | Central access and grant rules |
| `backend/src/services/pageIndexClient.ts` | Backend client for the Python service |
| `backend/prisma/schema.prisma` | Database schema and migrations |
| `pageindex-service/app` | Indexing and retrieval implementation |
| `frontend/src/pages` | User-facing workflows |
| `frontend/src/api` | Typed API calls from the UI |
| `docker` | Service images and nginx configuration |
| `.github/workflows/ci.yml` | Backend and frontend CI |

For endpoint payloads, status codes, operations, and troubleshooting, see
[Project and API Reference](REFERENCE.md).
