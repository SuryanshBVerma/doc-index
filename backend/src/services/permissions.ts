import { Document, WorkspaceMember } from "@prisma/client";

import { prisma } from "../db";

export async function canViewDocument(userId: string, document: Document): Promise<boolean> {
  if (document.ownerId === userId) return true;

  const explicitGrant = await prisma.documentPermission.findUnique({
    where: { documentId_userId: { documentId: document.id, userId } },
  });
  if (explicitGrant) return true;

  if (document.accessLevel === "PUBLIC") return true;

  if (document.accessLevel === "TEAM" && document.workspaceId) {
    const membership: WorkspaceMember | null = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: document.workspaceId, userId } },
    });
    return membership !== null;
  }

  // PRIVATE (or TEAM without a workspace) is owner-only beyond explicit grants.
  return false;
}

export async function canEditDocument(userId: string, document: Document): Promise<boolean> {
  if (document.ownerId === userId) return true;

  const explicitGrant = await prisma.documentPermission.findUnique({
    where: { documentId_userId: { documentId: document.id, userId } },
  });
  return explicitGrant?.permission === "EDIT";
}

export async function getAccessibleDocumentIds(userId: string): Promise<string[]> {
  const workspaceMemberships = await prisma.workspaceMember.findMany({
    where: { userId },
    select: { workspaceId: true },
  });
  const workspaceIds = workspaceMemberships.map((m) => m.workspaceId);

  const documents = await prisma.document.findMany({
    where: {
      OR: [
        { ownerId: userId },
        { accessLevel: "PUBLIC" },
        { accessLevel: "TEAM", workspaceId: { in: workspaceIds } },
        { permissions: { some: { userId } } },
      ],
    },
    select: { id: true },
  });

  return documents.map((d) => d.id);
}
