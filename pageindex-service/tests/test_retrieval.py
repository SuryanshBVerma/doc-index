import json
from pathlib import Path

import pytest

from app import retrieval
from app.config import get_settings


@pytest.fixture(autouse=True)
def _tmp_store(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("PAGEINDEX_STORE_PATH", str(tmp_path))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _write_tree(tmp_path: Path, document_id: str) -> None:
    payload = {
        "document_id": document_id,
        "source_type": "MARKDOWN",
        "tree": {
            "doc_name": "doc",
            "line_count": 10,
            "structure": [
                {
                    "title": "Intro",
                    "node_id": "0001",
                    "line_num": 1,
                    "text": "intro text",
                    "nodes": [
                        {"title": "Sub", "node_id": "0002", "line_num": 3, "text": "sub text", "nodes": []}
                    ],
                }
            ],
        },
    }
    (tmp_path / f"{document_id}.json").write_text(json.dumps(payload))


def test_collect_candidate_nodes_unwraps_structure_key(tmp_path: Path):
    _write_tree(tmp_path, "doc-1")

    candidates = retrieval._collect_candidate_nodes(["doc-1"])

    assert [c["title"] for c in candidates] == ["Intro", "Sub"]
    assert candidates[1]["section_path"] == "Intro > Sub"
    assert candidates[0]["page_ref"] == 1


@pytest.mark.asyncio
async def test_retrieve_uses_ollama_and_returns_grounded_results(monkeypatch, tmp_path: Path):
    _write_tree(tmp_path, "doc-1")
    calls = []

    async def fake_acompletion(**kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            return {"choices": [{"message": {"content": '{"indices": [0, 1]}'}}]}
        return {"choices": [{"message": {"content": "The document explains the introduction."}}]}

    monkeypatch.setattr(retrieval.litellm, "acompletion", fake_acompletion)

    result = await retrieval.retrieve("What is the introduction?", ["doc-1"], top_k=2)

    assert result["answer"] == "The document explains the introduction."
    assert [item["document_id"] for item in result["results"]] == ["doc-1", "doc-1"]
    assert result["results"][1]["section_path"] == "Intro > Sub"
    assert all(call["model"] == "ollama/qwen2.5:3b-instruct" for call in calls)
    assert all(call["api_base"] == get_settings().ollama_base_url for call in calls)
