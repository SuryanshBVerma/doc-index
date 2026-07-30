import { prisma } from "../src/db";
import { canEditDocument, canViewDocument } from "../src/services/permissions";

describe("Permission matrix", () => {
  const suffix = Date.now();
  let owner: { id: string };
  let teamMember: { id: string };
  let outsider: { id: string };
  let workspaceId: string;

  beforeAll(async () => {
    owner = await prisma.user.create({
      data: { email: `owner-${suffix}@example.com`, passwordHash: "x", name: "Owner" },
    });
    teamMember = await prisma.user.create({
      data: { email: `team-${suffix}@example.com`, passwordHash: "x", name: "Team Member" },
    });
    outsider = await prisma.user.create({
      data: { email: `outsider-${suffix}@example.com`, passwordHash: "x", name: "Outsider" },
    });

    const workspace = await prisma.workspace.create({
      data: {
        name: `Workspace ${suffix}`,
        ownerId: owner.id,
        members: {
          create: [
            { userId: owner.id, role: "ADMIN" },
            { userId: teamMember.id, role: "MEMBER" },
          ],
        },
      },
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await prisma.document.deleteMany({ where: { ownerId: owner.id } });
    await prisma.workspaceMember.deleteMany({ where: { workspaceId } });
    await prisma.workspace.deleteMany({ where: { id: workspaceId } });
    await prisma.user.deleteMany({ where: { id: { in: [owner.id, teamMember.id, outsider.id] } } });
    await prisma.$disconnect();
  });

  it("PRIVATE document is only visible to the owner", async () => {
    const doc = await prisma.document.create({
      data: { title: "Private doc", ownerId: owner.id, accessLevel: "PRIVATE" },
    });

    expect(await canViewDocument(owner.id, doc)).toBe(true);
    expect(await canViewDocument(teamMember.id, doc)).toBe(false);
    expect(await canViewDocument(outsider.id, doc)).toBe(false);
  });

  it("TEAM document is visible to workspace members but not outsiders", async () => {
    const doc = await prisma.document.create({
      data: {
        title: "Team doc",
        ownerId: owner.id,
        accessLevel: "TEAM",
        workspaceId,
      },
    });

    expect(await canViewDocument(owner.id, doc)).toBe(true);
    expect(await canViewDocument(teamMember.id, doc)).toBe(true);
    expect(await canViewDocument(outsider.id, doc)).toBe(false);
  });

  it("PUBLIC document is visible to any authenticated user", async () => {
    const doc = await prisma.document.create({
      data: { title: "Public doc", ownerId: owner.id, accessLevel: "PUBLIC" },
    });

    expect(await canViewDocument(owner.id, doc)).toBe(true);
    expect(await canViewDocument(teamMember.id, doc)).toBe(true);
    expect(await canViewDocument(outsider.id, doc)).toBe(true);
  });

  it("only the owner (or an explicit EDIT grant) can edit a document", async () => {
    const doc = await prisma.document.create({
      data: { title: "Editable doc", ownerId: owner.id, accessLevel: "PUBLIC" },
    });

    expect(await canEditDocument(owner.id, doc)).toBe(true);
    expect(await canEditDocument(outsider.id, doc)).toBe(false);

    await prisma.documentPermission.create({
      data: { documentId: doc.id, userId: outsider.id, permission: "EDIT" },
    });

    expect(await canEditDocument(outsider.id, doc)).toBe(true);
  });
});
