import { apiClient } from "./client";

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  members: Array<{ id: string; userId: string; role: string }>;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  role: string;
  user: { id: string; email: string; name: string };
}

export async function listWorkspaces(): Promise<Workspace[]> {
  const res = await apiClient.get("/workspaces");
  return res.data;
}

export async function createWorkspace(name: string): Promise<Workspace> {
  const res = await apiClient.post("/workspaces", { name });
  return res.data;
}

export async function listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const res = await apiClient.get(`/workspaces/${workspaceId}/members`);
  return res.data;
}

export async function addWorkspaceMember(workspaceId: string, email: string): Promise<void> {
  await apiClient.post(`/workspaces/${workspaceId}/members`, { email });
}
