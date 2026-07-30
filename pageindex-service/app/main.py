from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from .indexing import build_tree, tree_exists
from .retrieval import retrieve

app = FastAPI(title="PageIndex Service", version="0.1.0")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


class IndexRequest(BaseModel):
    document_id: str
    file_path: str
    source_type: Literal["MARKDOWN", "PDF"]


class IndexResponse(BaseModel):
    document_id: str
    status: Literal["ready", "failed"]
    error: str | None = None


@app.post("/index", response_model=IndexResponse)
async def index_document(payload: IndexRequest) -> IndexResponse:
    try:
        await build_tree(payload.document_id, payload.file_path, payload.source_type)
        return IndexResponse(document_id=payload.document_id, status="ready")
    except Exception as exc:  # noqa: BLE001 - surface any indexing failure to the caller
        return IndexResponse(document_id=payload.document_id, status="failed", error=str(exc))


@app.get("/index/{document_id}/status")
def index_status(document_id: str) -> dict:
    return {"document_id": document_id, "indexed": tree_exists(document_id)}


class RetrieveRequest(BaseModel):
    question: str
    document_ids: list[str]
    top_k: int = 5


@app.post("/retrieve")
async def retrieve_documents(payload: RetrieveRequest) -> dict:
    if not payload.document_ids:
        raise HTTPException(status_code=400, detail="document_ids must not be empty")
    return await retrieve(payload.question, payload.document_ids, payload.top_k)
