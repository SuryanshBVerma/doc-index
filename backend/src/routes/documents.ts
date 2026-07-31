import fs from "fs";
import path from "path";

import { Router } from "express";
import multer from "multer";
import { z } from "zod";

import { config } from "../config";
import { prisma } from "../db";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth";
import {
  canEditDocument,
  canViewDocument,
  getAccessibleDocumentIds,
  listDocumentPermissions,
  revokeDocumentPermission,
  upsertDocumentPermission,
} from "../services/permissions";
import { indexDocument } from "../services/pageIndexClient";

export const documentsRouter = Router();

async function triggerIndexing(documentId: string, filePath: string, sourceType: "MARKDOWN" | "PDF") {
  try {
    await prisma.document.update({
      where: { id: documentId },
      data: { indexingStatus: "INDEXING" },
    });
    const result = await indexDocument(documentId, filePath, sourceType);
    await prisma.document.update({
      where: { id: documentId },
      data: {
        indexingStatus: result.status === "ready" ? "READY" : "FAILED",
        pageIndexDocId: result.status === "ready" ? documentId : null,
      },
    });
  } catch {
    await prisma.document.update({
      where: { id: documentId },
      data: { indexingStatus: "FAILED" },
    });
  }
}

documentsRouter.use(requireAuth);

const ALLOWED_EXTENSIONS = new Set([".md", ".markdown", ".pdf"]);

fs.mkdirSync(config.storagePath, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.storagePath),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const createDocumentSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]),
  accessLevel: z.enum(["PRIVATE", "TEAM", "PUBLIC"]).default("PRIVATE"),
  workspaceId: z.string().optional(),
  content: z.string().optional(),
});

documentsRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = createDocumentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { title, description, tags, accessLevel, workspaceId, content } = parsed.data;
  const userId = req.user!.id;

  if (accessLevel === "TEAM" && !workspaceId) {
    res.status(400).json({ error: "workspaceId is required for TEAM access level" });
    return;
  }

  if (workspaceId) {
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!membership) {
      res.status(403).json({ error: "Not a member of the specified workspace" });
      return;
    }
  }

  let filePath: string | undefined;
  if (content !== undefined) {
    filePath = path.join(config.storagePath, `${Date.now()}-${Math.random().toString(36).slice(2)}.md`);
    fs.writeFileSync(filePath, content);
  }

  const document = await prisma.document.create({
    data: {
      title,
      description,
      tags,
      accessLevel,
      workspaceId,
      ownerId: userId,
      sourceType: "MARKDOWN",
      filePath,
      indexingStatus: "PENDING",
    },
  });

  if (filePath) {
    void triggerIndexing(document.id, filePath, "MARKDOWN");
  }

  res.status(201).json(document);
});

documentsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const ids = await getAccessibleDocumentIds(req.user!.id);
  const documents = await prisma.document.findMany({
    where: { id: { in: ids } },
    orderBy: { updatedAt: "desc" },
  });
  res.json(documents);
});

documentsRouter.get("/:id/access", async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (!(await canViewDocument(req.user!.id, document))) {
    res.status(403).json({ error: "You do not have access to this document" });
    return;
  }
  res.json({ canEdit: await canEditDocument(req.user!.id, document), isOwner: document.ownerId === req.user!.id });
});

documentsRouter.get("/:id", async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (!(await canViewDocument(req.user!.id, document))) {
    res.status(403).json({ error: "You do not have access to this document" });
    return;
  }
  res.json(document);
});

documentsRouter.get("/:id/content", async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (!(await canViewDocument(req.user!.id, document))) {
    res.status(403).json({ error: "You do not have access to this document" });
    return;
  }
  if (!document.filePath || !fs.existsSync(document.filePath)) {
    res.status(404).json({ error: "No file content available for this document" });
    return;
  }

  if (document.sourceType === "PDF") {
    res.setHeader("Content-Type", "application/pdf");
    fs.createReadStream(document.filePath).pipe(res);
    return;
  }

  res.json({ content: fs.readFileSync(document.filePath, "utf-8") });
});

documentsRouter.get("/:id/permissions", async (req: AuthenticatedRequest, res) => {
  const result = await listDocumentPermissions(req.user!.id, req.params.id);
  if (result.status === "not_found") {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (result.status === "forbidden") {
    res.status(403).json({ error: "Only the document owner can manage permissions" });
    return;
  }
  res.json(result.permissions);
});

const documentPermissionSchema = z.object({
  email: z.string().email(),
  permission: z.enum(["VIEW", "EDIT"]),
});

documentsRouter.put("/:id/permissions", async (req: AuthenticatedRequest, res) => {
  const parsed = documentPermissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const result = await upsertDocumentPermission(
    req.user!.id,
    req.params.id,
    parsed.data.email,
    parsed.data.permission,
  );
  if (result.status === "not_found") {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (result.status === "forbidden") {
    res.status(403).json({ error: "Only the document owner can manage permissions" });
    return;
  }
  if (result.status === "user_not_found") {
    res.status(404).json({ error: "User with that email not found" });
    return;
  }
  if (result.status === "owner") {
    res.status(400).json({ error: "The owner already has full access" });
    return;
  }
  res.status(200).json(result.grant);
});

documentsRouter.delete("/:id/permissions/:userId", async (req: AuthenticatedRequest, res) => {
  const result = await revokeDocumentPermission(req.user!.id, req.params.id, req.params.userId);
  if (result.status === "not_found") {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (result.status === "forbidden") {
    res.status(403).json({ error: "Only the document owner can manage permissions" });
    return;
  }
  if (result.status === "grant_not_found") {
    res.status(404).json({ error: "Permission grant not found" });
    return;
  }
  res.status(204).send();
});

documentsRouter.post("/:id/reindex", async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (!(await canEditDocument(req.user!.id, document))) {
    res.status(403).json({ error: "You do not have permission to reindex this document" });
    return;
  }
  if (!document.filePath) {
    res.status(400).json({ error: "This document has no file content to index" });
    return;
  }

  void triggerIndexing(document.id, document.filePath, document.sourceType);
  res.status(202).json({ indexingStatus: "INDEXING" });
});

const updateDocumentSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  accessLevel: z.enum(["PRIVATE", "TEAM", "PUBLIC"]).optional(),
  workspaceId: z.string().nullable().optional(),
  content: z.string().optional(),
});

documentsRouter.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  const parsed = updateDocumentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  if (parsed.data.accessLevel !== undefined && document.ownerId !== req.user!.id) {
    res.status(403).json({ error: "Only the document owner can change access level" });
    return;
  }
  if (!(await canEditDocument(req.user!.id, document))) {
    res.status(403).json({ error: "You do not have permission to edit this document" });
    return;
  }

  const { workspaceId, accessLevel, content, ...documentMetadata } = parsed.data;
  const nextAccessLevel = accessLevel ?? document.accessLevel;
  const nextWorkspaceId = nextAccessLevel === "TEAM"
    ? (workspaceId === undefined ? document.workspaceId : workspaceId)
    : null;
  if (nextAccessLevel === "TEAM" && !nextWorkspaceId) {
    res.status(400).json({ error: "workspaceId is required for TEAM access level" });
    return;
  }
  if (nextWorkspaceId) {
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: nextWorkspaceId, userId: req.user!.id } },
    });
    if (!membership) {
      res.status(403).json({ error: "Not a member of the specified workspace" });
      return;
    }
  }

  if (content !== undefined && document.sourceType !== "MARKDOWN") {
    res.status(400).json({ error: "Only Markdown documents can be edited" });
    return;
  }
  if (content !== undefined) {
    if (!document.filePath) {
      res.status(400).json({ error: "This document has no editable file content" });
      return;
    }
    fs.writeFileSync(document.filePath, content);
  }

  const updated = await prisma.document.update({
    where: { id: document.id },
    data: { ...documentMetadata, accessLevel: nextAccessLevel, workspaceId: nextWorkspaceId },
  });
  res.json(updated);
});

documentsRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  if (document.ownerId !== req.user!.id) {
    res.status(403).json({ error: "Only the owner can delete this document" });
    return;
  }

  if (document.filePath && fs.existsSync(document.filePath)) {
    fs.unlinkSync(document.filePath);
  }
  await prisma.document.delete({ where: { id: document.id } });
  res.status(204).send();
});

const uploadMetadataSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  accessLevel: z.enum(["PRIVATE", "TEAM", "PUBLIC"]).default("PRIVATE"),
  workspaceId: z.string().optional(),
});

function handleUpload(
  req: AuthenticatedRequest,
  res: import("express").Response,
  next: import("express").NextFunction,
) {
  upload.single("file")(req, res, (err: unknown) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
      return;
    }
    next();
  });
}

documentsRouter.post("/upload", handleUpload, async (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  const uploadedExt = path.extname(req.file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(uploadedExt)) {
    fs.unlinkSync(req.file.path);
    res.status(400).json({ error: "Only PDF and Markdown files are supported" });
    return;
  }

  const parsed = uploadMetadataSchema.safeParse(req.body);
  if (!parsed.success) {
    fs.unlinkSync(req.file.path);
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { title, description, accessLevel, workspaceId } = parsed.data;
  const userId = req.user!.id;

  if (workspaceId) {
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!membership) {
      fs.unlinkSync(req.file.path);
      res.status(403).json({ error: "Not a member of the specified workspace" });
      return;
    }
  }

  const ext = path.extname(req.file.originalname).toLowerCase();
  const sourceType = ext === ".pdf" ? "PDF" : "MARKDOWN";

  const document = await prisma.document.create({
    data: {
      title,
      description,
      accessLevel,
      workspaceId,
      ownerId: userId,
      sourceType,
      filePath: req.file.path,
      indexingStatus: "PENDING",
    },
  });

  void triggerIndexing(document.id, document.filePath!, sourceType);

  res.status(201).json(document);
});
