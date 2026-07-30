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
    <div className="max-w-3xl">
      <div className="mb-6">
        <SearchBar autoFocus />
      </div>

      {!question && <p className="text-gray-500">Ask a natural-language question to get started.</p>}
      {loading && <p className="text-gray-500">Searching...</p>}
      {error && <p className="text-red-600">{error}</p>}

      {answer && (
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-6">
          <p className="text-gray-800">{answer}</p>
        </div>
      )}

      <div className="space-y-3">
        {results.map((r, i) => (
          <Link
            key={`${r.document_id}-${i}`}
            to={`/documents/${r.document_id}`}
            className="block bg-white rounded-lg shadow p-4 hover:shadow-md transition-shadow"
          >
            <p className="font-medium text-gray-800">{r.documentTitle}</p>
            <p className="text-sm text-gray-500 mb-1">
              {r.section_path}
              {r.page_ref !== null ? ` · p. ${r.page_ref}` : ""}
            </p>
            <p className="text-sm text-gray-600">{r.preview}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
