import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/db";

const app = createApp();

describe("Workspaces API", () => {
  const suffix = Date.now();
  const ownerEmail = `ws-owner-${suffix}@example.com`;
  const memberEmail = `ws-member-${suffix}@example.com`;
  const password = "supersecret1";

  let ownerToken: string;
  let memberToken: string;
  let workspaceId: string;

  afterAll(async () => {
    await prisma.workspaceMember.deleteMany({ where: { workspace: { name: `WS ${suffix}` } } });
    await prisma.workspace.deleteMany({ where: { name: `WS ${suffix}` } });
    await prisma.user.deleteMany({ where: { email: { in: [ownerEmail, memberEmail] } } });
    await prisma.$disconnect();
  });

  beforeAll(async () => {
    const ownerSignup = await request(app)
      .post("/auth/signup")
      .send({ email: ownerEmail, password, name: "Owner" });
    ownerToken = ownerSignup.body.accessToken;

    const memberSignup = await request(app)
      .post("/auth/signup")
      .send({ email: memberEmail, password, name: "Member" });
    memberToken = memberSignup.body.accessToken;
  });

  it("creates a workspace with the creator as owner and admin member", async () => {
    const res = await request(app)
      .post("/workspaces")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: `WS ${suffix}` });

    expect(res.status).toBe(201);
    expect(res.body.members).toHaveLength(1);
    workspaceId = res.body.id;
  });

  it("rejects unauthenticated workspace creation", async () => {
    const res = await request(app).post("/workspaces").send({ name: "no-auth" });
    expect(res.status).toBe(401);
  });

  it("prevents a non-owner from adding members", async () => {
    const res = await request(app)
      .post(`/workspaces/${workspaceId}/members`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ email: memberEmail });

    expect(res.status).toBe(403);
  });

  it("allows the owner to add a member once", async () => {
    const res = await request(app)
      .post(`/workspaces/${workspaceId}/members`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ email: memberEmail });

    expect(res.status).toBe(201);
  });

  it("lists members for a workspace member", async () => {
    const res = await request(app)
      .get(`/workspaces/${workspaceId}/members`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });
});
