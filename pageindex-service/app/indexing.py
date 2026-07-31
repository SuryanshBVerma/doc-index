import json
import asyncio
from pathlib import Path
from typing import Any, Literal

from .config import get_settings

SourceType = Literal["MARKDOWN", "PDF"]


def _tree_path(document_id: str) -> Path:
    settings = get_settings()
    store = Path(settings.pageindex_store_path)
    store.mkdir(parents=True, exist_ok=True)
    return store / f"{document_id}.json"


async def build_tree(document_id: str, file_path: str, source_type: SourceType) -> dict[str, Any]:
    """
    Build a PageIndex tree structure for a document and persist it to disk.
    Uses PageIndex Flash (layout/heading based, no LLM) so indexing is fast and offline;
    the LLM is only invoked later, during retrieval/answer synthesis.
    """
    if source_type == "PDF":
        from pageindex.flash import page_index_flash

        tree = await asyncio.to_thread(page_index_flash, file_path)
    else:
        from pageindex.page_index_md import md_to_tree

        tree = await md_to_tree(
            md_path=file_path,
            if_thinning=False,
            if_add_node_summary="no",
            if_add_node_text="yes",
            if_add_node_id="yes",
        )

    payload = {"document_id": document_id, "source_type": source_type, "tree": tree}
    target = _tree_path(document_id)
    temporary = target.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(payload, indent=2, ensure_ascii=False))
    temporary.replace(target)
    return payload


def load_tree(document_id: str) -> dict[str, Any] | None:
    path = _tree_path(document_id)
    if not path.exists():
        return None
    return json.loads(path.read_text())


def tree_exists(document_id: str) -> bool:
    return _tree_path(document_id).exists()
