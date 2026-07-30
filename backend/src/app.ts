import cors from "cors";
import express, { Express } from "express";

import { requireAuth, AuthenticatedRequest } from "./middleware/auth";
import { authRouter } from "./routes/auth";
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

  app.get("/me", requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  return app;
}
