# Project and API Reference

This is the practical reference for operating, developing, and integrating with Doc-Index. It
describes the current REST API and the behavior implemented by the backend and frontend.

## Contents

- [User workflows](#user-workflows)
- [API conventions](#api-conventions)
- [Authentication](#authentication)
- [Workspace endpoints](#workspace-endpoints)
- [Document endpoints](#document-endpoints)
- [Search endpoints](#search-endpoints)
- [PageIndex service endpoints](#pageindex-service-endpoints)
- [Development commands](#development-commands)
- [Operations](#operations)
- [Troubleshooting](#troubleshooting)

## User workflows

### Create and index a document

1. Sign up or sign in.
2. Choose **New document** for Markdown or **Upload** for Markdown/PDF.
3. Set the title and optional description.
4. Keep the access level `PRIVATE`, or choose `TEAM` and select a workspace.
5. Wait for the status dot to reach `READY`.
6. Search the document from the global search page.

Indexing is asynchronous. `PENDING` means the database row exists, `INDEXING` means the PageIndex
request is running, `READY` means the document is searchable, and `FAILED` means the owner/editor can
retry indexing.

### Share a document with a workspace

The owner must first create or join a workspace. On the document reader:

1. Select `TEAM` as the access level.
2. Select a workspace where the owner is a member.
3. Click **Save access changes**.

Every workspace member can view a ready Team document. This is separate from explicit document
grants, which can be used for a specific user regardless of the document's broad access level.

### Grant or revoke document access

Only the owner can manage explicit grants. A `VIEW` grant permits reading; an `EDIT` grant permits
Markdown editing and reindexing. Revoking the grant removes that user's explicit access unless the
document is also public or shared with one of the user's workspaces.

### Edit Markdown

Owners and `EDIT` grantees can open a Markdown document, choose **Edit document**, update the source,
and save. PDF files are read-only. Reindex after substantial Markdown changes so search reflects the
new source text.

## API conventions

The backend base URL is `http://localhost:4000` in the default Compose setup. Routes are not prefixed
with `/api`.

Authenticated requests use:

```http
Authorization: Bearer <accessToken>
Content-Type: application/json
```

Validation failures return `400`; missing or invalid authentication returns `401`; an authenticated
user without access returns `403`; missing records return `404`; a PageIndex/Ollama failure during
search returns `502`.

## Authentication

### `POST /auth/signup`

Creates a user. Passwords must contain at least eight characters.

```json
{
  "email": "ada@example.com",
  "password": "correct-horse-battery",
  "name": "Ada Lovelace"
}
```

Returns `201` with `accessToken`, `refreshToken`, and a public `user` object.

### `POST /auth/login`

Accepts `email` and `password`. Returns the same token shape as signup, or `401` for invalid
credentials.

### `POST /auth/refresh`

Accepts `{ "refreshToken": "<token>" }` and returns a new access token. Refresh tokens are checked
for the `refresh` token type.

### `POST /auth/logout`

Returns `204`. JWTs are stateless, so the client completes logout by deleting its stored tokens.

### `GET /me`

Requires an access token and returns the decoded authenticated user payload.

### `GET /health`

Unauthenticated liveness check. Returns `{ "status": "ok" }`.

## Workspace endpoints

All workspace endpoints require authentication.

| Method | Path | Body | Behavior |
| --- | --- | --- | --- |
| `POST` | `/workspaces` | `{ "name": string }` | Creates a workspace and adds the creator as `ADMIN`. |
| `GET` | `/workspaces` | none | Lists workspaces owned by or joined by the user. |
| `GET` | `/workspaces/:id/members` | none | Lists members if the requester belongs to the workspace. |
| `POST` | `/workspaces/:id/members` | `{ "email": string }` | Owner-only; adds an existing user as `MEMBER`. |

Adding a member does not automatically grant access to every document. The document must be
`TEAM` and reference the workspace, or the user must have an explicit document grant.

## Document endpoints

All document endpoints require authentication.

| Method | Path | Body or form | Behavior |
| --- | --- | --- | --- |
| `POST` | `/documents` | JSON | Creates a Markdown document and starts indexing when `content` is supplied. |
| `POST` | `/documents/upload` | Multipart `file`, `title`, optional `description`, `accessLevel`, `workspaceId` | Uploads `.md`, `.markdown`, or `.pdf`; maximum file size is 25 MiB. |
| `GET` | `/documents` | none | Lists viewable documents, ordered by update time. |
| `GET` | `/documents/:id` | none | Returns document metadata if viewable. |
| `GET` | `/documents/:id/access` | none | Returns `{ canEdit, isOwner }` for a viewable document. |
| `GET` | `/documents/:id/content` | none | Returns Markdown JSON content or streams a PDF. |
| `PATCH` | `/documents/:id` | JSON | Updates metadata, access, workspace, and Markdown content. |
| `DELETE` | `/documents/:id` | none | Owner-only deletion; removes the source file and database row. |
| `POST` | `/documents/:id/reindex` | none | Owner or `EDIT` grantee; returns `202` and starts indexing. |
| `GET` | `/documents/:id/permissions` | none | Owner-only list of explicit grants. |
| `PUT` | `/documents/:id/permissions` | `{ "email": string, "permission": "VIEW" | "EDIT" }` | Owner-only upsert of a grant for an existing user. |
| `DELETE` | `/documents/:id/permissions/:userId` | none | Owner-only revoke. |

Create Markdown example:

```json
{
  "title": "Runbook",
  "description": "Operations notes",
  "tags": ["operations", "internal"],
  "accessLevel": "TEAM",
  "workspaceId": "workspace-uuid",
  "content": "# Runbook\n\nRestart the service..."
}
```

`TEAM` requires `workspaceId`. When access changes to `PRIVATE` or `PUBLIC`, the backend clears the
workspace association. Only the owner can change `accessLevel`; an `EDIT` grantee can update content
and metadata permitted by the route but cannot manage access or delete the document.

## Search endpoints

### `POST /search`

Accepts:

```json
{
  "question": "What is the deployment rollback procedure?",
  "topK": 5
}
```

`topK` defaults to 5 and is limited to 20. The backend searches only documents the caller may view
that are `READY` and have a PageIndex ID. The response has this shape:

```json
{
  "answer": "...",
  "results": [
    {
      "document_id": "document-uuid",
      "section_path": "Operations > Rollback",
      "page_ref": 3,
      "preview": "..."
    }
  ]
}
```

Successful searches and the no-indexed-document response are saved to the authenticated user's
history.

### `GET /search/history`

Returns the user's 20 most recent search-history rows, newest first. History is private to the user.

## PageIndex service endpoints

The Python service is intended for internal service-to-service traffic and has no JWT layer.

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| `GET` | `/health` | none | `{ "status": "ok" }` |
| `POST` | `/index` | `document_id`, `file_path`, `source_type` | `document_id`, `status`, optional `error` |
| `GET` | `/index/:document_id/status` | none | Whether the JSON tree exists |
| `POST` | `/retrieve` | `question`, `document_ids`, optional `top_k` | Answer and section results |

The service must be able to read the shared `storage` volume and write the shared
`pageindex_store` volume. In Compose, both volumes are mounted into the backend and PageIndex
containers.

## Development commands

### Backend

```powershell
Set-Location backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
npm run build
npm test -- --runInBand
npm run lint
```

Use `npx prisma migrate dev --name <description>` when creating a new development migration. Do not
edit an already-applied migration in place.

### Frontend

```powershell
Set-Location frontend
npm ci
npm run dev
npx tsc -b
npm run build
npm run lint
```

### Python service

```powershell
Set-Location pageindex-service
python -m pytest -q
uvicorn app.main:app --reload --port 8001
```

The Docker image vendors the PageIndex source from its upstream repository during build. A host
development install must provide that package in the Python import path as well.

## Operations

Useful Compose commands:

```powershell
docker compose ps
docker compose logs -f backend
docker compose logs -f pageindex-service
docker compose restart backend
docker compose up --build -d backend frontend
```

Inspect the model and pull it manually when necessary:

```powershell
docker compose exec ollama ollama list
docker compose exec ollama ollama pull qwen2.5:3b-instruct
```

Persistent volumes:

| Volume | Contents |
| --- | --- |
| `pgdata` | PostgreSQL database |
| `storage` | Uploaded files and Markdown sources |
| `pageindex_store` | Derived PageIndex JSON trees |
| `ollama_data` | Downloaded model files |

Do not remove these volumes during routine troubleshooting. `docker compose down -v` deletes the
database, uploaded documents, indexes, and model cache.

## Troubleshooting

**Document remains `PENDING` or becomes `FAILED`:** inspect backend and PageIndex logs. Confirm both
containers share the same `storage` volume and that `PAGEINDEX_SERVICE_URL` is reachable from the
backend.

**Search returns `502`:** confirm PageIndex is healthy, Ollama is running, and the configured model
exists with `docker compose exec ollama ollama list`. Search also requires at least one accessible
document with `READY` status.

**Team document is not visible:** confirm the document is `TEAM`, has the intended `workspaceId`,
and the user is a member of that workspace. The owner must select the workspace before saving access
changes.

**Edit button is missing:** the user must be the owner or have an explicit `EDIT` grant. PDFs cannot
be edited. A `VIEW` grant is intentionally read-only.

**Backend tests behave differently locally:** tests use the configured `DATABASE_URL`. Run them
against a clean isolated database rather than a development database containing old public documents
or other manual-test data.
