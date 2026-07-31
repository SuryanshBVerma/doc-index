from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_index_endpoint_returns_ready_on_success(monkeypatch):
    async def fake_build_tree(document_id, file_path, source_type):
        return {"document_id": document_id, "tree": {}}

    monkeypatch.setattr("app.main.build_tree", fake_build_tree)

    res = client.post(
        "/index",
        json={"document_id": "doc-1", "file_path": "/tmp/doc.md", "source_type": "MARKDOWN"},
    )
    assert res.status_code == 200
    assert res.json() == {"document_id": "doc-1", "status": "ready", "error": None}


def test_index_endpoint_returns_failed_on_error(monkeypatch):
    async def failing_build_tree(document_id, file_path, source_type):
        raise RuntimeError("boom")

    monkeypatch.setattr("app.main.build_tree", failing_build_tree)

    res = client.post(
        "/index",
        json={"document_id": "doc-2", "file_path": "/tmp/doc.md", "source_type": "MARKDOWN"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "failed"
    assert "boom" in body["error"]


def test_retrieve_endpoint_rejects_empty_document_ids():
    res = client.post("/retrieve", json={"question": "What is this?", "document_ids": []})
    assert res.status_code == 422


def test_retrieve_endpoint_rejects_invalid_top_k():
    res = client.post(
        "/retrieve", json={"question": "What is this?", "document_ids": ["doc-1"], "top_k": 0}
    )
    assert res.status_code == 422


def test_retrieve_endpoint_returns_answer_and_results(monkeypatch):
    async def fake_retrieve(question, document_ids, top_k):
        return {
            "answer": "It's a test.",
            "results": [{"document_id": "doc-1", "section_path": "A > B", "page_ref": 1, "preview": "..."}],
        }

    monkeypatch.setattr("app.main.retrieve", fake_retrieve)

    res = client.post(
        "/retrieve", json={"question": "What is this?", "document_ids": ["doc-1"], "top_k": 3}
    )
    assert res.status_code == 200
    assert res.json()["answer"] == "It's a test."
