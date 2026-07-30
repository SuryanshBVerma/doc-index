import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { uploadDocument } from "../api/documents";
import type { AccessLevel } from "../api/documents";

export function UploadDocumentPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [accessLevel, setAccessLevel] = useState<AccessLevel>("PRIVATE");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setFile(e.target.files?.[0] ?? null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !file) {
      setError("Title and file are required");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const doc = await uploadDocument({ title: title.trim(), accessLevel, file });
      navigate(`/documents/${doc.id}`);
    } catch {
      setError("Upload failed. Only PDF and Markdown files are supported.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Upload a document</h2>
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-4">
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div>
          <label className="block text-sm text-gray-600 mb-1" htmlFor="title">
            Title
          </label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1" htmlFor="access">
            Access
          </label>
          <select
            id="access"
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value as AccessLevel)}
            className="w-full border rounded px-3 py-2"
          >
            <option value="PRIVATE">Private</option>
            <option value="PUBLIC">Public</option>
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1" htmlFor="file">
            File (PDF or Markdown)
          </label>
          <input
            id="file"
            type="file"
            accept=".pdf,.md,.markdown"
            onChange={handleFileChange}
            className="w-full"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 text-white rounded py-2 font-medium disabled:opacity-50"
        >
          {submitting ? "Uploading..." : "Upload"}
        </button>
      </form>
    </div>
  );
}
