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
