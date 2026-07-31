import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getDocument } from "../api/documents";
import { search } from "../api/search";
import type { SearchResult } from "../api/search";
import { SearchBar } from "../components/SearchBar";

interface EnrichedResult extends SearchResult {
  documentTitle: string;
}

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const question = searchParams.get("q") ?? "";

  const [answer, setAnswer] = useState<string | null>(null);
  const [results, setResults] = useState<EnrichedResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!question) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- kicking off a data fetch for a new query param
    setLoading(true);
    setError(null);
    search(question)
      .then(async (res) => {
        setAnswer(res.answer);
        const titles = await Promise.all(
          res.results.map(async (r) => {
            try {
              const doc = await getDocument(r.document_id);
              return { ...r, documentTitle: doc.title };
            } catch {
              return { ...r, documentTitle: "Untitled document" };
            }
          }),
        );
        setResults(titles);
      })
      .catch(() => setError("Search is temporarily unavailable."))
      .finally(() => setLoading(false));
  }, [question]);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8"><p className="eyebrow mb-2">Local retrieval</p><h2 className="page-title mb-2">Ask your library</h2><p className="text-sm text-slate-500">Natural-language answers, grounded in your indexed documents.</p></div><div className="mb-8">
        <SearchBar autoFocus />
      </div>

      {!question && <div className="studio-card border-dashed p-10 text-center"><p className="text-sm text-slate-500">Ask a question to search across your indexed library.</p></div>}
      {loading && <p className="text-sm text-slate-500">Following the evidence...</p>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {answer && (
        <div className="studio-card mb-8 border-l-4 border-l-[#d7a84f] p-6">
          <p className="eyebrow mb-3">Synthesized answer</p><p className="leading-7 text-slate-800">{answer}</p>
        </div>
      )}

      {results.length > 0 && <p className="eyebrow mb-3">Source references</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {results.map((r, i) => (
          <Link
            key={`${r.document_id}-${i}`}
            to={`/documents/${r.document_id}`}
            className="studio-card block p-5 transition hover:-translate-y-0.5 hover:border-teal-300"
          >
            <p className="font-semibold text-slate-800">{r.documentTitle}</p>
            <p className="mb-2 mt-2 text-xs font-medium text-teal-700">
              {r.section_path}
              {r.page_ref !== null ? ` · p. ${r.page_ref}` : ""}
            </p>
            <p className="text-sm leading-6 text-slate-500">{r.preview}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
