import json
from typing import Any

import litellm

from .config import get_settings, litellm_model_name
from .indexing import load_tree


def _flatten_nodes(document_id: str, node: dict[str, Any], path: list[str]) -> list[dict[str, Any]]:
    """Flatten a PageIndex tree into a list of {document_id, node_id, section_path, title, summary, text}."""
    title = node.get("title", "")
    current_path = path + [title] if title else path
    flat: list[dict[str, Any]] = [
        {
            "document_id": document_id,
            "node_id": node.get("node_id"),
            "section_path": " > ".join(current_path),
            "title": title,
            "summary": node.get("summary", ""),
            "page_ref": node.get("start_index", node.get("line_num")),
            "text": node.get("text", ""),
        }
    ]
    for child in node.get("nodes", []):
        flat.extend(_flatten_nodes(document_id, child, current_path))
    return flat


def _collect_candidate_nodes(document_ids: list[str]) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    for document_id in document_ids:
        payload = load_tree(document_id)
        if not payload:
            continue
        tree = payload["tree"]
        roots = tree.get("structure", tree) if isinstance(tree, dict) else tree
        roots = roots if isinstance(roots, list) else [roots]
        for root in roots:
            candidates.extend(_flatten_nodes(document_id, root, []))
    return candidates


def _response_content(response: Any) -> str:
    content = response.get("choices", [{}])[0].get("message", {}).get("content", "")
    return content if isinstance(content, str) else ""


async def retrieve(question: str, document_ids: list[str], top_k: int = 5) -> dict[str, Any]:
    """
    Reasoning-based (vectorless) retrieval over PageIndex tree structures, restricted to
    document_ids the caller has already verified the requesting user may access.
    """
    settings = get_settings()
    model = litellm_model_name(settings)

    candidates = _collect_candidate_nodes(document_ids)
    if not candidates:
        return {"answer": "No indexed documents are available to search.", "results": []}

    catalog = [
        {
            "index": i,
            "document_id": c["document_id"],
            "section_path": c["section_path"],
            "summary": c["summary"] or c["title"],
        }
        for i, c in enumerate(candidates)
    ]

    selection_prompt = (
        "You are a document retrieval reasoning engine. Given a user question and a catalog of "
        "document sections (with their summaries), select the section indices most relevant to "
        f"answering the question. Return at most {top_k} indices as a JSON array of integers, "
        'e.g. {"indices": [2, 5]}. Only use indices present in the catalog.\n\n'
        f"Question: {question}\n\nCatalog:\n{json.dumps(catalog, ensure_ascii=False)}"
    )

    selection_response = await litellm.acompletion(
        model=model,
        api_base=settings.ollama_base_url,
        messages=[{"role": "user", "content": selection_prompt}],
        response_format={"type": "json_object"},
    )
    selection_raw = _response_content(selection_response)
    try:
        selected_indices = json.loads(selection_raw).get("indices", [])
    except (json.JSONDecodeError, AttributeError):
        selected_indices = []

    selected = [candidates[i] for i in selected_indices if 0 <= i < len(candidates)][:top_k]
    if not selected:
        selected = candidates[:top_k]

    context = "\n\n".join(
        f"[{s['document_id']} | {s['section_path']}]\n{s['text'] or s['summary']}" for s in selected
    )
    synthesis_prompt = (
        "Answer the user's question concisely using only the provided document sections. "
        "Cite the section path(s) you used.\n\n"
        f"Question: {question}\n\nSections:\n{context}"
    )
    synthesis_response = await litellm.acompletion(
        model=model,
        api_base=settings.ollama_base_url,
        messages=[{"role": "user", "content": synthesis_prompt}],
    )
    answer = _response_content(synthesis_response)

    return {
        "answer": answer,
        "results": [
            {
                "document_id": s["document_id"],
                "section_path": s["section_path"],
                "page_ref": s["page_ref"],
                "preview": (s["summary"] or s["text"])[:280],
            }
            for s in selected
        ],
    }
