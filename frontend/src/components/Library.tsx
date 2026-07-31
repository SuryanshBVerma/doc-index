import type { Document } from '../types.js'

interface LibraryProps {
  documents: Document[]
  onOpen: (doc: Document) => void
}

const STATUS_STYLES: Record<Document['status'], string> = {
  queued: 'bg-slate-200 text-slate-700',
  processing: 'bg-slate-200 text-slate-700',
  ready: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-700',
}

export default function Library({ documents, onOpen }: LibraryProps) {
  if (!documents.length) {
    return <p className="text-slate-600">No documents yet — upload one to get started.</p>
  }

  return (
    <ul className="overflow-hidden rounded-lg bg-white">
      {documents.map((doc) => (
        <li
          key={doc.id}
          onClick={() => onOpen(doc)}
          className="flex cursor-pointer items-center justify-between border-b border-slate-100 px-4 py-3 last:border-b-0 hover:bg-slate-50"
        >
          <span className="text-slate-800">{doc.title}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLES[doc.status]}`}>
            {doc.status}
          </span>
        </li>
      ))}
    </ul>
  )
}
