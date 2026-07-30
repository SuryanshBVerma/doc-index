import { config } from "../config";

export interface IndexResult {
  document_id: string;
  status: "ready" | "failed";
  error?: string | null;
}

export interface RetrieveResult {
  answer: string;
  results: Array<{
    document_id: string;
    section_path: string;
    page_ref: number | null;
    preview: string;
  }>;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${config.pageIndexServiceUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`PageIndex service request to ${path} failed with status ${res.status}`);
  }
  return (await res.json()) as T;
}

export function indexDocument(
  documentId: string,
  filePath: string,
  sourceType: "MARKDOWN" | "PDF",
): Promise<IndexResult> {
  return postJson<IndexResult>("/index", {
    document_id: documentId,
    file_path: filePath,
    source_type: sourceType,
  });
}

export function retrieveDocuments(
  question: string,
  documentIds: string[],
  topK = 5,
): Promise<RetrieveResult> {
  return postJson<RetrieveResult>("/retrieve", {
    question,
    document_ids: documentIds,
    top_k: topK,
  });
}
