import { useEffect, useState, type FormEvent } from 'react'
import { authedFetch } from '../auth.js'
import type { Document, TreeNode as TreeNodeType, AskResponse } from '../types.js'

interface HierarchyNode extends TreeNodeType {
  children: HierarchyNode[]
}

function buildHierarchy(nodes: TreeNodeType[]): HierarchyNode[] {
  const byId = new Map<string, HierarchyNode>(
    nodes.map((n) => [n.node_id, { ...n, children: [] }])
  )
  const roots: HierarchyNode[] = []
  for (const node of byId.values()) {
    if (node.parent_node_id && byId.has(node.parent_node_id)) {
      byId.get(node.parent_node_id)!.children.push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
}

function TreeNode({ node, highlightId }: { node: HierarchyNode; highlightId?: string }) {
  const [open, setOpen] = useState(true)
  const isHighlighted = node.node_id === highlightId

  return (
    <li id={`node-${node.node_id}`} className="list-none">
      <div
        onClick={() => setOpen((o) => !o)}
        className={`flex cursor-pointer items-baseline gap-2 rounded py-1 ${
          isHighlighted ? 'bg-amber-200 pl-1' : ''
        }`}
      >
        <span className="inline-block w-3 text-slate-500">
          {node.children.length ? (open ? '▾' : '▸') : '·'}
        </span>
        <span className="font-semibold text-slate-800">{node.title}</span>
        {node.start_index != null && (
          <span className="text-xs text-slate-500">
            p.{node.start_index}
            {node.end_index && node.end_index !== node.start_index ? `–${node.end_index}` : ''}
          </span>
        )}
      </div>
      {open && node.summary && <p className="ml-5 mb-1 text-sm text-slate-600">{node.summary}</p>}
      {open && node.children.length > 0 && (
        <ul className="list-none pl-4.5">
          {node.children.map((child) => (
            <TreeNode key={child.node_id} node={child} highlightId={highlightId} />
          ))}
        </ul>
      )}
    </li>
  )
}

interface PageProps {
  document: Document
  onBack: () => void
  highlightId?: string
}

// FR-4: Page view — renders a Document's Tree Index as a collapsible outline.
export default function Page({ document, onBack, highlightId: externalHighlightId }: PageProps) {
  const [nodes, setNodes] = useState<TreeNodeType[]>([])
  const [loading, setLoading] = useState(true)
  const [retrying, setRetrying] = useState(false)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [answer, setAnswer] = useState<AskResponse | null>(null)
  const [askError, setAskError] = useState('')
  const [highlightId, setHighlightId] = useState<string | undefined>(externalHighlightId)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    authedFetch(`/api/documents/${document.id}/tree`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setNodes(data)
      })
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [document.id])

  useEffect(() => {
    if (!highlightId) return
    const el = window.document.getElementById(`node-${highlightId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [highlightId, nodes])

  const tree = buildHierarchy(nodes)

  const retry = async () => {
    setRetrying(true)
    await authedFetch(`/api/documents/${document.id}/retry`, { method: 'POST' })
    setRetrying(false)
  }

  // FR-5: Ask a question against this document; grounds the answer in cited sections.
  const ask = async (e: FormEvent) => {
    e.preventDefault()
    setAsking(true)
    setAskError('')
    setAnswer(null)
    try {
      const res = await authedFetch(`/api/documents/${document.id}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'failed to answer')
      setAnswer(data)
      setHighlightId(data.citations?.[0]?.node_id)
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'failed to answer')
    } finally {
      setAsking(false)
    }
  }

  return (
    <div>
      <button onClick={onBack} className="mb-3 text-sm text-blue-800 hover:underline">
        ← Back to Library
      </button>
      <h1 className="text-2xl font-semibold text-slate-800">{document.title}</h1>
      <p className="mb-4 mt-1 inline-block rounded-full bg-slate-200 px-2 py-0.5 text-xs capitalize text-slate-700">
        {document.status}
      </p>

      {document.status === 'processing' && <p className="text-slate-600">Generating tree index…</p>}
      {document.status === 'queued' && <p className="text-slate-600">Queued for indexing…</p>}
      {document.status === 'failed' && (
        <p className="text-red-600">
          Indexing failed.{' '}
          <button
            onClick={retry}
            disabled={retrying}
            className="rounded bg-red-100 px-2 py-1 text-red-700 hover:bg-red-200 disabled:opacity-60"
          >
            {retrying ? 'Retrying…' : 'Retry'}
          </button>
        </p>
      )}

      {document.status === 'ready' && (
        <form onSubmit={ask} className="my-4 flex gap-2">
          <input
            type="text"
            placeholder="Ask a question about this document…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
            className="flex-1 rounded border border-slate-300 p-2 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking}
            className="rounded bg-blue-800 px-4 text-white hover:bg-blue-900 disabled:opacity-60"
          >
            {asking ? 'Thinking…' : 'Ask'}
          </button>
        </form>
      )}
      {askError && <p className="text-red-600">{askError}</p>}
      {answer && (
        <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3">
          <p className="text-slate-800">{answer.answer}</p>
          {answer.citations?.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">
              Cited:{' '}
              {answer.citations.map((c, i) => (
                <span key={c.node_id}>
                  {i > 0 && ', '}
                  <a
                    href={`#node-${c.node_id}`}
                    onClick={() => setHighlightId(c.node_id)}
                    className="text-blue-800 hover:underline"
                  >
                    {c.title} (p.{c.start_index}-{c.end_index})
                  </a>
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      {document.status === 'ready' && loading && <p className="text-slate-600">Loading outline…</p>}
      {document.status === 'ready' && !loading && tree.length === 0 && (
        <p className="text-slate-600">No sections found.</p>
      )}
      {document.status === 'ready' && !loading && tree.length > 0 && (
        <ul className="list-none pl-0">
          {tree.map((node) => (
            <TreeNode key={node.node_id} node={node} highlightId={highlightId} />
          ))}
        </ul>
      )}
    </div>
  )
}
