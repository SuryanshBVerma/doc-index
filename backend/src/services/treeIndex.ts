import { askGemini } from './gemini.js'

interface RawTreeNode {
  title: string
  start_index?: number | null
  end_index?: number | null
  summary?: string
  nodes?: RawTreeNode[]
}

export interface FlatTreeNode {
  node_id: string
  parent_node_id: string | null
  title: string
  start_index: number | null
  end_index: number | null
  summary: string
}

const TREE_PROMPT = (pages: string[]) => `You are building a PageIndex-style table-of-contents tree for a document.
The document is split into pages, each marked "[PAGE n]". Read it and produce a hierarchical
outline of its real sections (not artificial chunks) — the way a human would build a table of contents.

Return ONLY a JSON array (no markdown fences, no prose) of node objects with this shape:
[{"title": "...", "start_index": <page number section starts on>, "end_index": <page number section ends on>, "summary": "1-2 sentence summary", "nodes": [ ...same shape, nested subsections... ]}]

Keep top-level nodes to the document's real major sections. Nest subsections under "nodes" when they exist.

DOCUMENT:
${pages.map((text, i) => `[PAGE ${i + 1}]\n${text}`).join('\n\n')}`

function extractJson(raw: string): RawTreeNode[] {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = fenced ? fenced[1] : raw
  return JSON.parse(candidate.trim())
}

// Flattens the (possibly nested) tree Gemini returns into rows for tree_nodes,
// assigning stable node_id/parent_node_id pairs (mirrors PageIndex's node_id shape).
function flatten(
  nodes: RawTreeNode[],
  parentId: string | null = null,
  counter: { n: number } = { n: 0 }
): FlatTreeNode[] {
  const rows: FlatTreeNode[] = []
  for (const node of nodes) {
    counter.n += 1
    const nodeId = String(counter.n).padStart(4, '0')
    rows.push({
      node_id: nodeId,
      parent_node_id: parentId,
      title: node.title,
      start_index: node.start_index ?? null,
      end_index: node.end_index ?? null,
      summary: node.summary ?? '',
    })
    if (Array.isArray(node.nodes) && node.nodes.length) {
      rows.push(...flatten(node.nodes, nodeId, counter))
    }
  }
  return rows
}

// Builds a flat list of tree_nodes rows (with parent links) for one document's pages.
export async function buildTreeIndex(pages: string[]): Promise<FlatTreeNode[]> {
  const raw = await askGemini(TREE_PROMPT(pages))
  const tree = extractJson(raw)
  return flatten(tree)
}
