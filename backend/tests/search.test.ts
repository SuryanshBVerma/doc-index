import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/db";

jest.mock("../src/services/pageIndexClient", () => ({
  retrieveDocuments: jest.fn(),
}));

import { retrieveDocuments } from "../src/services/pageIndexClient";

const app = createApp();
const mockedRetrieve = retrieveDocuments as jest.Mock;

describe("Search API", () => {
  const suffix = Date.now();
  const email = `search-user-${suffix}@example.com`;
  const password = "supersecret1";
  let token: string;

  beforeAll(async () => {
    const signup = await request(app)
      .post("/auth/signup")
      .send({ email, password, name: "Search User" });
    token = signup.body.accessToken;
  });

  afterAll(async () => {
    await prisma.document.deleteMany({ where: { owner: { email } } });
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  afterEach(() => {
    mockedRetrieve.mockReset();
  });

  it("rejects unauthenticated search requests", async () => {
    const res = await request(app).post("/search").send({ question: "hello" });
    expect(res.status).toBe(401);
  });

  it("rejects requests without a question", async () => {
    const res = await request(app)
      .post("/search")
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it("returns a fallback message when the user has no accessible documents", async () => {
    const res = await request(app)
      .post("/search")
      .set("Authorization", `Bearer ${token}`)
      .send({ question: "What is the refund policy?" });

    expect(res.status).toBe(200);
    expect(res.body.results).toEqual([]);
    expect(mockedRetrieve).not.toHaveBeenCalled();
  });

  it("forwards the search to pageIndexClient when documents are accessible", async () => {
    const doc = await prisma.document.create({
      data: {
        title: "Policy doc",
        ownerId: (await prisma.user.findUniqueOrThrow({ where: { email } })).id,
        accessLevel: "PUBLIC",
        indexingStatus: "READY",
        pageIndexDocId: "policy-doc",
      },
    });

    mockedRetrieve.mockResolvedValue({
      answer: "Refunds are processed within 30 days.",
      results: [{ document_id: doc.id, section_path: "Policy > Refunds", page_ref: 2, preview: "..." }],
    });

    const res = await request(app)
      .post("/search")
      .set("Authorization", `Bearer ${token}`)
      .send({ question: "What is the refund policy?" });

    expect(res.status).toBe(200);
    expect(res.body.answer).toContain("Refunds");
    expect(mockedRetrieve).toHaveBeenCalledWith(
      "What is the refund policy?",
      expect.arrayContaining([doc.id]),
      5,
    );

    await prisma.document.delete({ where: { id: doc.id } });
  });

  it("returns 502 when the pageindex service call fails", async () => {
    const doc = await prisma.document.create({
      data: {
        title: "Policy doc 2",
        ownerId: (await prisma.user.findUniqueOrThrow({ where: { email } })).id,
        accessLevel: "PUBLIC",
        indexingStatus: "READY",
        pageIndexDocId: "policy-doc-2",
      },
    });

    mockedRetrieve.mockRejectedValue(new Error("service down"));

    const res = await request(app)
      .post("/search")
      .set("Authorization", `Bearer ${token}`)
      .send({ question: "anything" });

    expect(res.status).toBe(502);

    await prisma.document.delete({ where: { id: doc.id } });
  });
});
