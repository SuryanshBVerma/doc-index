import { useState, type FormEvent } from 'react'
import { authedFetch } from '../auth.js'
import type { Document, GlobalSearchResponse } from '../types.js'

interface GlobalSearchProps {
  onOpenDocument: (doc: Document, highlightId?: string) => void
}

// Global search — reasoning-based retrieval across every indexed document in the library.
export default function GlobalSearch({ onOpenDocument }: GlobalSearchProps) {
  const [question, setQuestion] = useState('')
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<GlobalSearchResponse | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSearching(true)
    setError('')
    setResult(null)
    try {
      const res = await authedFetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'search failed')
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'search failed')
    } finally {
      setSearching(false)
    }
  }

  const openCitation = (c: GlobalSearchResponse['citations'][number]) => {
    onOpenDocument(
      { id: c.document_id, title: c.document_title, status: 'ready', created_at: '' },
      c.node_id
    )
  }

  return (
    <div className="mb-6">
      <form onSubmit={submit} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="🔍 Search across all your documents…"
          required
          className="flex-1 rounded border border-slate-300 p-2 focus:border-blue-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={searching}
          className="rounded bg-blue-800 px-4 text-white hover:bg-blue-900 disabled:opacity-60"
        >
          {searching ? 'Searching…' : 'Search'}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {result && (
        <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3">
          <p className="text-slate-800">{result.answer}</p>
          {result.citations.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">
              Cited:{' '}
              {result.citations.map((c, i) => (
                <span key={`${c.document_id}-${c.node_id}`}>
                  {i > 0 && ', '}
                  <button
                    onClick={() => openCitation(c)}
                    className="text-blue-800 underline hover:text-blue-900"
                  >
                    {c.document_title} — {c.title} (p.{c.start_index}-{c.end_index})
                  </button>
                </span>
              ))}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
