import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { listDocuments } from "../api/documents";
import type { DocumentSummary } from "../api/documents";
import { AccessLevelBadge, IndexingStatusBadge } from "../components/Badges";
import { SearchBar } from "../components/SearchBar";

export function DashboardPage() {
  const [recent, setRecent] = useState<DocumentSummary[]>([]);

  useEffect(() => {
    listDocuments().then((docs) => setRecent(docs.slice(0, 5)));
  }, []);

  return (
    <div className="max-w-3xl">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Dashboard</h2>
      <div className="mb-8">
        <SearchBar />
      </div>

      <h3 className="text-sm font-medium text-gray-500 uppercase mb-2">Recent documents</h3>
      {recent.length === 0 ? (
        <p className="text-gray-500">No documents yet.</p>
      ) : (
        <ul className="space-y-2">
          {recent.map((doc) => (
            <li
              key={doc.id}
              className="bg-white rounded-lg shadow p-4 flex items-center justify-between"
            >
              <Link to={`/documents/${doc.id}`} className="text-blue-600 hover:underline">
                {doc.title}
              </Link>
              <div className="flex gap-2">
                <AccessLevelBadge level={doc.accessLevel} />
                <IndexingStatusBadge status={doc.indexingStatus} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
