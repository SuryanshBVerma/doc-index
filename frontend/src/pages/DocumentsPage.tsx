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
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="eyebrow mb-2">Your library</p><h2 className="page-title">Documents</h2><p className="mt-2 text-sm text-slate-500">Browse everything you have permission to read.</p></div>
        <div className="flex gap-2">
          <Link to="/documents/upload" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:text-teal-700">
            Upload
          </Link>
          <Link to="/documents/new" className="rounded-xl bg-[#17212b] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700">
            New document
          </Link>
        </div>
      </div>

      {documents.length === 0 ? (
        <div className="studio-card p-10 text-center"><p className="text-sm text-slate-500">No documents yet.</p></div>
      ) : (
        <div className="studio-card overflow-hidden"><table className="w-full">
          <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-4">Title</th><th className="px-5 py-4">Last edited</th><th className="px-5 py-4">Access</th><th className="px-5 py-4">Indexing</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => (
              <tr key={doc.id} className="border-t border-slate-100 transition hover:bg-slate-50">
                <td className="px-5 py-4">
                  <Link to={`/documents/${doc.id}`} className="font-semibold text-slate-800 hover:text-teal-700">
                    {doc.title}
                  </Link>
                </td>
                <td className="px-5 py-4 text-sm text-slate-500">
                  {new Date(doc.updatedAt).toLocaleString()}
                </td>
                <td className="px-5 py-4">
                  <AccessLevelBadge level={doc.accessLevel} />
                </td>
                <td className="px-5 py-4">
                  <IndexingStatusBadge status={doc.indexingStatus} />
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}
