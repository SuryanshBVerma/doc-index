import { apiClient } from "./client";

export interface SearchResult {
  document_id: string;
  section_path: string;
  page_ref: number | null;
  preview: string;
}

export interface SearchResponse {
  answer: string;
  results: SearchResult[];
}

export interface SearchHistoryEntry extends SearchResponse {
  id: string;
  question: string;
  createdAt: string;
}

export async function search(question: string, topK = 5): Promise<SearchResponse> {
  const res = await apiClient.post("/search", { question, topK });
  return res.data;
}

export async function getSearchHistory(): Promise<SearchHistoryEntry[]> {
  const res = await apiClient.get("/search/history");
  return res.data;
}
