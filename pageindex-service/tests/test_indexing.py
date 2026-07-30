import json
from pathlib import Path

import pytest

from app import indexing
from app.config import get_settings


@pytest.fixture(autouse=True)
def _tmp_store(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("PAGEINDEX_STORE_PATH", str(tmp_path))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_build_tree_markdown_persists_and_returns_status(monkeypatch, tmp_path):
    sample_tree = {"title": "Doc", "node_id": "0000", "nodes": []}

    async def fake_md_to_tree(**kwargs):
        return sample_tree

    monkeypatch.setattr("pageindex.page_index_md.md_to_tree", fake_md_to_tree)
    monkeypatch.setattr(
        "pageindex.utils.ConfigLoader.load",
        lambda self, opts: type(
            "Opt", (), {"if_add_node_summary": True, "if_add_doc_description": True, "model": "x"}
        )(),
    )

    md_file = tmp_path / "doc.md"
    md_file.write_text("# Hello")

    result = await indexing.build_tree("doc-1", str(md_file), "MARKDOWN")

    assert result["document_id"] == "doc-1"
    assert indexing.tree_exists("doc-1") is True

    persisted = json.loads((tmp_path / "doc-1.json").read_text())
    assert persisted["tree"] == sample_tree


def test_load_tree_returns_none_when_missing():
    assert indexing.load_tree("does-not-exist") is None


@pytest.mark.asyncio
async def test_build_tree_failure_propagates(monkeypatch, tmp_path):
    async def failing_md_to_tree(**kwargs):
        raise RuntimeError("LLM unavailable")

    monkeypatch.setattr("pageindex.page_index_md.md_to_tree", failing_md_to_tree)
    monkeypatch.setattr(
        "pageindex.utils.ConfigLoader.load",
        lambda self, opts: type(
            "Opt", (), {"if_add_node_summary": True, "if_add_doc_description": True, "model": "x"}
        )(),
    )

    md_file = tmp_path / "doc.md"
    md_file.write_text("# Hello")

    with pytest.raises(RuntimeError):
        await indexing.build_tree("doc-2", str(md_file), "MARKDOWN")
