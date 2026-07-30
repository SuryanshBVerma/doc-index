import { apiClient } from "./client";

export type AccessLevel = "PRIVATE" | "TEAM" | "PUBLIC";
export type IndexingStatus = "PENDING" | "INDEXING" | "READY" | "FAILED";

export interface DocumentSummary {
  id: string;
  title: string;
  description: string | null;
  tags: string[];
  ownerId: string;
  workspaceId: string | null;
  accessLevel: AccessLevel;
  sourceType: "MARKDOWN" | "PDF";
  indexingStatus: IndexingStatus;
  updatedAt: string;
  createdAt: string;
}

export async function listDocuments(): Promise<DocumentSummary[]> {
  const res = await apiClient.get("/documents");
  return res.data;
}

export async function getDocument(id: string): Promise<DocumentSummary> {
  const res = await apiClient.get(`/documents/${id}`);
  return res.data;
}

export async function reindexDocument(id: string): Promise<void> {
  await apiClient.post(`/documents/${id}/reindex`);
}

export async function getDocumentContent(id: string): Promise<string> {
  const res = await apiClient.get(`/documents/${id}/content`);
  return res.data.content;
}

export async function createDocument(payload: {
  title: string;
  description?: string;
  tags?: string[];
  accessLevel: AccessLevel;
  workspaceId?: string;
  content?: string;
}): Promise<DocumentSummary> {
  const res = await apiClient.post("/documents", payload);
  return res.data;
}

export async function uploadDocument(payload: {
  title: string;
  accessLevel: AccessLevel;
  workspaceId?: string;
  file: File;
}): Promise<DocumentSummary> {
  const formData = new FormData();
  formData.append("title", payload.title);
  formData.append("accessLevel", payload.accessLevel);
  if (payload.workspaceId) formData.append("workspaceId", payload.workspaceId);
  formData.append("file", payload.file);

  const res = await apiClient.post("/documents/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}
