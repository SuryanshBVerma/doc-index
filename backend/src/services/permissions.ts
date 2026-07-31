import { Document, DocumentPermissionLevel, WorkspaceMember } from "@prisma/client";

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
      indexingStatus: "READY",
      pageIndexDocId: { not: null },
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

export async function listDocumentPermissions(ownerId: string, documentId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, ownerId: true },
  });
  if (!document) return { status: "not_found" as const };
  if (document.ownerId !== ownerId) return { status: "forbidden" as const };

  const permissions = await prisma.documentPermission.findMany({
    where: { documentId },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return { status: "ok" as const, permissions };
}

export async function upsertDocumentPermission(
  ownerId: string,
  documentId: string,
  email: string,
  permission: DocumentPermissionLevel,
) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, ownerId: true },
  });
  if (!document) return { status: "not_found" as const };
  if (document.ownerId !== ownerId) return { status: "forbidden" as const };

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true, name: true },
  });
  if (!user) return { status: "user_not_found" as const };
  if (user.id === ownerId) return { status: "owner" as const };

  const grant = await prisma.documentPermission.upsert({
    where: { documentId_userId: { documentId, userId: user.id } },
    update: { permission },
    create: { documentId, userId: user.id, permission },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  return { status: "ok" as const, grant };
}

export async function revokeDocumentPermission(ownerId: string, documentId: string, userId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, ownerId: true },
  });
  if (!document) return { status: "not_found" as const };
  if (document.ownerId !== ownerId) return { status: "forbidden" as const };

  const permission = await prisma.documentPermission.findUnique({
    where: { documentId_userId: { documentId, userId } },
  });
  if (!permission) return { status: "grant_not_found" as const };

  await prisma.documentPermission.delete({ where: { id: permission.id } });
  return { status: "ok" as const };
}
