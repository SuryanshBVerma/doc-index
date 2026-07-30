import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { listDocuments } from "../api/documents";
import type { DocumentSummary } from "../api/documents";
import { AccessLevelBadge, IndexingStatusBadge } from "../components/Badges";

export function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listDocuments()
      .then(setDocuments)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-gray-500">Loading documents...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-800">Documents</h2>
        <div className="flex gap-2">
          <Link to="/documents/upload" className="bg-white border text-sm px-3 py-2 rounded">
            Upload
          </Link>
          <Link to="/documents/new" className="bg-blue-600 text-white text-sm px-3 py-2 rounded">
            New document
          </Link>
        </div>
      </div>

      {documents.length === 0 ? (
        <p className="text-gray-500">No documents yet.</p>
      ) : (
        <table className="w-full bg-white rounded-lg shadow overflow-hidden">
          <thead className="bg-gray-100 text-left text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-4 py-2">Title</th>
              <th className="px-4 py-2">Last edited</th>
              <th className="px-4 py-2">Access</th>
              <th className="px-4 py-2">Indexing</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => (
              <tr key={doc.id} className="border-t">
                <td className="px-4 py-2">
                  <Link to={`/documents/${doc.id}`} className="text-blue-600 hover:underline">
                    {doc.title}
                  </Link>
                </td>
                <td className="px-4 py-2 text-sm text-gray-500">
                  {new Date(doc.updatedAt).toLocaleString()}
                </td>
                <td className="px-4 py-2">
                  <AccessLevelBadge level={doc.accessLevel} />
                </td>
                <td className="px-4 py-2">
                  <IndexingStatusBadge status={doc.indexingStatus} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
