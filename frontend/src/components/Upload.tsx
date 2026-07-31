import { useCallback, useState, type DragEvent, type ChangeEvent } from 'react'
import { authedFetch } from '../auth.js'

interface UploadProps {
  onUploaded: () => void
}

export default function Upload({ onUploaded }: UploadProps) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const uploadFile = useCallback(
    async (file: File) => {
      setError('')
      setUploading(true)
      try {
        const form = new FormData()
        form.append('file', file)
        const res = await authedFetch('/api/documents', { method: 'POST', body: form })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.error || 'upload failed')
        }
        onUploaded()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'upload failed')
      } finally {
        setUploading(false)
      }
    },
    [onUploaded]
  )

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) uploadFile(file)
  }

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) uploadFile(file)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`mb-6 rounded-lg border-2 border-dashed p-8 text-center ${
        dragging ? 'border-blue-700 bg-blue-50' : 'border-slate-300 bg-white'
      }`}
    >
      {uploading ? (
        <p className="text-slate-600">Uploading…</p>
      ) : (
        <>
          <p className="text-slate-600">Drop a PDF, Markdown, or text file here</p>
          <label className="cursor-pointer text-blue-800 underline">
            or choose a file
            <input type="file" accept=".pdf,.md,.markdown,.txt" onChange={onPick} hidden />
          </label>
        </>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
