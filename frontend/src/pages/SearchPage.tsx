import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getDocument } from "../api/documents";
import { getSearchHistory, search } from "../api/search";
import type { SearchHistoryEntry, SearchResult } from "../api/search";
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
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);

  useEffect(() => {
    getSearchHistory().then(setHistory).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!question) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- kicking off a data fetch for a new query param
    setLoading(true);
    setError(null);
    search(question)
      .then(async (res) => {
        setAnswer(res.answer);
        getSearchHistory().then(setHistory).catch(() => undefined);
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

      {history.length > 0 && (
        <section className="mt-10">
          <div className="mb-3 flex items-end justify-between"><div><p className="eyebrow mb-1">Your trail</p><h3 className="text-lg font-semibold text-slate-900">Recent searches</h3></div><span className="text-xs text-slate-400">Saved automatically</span></div>
          <div className="grid gap-3 md:grid-cols-2">
            {history.map((entry) => (
              <Link key={entry.id} to={`/search?q=${encodeURIComponent(entry.question)}`} className="studio-card block p-4 transition hover:border-teal-300">
                <p className="font-semibold text-slate-800">{entry.question}</p>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{entry.answer}</p>
                <p className="mt-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">{new Date(entry.createdAt).toLocaleString()}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
