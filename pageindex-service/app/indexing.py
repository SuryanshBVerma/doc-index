import json
import os
from pathlib import Path
from typing import Any, Literal

from .config import get_settings, litellm_model_name

SourceType = Literal["MARKDOWN", "PDF"]


def _tree_path(document_id: str) -> Path:
    settings = get_settings()
    store = Path(settings.pageindex_store_path)
    store.mkdir(parents=True, exist_ok=True)
    return store / f"{document_id}.json"


async def build_tree(document_id: str, file_path: str, source_type: SourceType) -> dict[str, Any]:
    """
    Build a PageIndex tree structure for a document and persist it to disk.
    Uses the open-source PageIndex package, configured via LiteLLM to call Ollama.
    """
    settings = get_settings()
    model = litellm_model_name(settings)
    os.environ.setdefault("OLLAMA_API_BASE", settings.ollama_base_url)

    if source_type == "PDF":
        from pageindex import page_index_main
        from pageindex.utils import ConfigLoader

        opt = ConfigLoader().load({"model": model})
        tree = page_index_main(file_path, opt)
    else:
        from pageindex.page_index_md import md_to_tree
        from pageindex.utils import ConfigLoader

        opt = ConfigLoader().load({"model": model})
        tree = await md_to_tree(
            md_path=file_path,
            if_thinning=False,
            min_token_threshold=5000,
            if_add_node_summary=opt.if_add_node_summary,
            summary_token_threshold=200,
            model=opt.model,
            if_add_doc_description=opt.if_add_doc_description,
            if_add_node_text=True,
            if_add_node_id=True,
        )

    payload = {"document_id": document_id, "source_type": source_type, "tree": tree}
    _tree_path(document_id).write_text(json.dumps(payload, indent=2, ensure_ascii=False))
    return payload


def load_tree(document_id: str) -> dict[str, Any] | None:
    path = _tree_path(document_id)
    if not path.exists():
        return None
    return json.loads(path.read_text())


def tree_exists(document_id: str) -> bool:
    return _tree_path(document_id).exists()
