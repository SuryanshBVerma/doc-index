import fs from "fs";
import path from "path";

import request from "supertest";

import { createApp } from "../src/app";
import { config } from "../src/config";
import { prisma } from "../src/db";

jest.mock("../src/services/pageIndexClient", () => ({
  indexDocument: jest.fn().mockResolvedValue({ document_id: "mock", status: "ready" }),
}));

const app = createApp();

describe("Documents API", () => {
  const suffix = Date.now();
  const ownerEmail = `doc-owner-${suffix}@example.com`;
  const outsiderEmail = `doc-outsider-${suffix}@example.com`;
  const password = "supersecret1";

  let ownerToken: string;
  let outsiderToken: string;
  let privateDocId: string;

  beforeAll(async () => {
    const owner = await request(app)
      .post("/auth/signup")
      .send({ email: ownerEmail, password, name: "Doc Owner" });
    ownerToken = owner.body.accessToken;

    const outsider = await request(app)
      .post("/auth/signup")
      .send({ email: outsiderEmail, password, name: "Doc Outsider" });
    outsiderToken = outsider.body.accessToken;
  });

  afterAll(async () => {
    await prisma.document.deleteMany({ where: { owner: { email: ownerEmail } } });
    await prisma.user.deleteMany({ where: { email: { in: [ownerEmail, outsiderEmail] } } });
    await prisma.$disconnect();

    if (fs.existsSync(config.storagePath)) {
      for (const f of fs.readdirSync(config.storagePath)) {
        fs.unlinkSync(path.join(config.storagePath, f));
      }
    }
  });

  it("creates a markdown document with default PRIVATE access", async () => {
    const res = await request(app)
      .post("/documents")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: "My private note" });

    expect(res.status).toBe(201);
    expect(res.body.accessLevel).toBe("PRIVATE");
    expect(res.body.indexingStatus).toBe("PENDING");
    privateDocId = res.body.id;
  });

  it("denies an outsider from viewing a private document", async () => {
    const res = await request(app)
      .get(`/documents/${privateDocId}`)
      .set("Authorization", `Bearer ${outsiderToken}`);

    expect(res.status).toBe(403);
  });

  it("denies an outsider from fetching a private document's content", async () => {
    const res = await request(app)
      .get(`/documents/${privateDocId}/content`)
      .set("Authorization", `Bearer ${outsiderToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 404 for content when no file exists on a document created without content", async () => {
    const res = await request(app)
      .get(`/documents/${privateDocId}/content`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
  });

  it("allows the owner to view their private document", async () => {
    const res = await request(app)
      .get(`/documents/${privateDocId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
  });

  it("allows the owner to switch access levels with a workspace", async () => {
    const workspace = await prisma.workspace.create({
      data: {
        name: `Document workspace ${suffix}`,
        ownerId: (await prisma.user.findUniqueOrThrow({ where: { email: ownerEmail } })).id,
        members: { create: { userId: (await prisma.user.findUniqueOrThrow({ where: { email: ownerEmail } })).id, role: "ADMIN" } },
      },
    });

    const team = await request(app)
      .patch(`/documents/${privateDocId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ accessLevel: "TEAM", workspaceId: workspace.id });
    expect(team.status).toBe(200);
    expect(team.body.accessLevel).toBe("TEAM");
    expect(team.body.workspaceId).toBe(workspace.id);

    const publicDoc = await request(app)
      .patch(`/documents/${privateDocId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ accessLevel: "PUBLIC" });
    expect(publicDoc.status).toBe(200);
    expect(publicDoc.body.workspaceId).toBeNull();

    await prisma.workspaceMember.deleteMany({ where: { workspaceId: workspace.id } });
    await prisma.workspace.delete({ where: { id: workspace.id } });
  });

  it("allows the owner to edit Markdown content", async () => {
    const tmpFile = path.join(config.storagePath, `edit-${suffix}.md`);
    fs.writeFileSync(tmpFile, "before");
    const created = await prisma.document.create({
      data: { title: "Editable note", ownerId: (await prisma.user.findUniqueOrThrow({ where: { email: ownerEmail } })).id, sourceType: "MARKDOWN", filePath: tmpFile },
    });

    const update = await request(app)
      .patch(`/documents/${created.id}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ content: "after" });
    expect(update.status).toBe(200);
    expect(fs.readFileSync(tmpFile, "utf8")).toBe("after");
    await prisma.document.delete({ where: { id: created.id } });
    fs.unlinkSync(tmpFile);
  });

  it("denies an outsider from editing a private document", async () => {
    const res = await request(app)
      .patch(`/documents/${privateDocId}`)
      .set("Authorization", `Bearer ${outsiderToken}`)
      .send({ title: "hacked" });

    expect(res.status).toBe(403);
  });

  it("uploads a markdown file and creates a matching document record", async () => {
    const tmpFile = path.join(__dirname, "fixture.md");
    fs.writeFileSync(tmpFile, "# Hello world");

    const res = await request(app)
      .post("/documents/upload")
      .set("Authorization", `Bearer ${ownerToken}`)
      .field("title", "Uploaded doc")
      .field("accessLevel", "PUBLIC")
      .attach("file", tmpFile);

    expect(res.status).toBe(201);
    expect(res.body.sourceType).toBe("MARKDOWN");
    expect(res.body.indexingStatus).toBe("PENDING");
    expect(fs.existsSync(res.body.filePath)).toBe(true);

    const contentRes = await request(app)
      .get(`/documents/${res.body.id}/content`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(contentRes.status).toBe(200);
    expect(contentRes.body.content).toBe("# Hello world");

    const outsiderContentRes = await request(app)
      .get(`/documents/${res.body.id}/content`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(outsiderContentRes.status).toBe(200); // PUBLIC access level

    const reindexRes = await request(app)
      .post(`/documents/${res.body.id}/reindex`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(reindexRes.status).toBe(202);

    const outsiderReindexRes = await request(app)
      .post(`/documents/${res.body.id}/reindex`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(outsiderReindexRes.status).toBe(403);

    fs.unlinkSync(tmpFile);
  });

  it("rejects uploads with disallowed file types", async () => {
    const tmpFile = path.join(__dirname, "fixture.exe");
    fs.writeFileSync(tmpFile, "not a real executable");

    const res = await request(app)
      .post("/documents/upload")
      .set("Authorization", `Bearer ${ownerToken}`)
      .field("title", "Bad upload")
      .attach("file", tmpFile);

    expect(res.status).toBe(400);
    fs.unlinkSync(tmpFile);
  });

  it("rejects upload requests without a file", async () => {
    const res = await request(app)
      .post("/documents/upload")
      .set("Authorization", `Bearer ${ownerToken}`)
      .field("title", "No file");

    expect(res.status).toBe(400);
  });

  it("allows only the owner to grant and revoke document permissions", async () => {
    const createRes = await request(app)
      .post("/documents")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: "Permission-managed doc" });
    const documentId = createRes.body.id as string;

    const outsiderList = await request(app)
      .get(`/documents/${documentId}/permissions`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(outsiderList.status).toBe(403);

    const grant = await request(app)
      .put(`/documents/${documentId}/permissions`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ email: outsiderEmail, permission: "VIEW" });
    expect(grant.status).toBe(200);
    expect(grant.body.permission).toBe("VIEW");

    const accessible = await request(app)
      .get(`/documents/${documentId}`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(accessible.status).toBe(200);

    const update = await request(app)
      .put(`/documents/${documentId}/permissions`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ email: outsiderEmail, permission: "EDIT" });
    expect(update.status).toBe(200);
    expect(update.body.permission).toBe("EDIT");

    const access = await request(app)
      .get(`/documents/${documentId}/access`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(access.status).toBe(200);
    expect(access.body.canEdit).toBe(true);

    const permissions = await request(app)
      .get(`/documents/${documentId}/permissions`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(permissions.status).toBe(200);
    expect(permissions.body).toHaveLength(1);

    const revoke = await request(app)
      .delete(`/documents/${documentId}/permissions/${permissions.body[0].userId}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(revoke.status).toBe(204);

    const inaccessible = await request(app)
      .get(`/documents/${documentId}`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(inaccessible.status).toBe(403);
  });
});
