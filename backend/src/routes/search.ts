import { Router } from "express";
import { z } from "zod";

import { prisma } from "../db";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth";
import { retrieveDocuments } from "../services/pageIndexClient";
import { getAccessibleDocumentIds } from "../services/permissions";

export const searchRouter = Router();

searchRouter.use(requireAuth);

const searchSchema = z.object({
  question: z.string().min(1),
  topK: z.number().int().positive().max(20).optional(),
});

searchRouter.get("/history", async (req: AuthenticatedRequest, res) => {
  const history = await prisma.searchHistory.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  res.json(history);
});

searchRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const accessibleDocumentIds = await getAccessibleDocumentIds(req.user!.id);
  if (accessibleDocumentIds.length === 0) {
    const result = { answer: "You don't have access to any indexed documents yet.", results: [] };
    await prisma.searchHistory.create({
      data: { userId: req.user!.id, question: parsed.data.question, answer: result.answer, results: result.results },
    });
    res.json(result);
    return;
  }

  try {
    const result = await retrieveDocuments(
      parsed.data.question,
      accessibleDocumentIds,
      parsed.data.topK ?? 5,
    );
    await prisma.searchHistory.create({
      data: {
        userId: req.user!.id,
        question: parsed.data.question,
        answer: result.answer,
        results: result.results,
      },
    });
    res.json(result);
  } catch {
    res.status(502).json({ error: "Search is temporarily unavailable" });
  }
});
