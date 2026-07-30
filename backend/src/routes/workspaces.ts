import { Router } from "express";
import { z } from "zod";

import { prisma } from "../db";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth";

export const workspacesRouter = Router();

workspacesRouter.use(requireAuth);

const createWorkspaceSchema = z.object({
  name: z.string().min(1),
});

workspacesRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = createWorkspaceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const userId = req.user!.id;
  const workspace = await prisma.workspace.create({
    data: {
      name: parsed.data.name,
      ownerId: userId,
      members: {
        create: { userId, role: "ADMIN" },
      },
    },
    include: { members: true },
  });

  res.status(201).json(workspace);
});

workspacesRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const workspaces = await prisma.workspace.findMany({
    where: {
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    include: { members: true },
  });
  res.json(workspaces);
});

workspacesRouter.get("/:id/members", async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const userId = req.user!.id;

  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: id, userId } },
  });
  if (!membership) {
    res.status(403).json({ error: "Not a member of this workspace" });
    return;
  }

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: id },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  res.json(members);
});

const addMemberSchema = z.object({
  email: z.string().email(),
});

workspacesRouter.post("/:id/members", async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const userId = req.user!.id;

  const parsed = addMemberSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const workspace = await prisma.workspace.findUnique({ where: { id } });
  if (!workspace) {
    res.status(404).json({ error: "Workspace not found" });
    return;
  }
  if (workspace.ownerId !== userId) {
    res.status(403).json({ error: "Only the workspace owner can add members" });
    return;
  }

  const targetUser = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!targetUser) {
    res.status(404).json({ error: "User with that email not found" });
    return;
  }

  const member = await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: id, userId: targetUser.id } },
    update: {},
    create: { workspaceId: id, userId: targetUser.id, role: "MEMBER" },
  });

  res.status(201).json(member);
});
