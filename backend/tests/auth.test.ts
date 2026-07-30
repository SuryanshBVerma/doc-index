import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/db";

const app = createApp();

async function cleanupUser(email: string) {
  await prisma.user.deleteMany({ where: { email } });
}

describe("Auth flows", () => {
  const email = "test-auth-user@example.com";
  const password = "supersecret1";

  afterAll(async () => {
    await cleanupUser(email);
    await prisma.$disconnect();
  });

  beforeAll(async () => {
    await cleanupUser(email);
  });

  it("signs up a new user and returns tokens", async () => {
    const res = await request(app)
      .post("/auth/signup")
      .send({ email, password, name: "Test User" });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();
    expect(res.body.user.email).toBe(email);
  });

  it("rejects duplicate signup", async () => {
    const res = await request(app)
      .post("/auth/signup")
      .send({ email, password, name: "Test User" });

    expect(res.status).toBe(409);
  });

  it("logs in with correct credentials", async () => {
    const res = await request(app).post("/auth/login").send({ email, password });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  it("rejects login with wrong password", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email, password: "wrongpassword" });

    expect(res.status).toBe(401);
  });

  it("allows access to a protected route with a valid access token", async () => {
    const login = await request(app).post("/auth/login").send({ email, password });
    const res = await request(app)
      .get("/me")
      .set("Authorization", `Bearer ${login.body.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(email);
  });

  it("rejects access to a protected route without a token", async () => {
    const res = await request(app).get("/me");
    expect(res.status).toBe(401);
  });

  it("rejects access to a protected route with an invalid token", async () => {
    const res = await request(app).get("/me").set("Authorization", "Bearer not-a-real-token");
    expect(res.status).toBe(401);
  });

  it("issues a new access token from a valid refresh token", async () => {
    const login = await request(app).post("/auth/login").send({ email, password });
    const res = await request(app)
      .post("/auth/refresh")
      .send({ refreshToken: login.body.refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  it("rejects refresh with an access token instead of a refresh token", async () => {
    const login = await request(app).post("/auth/login").send({ email, password });
    const res = await request(app)
      .post("/auth/refresh")
      .send({ refreshToken: login.body.accessToken });

    expect(res.status).toBe(401);
  });
});
