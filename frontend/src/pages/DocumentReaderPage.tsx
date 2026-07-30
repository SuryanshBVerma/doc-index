import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { getDocument, getDocumentContent, reindexDocument } from "../api/documents";
import type { DocumentSummary } from "../api/documents";
import { AccessLevelBadge, IndexingStatusBadge } from "../components/Badges";

export function DocumentReaderPage() {
  const { id } = useParams<{ id: string }>();
  const [document, setDocument] = useState<DocumentSummary | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getDocument(id)
      .then(setDocument)
      .catch(() => setError("You do not have access to this document."));
  }, [id]);

  useEffect(() => {
    if (!id || !document) return;
    if (document.indexingStatus === "PENDING" || document.indexingStatus === "INDEXING") {
      const interval = setInterval(() => {
        getDocument(id).then(setDocument);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [id, document]);

  useEffect(() => {
    if (!id || !document) return;
    if (document.sourceType === "MARKDOWN") {
      getDocumentContent(id)
        .then(setContent)
        .catch(() => setContent(null));
    }
  }, [id, document]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!document) return <p className="text-gray-500">Loading document...</p>;

  async function handleRetryIndexing() {
    if (!id) return;
    await reindexDocument(id);
    getDocument(id).then(setDocument);
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-2 mb-2">
        <h2 className="text-xl font-semibold text-gray-800">{document.title}</h2>
        <AccessLevelBadge level={document.accessLevel} />
        <IndexingStatusBadge status={document.indexingStatus} />
        {document.indexingStatus === "FAILED" && (
          <button
            onClick={handleRetryIndexing}
            className="text-xs text-blue-600 hover:underline"
          >
            Retry indexing
          </button>
        )}
      </div>
      {document.description && <p className="text-gray-500 mb-4">{document.description}</p>}

      <div className="bg-white rounded-lg shadow p-6">
        {document.sourceType === "PDF" ? (
          <a
            href={`${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000"}/documents/${document.id}/content`}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:underline"
          >
            Open PDF
          </a>
        ) : content !== null ? (
          <pre className="whitespace-pre-wrap font-sans text-gray-800">{content}</pre>
        ) : (
          <p className="text-gray-400">No content available.</p>
        )}
      </div>
    </div>
  );
}
