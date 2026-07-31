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
    <div className="mx-auto max-w-6xl">
      <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow mb-3">Good to see you</p><h2 className="page-title">Your knowledge, in one place.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Search across your local documents with answers grounded in the source material.</p></div>
        <Link to="/documents/new" className="inline-flex items-center justify-center rounded-xl bg-[#17212b] px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700">+ New document</Link>
      </div>
      <div className="studio-card mb-8 overflow-hidden bg-[#e4eee9] p-6 sm:p-8"><p className="eyebrow mb-3">Ask your library</p><h3 className="mb-5 text-2xl font-semibold tracking-tight text-slate-900">What are you trying to find?</h3><SearchBar /><p className="mt-4 text-xs text-slate-500">Answers use only documents you can access and include section references.</p></div>
      <div className="mb-8 grid gap-4 sm:grid-cols-3"><div className="studio-card p-5"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Documents</p><p className="mt-2 text-3xl font-semibold text-slate-900">{recent.length}</p><p className="mt-1 text-xs text-slate-500">recently updated</p></div><div className="studio-card p-5"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Index status</p><p className="mt-2 text-3xl font-semibold text-teal-700">{recent.filter((doc) => doc.indexingStatus === "READY").length}</p><p className="mt-1 text-xs text-slate-500">ready to search</p></div><div className="studio-card p-5"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Privacy</p><p className="mt-2 text-3xl font-semibold text-slate-900">Local</p><p className="mt-1 text-xs text-slate-500">your data stays nearby</p></div></div>
      <div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">Library pulse</p><h3 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Recent documents</h3></div><Link to="/documents" className="text-sm font-semibold text-teal-700 hover:text-teal-900">View all →</Link></div>
      {recent.length === 0 ? (
        <div className="studio-card p-8 text-center"><p className="text-sm text-slate-500">No documents yet. Start with a note or upload a PDF.</p></div>
      ) : (
        <ul className="studio-card divide-y divide-slate-100 overflow-hidden">
          {recent.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-4 p-5 transition hover:bg-slate-50"
            >
              <Link to={`/documents/${doc.id}`} className="min-w-0"><p className="truncate font-semibold text-slate-800">{doc.title}</p><p className="mt-1 text-xs text-slate-400">Updated {new Date(doc.updatedAt).toLocaleDateString()}</p></Link>
              <div className="flex shrink-0 gap-2">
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
