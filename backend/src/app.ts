import cors from "cors";
import express, { Express, NextFunction, Request, Response } from "express";

import { requireAuth, AuthenticatedRequest } from "./middleware/auth";
import { authRouter } from "./routes/auth";
import { documentsRouter } from "./routes/documents";
import { searchRouter } from "./routes/search";
import { workspacesRouter } from "./routes/workspaces";

export function createApp(): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/auth", authRouter);
  app.use("/workspaces", workspacesRouter);
  app.use("/documents", documentsRouter);
  app.use("/search", searchRouter);

  app.get("/me", requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: err.message });
  });

  return app;
}
