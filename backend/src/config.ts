import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl:
    process.env.DATABASE_URL ??
    "postgresql://docindex:docindex@localhost:5432/docindex",
  jwtSecret: process.env.JWT_SECRET ?? "change-me",
  jwtAccessTtl: process.env.JWT_ACCESS_TTL ?? "30m",
  jwtRefreshTtl: process.env.JWT_REFRESH_TTL ?? "7d",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "qwen2.5:3b-instruct",
  storagePath: process.env.STORAGE_PATH ?? "./storage",
  pageIndexStorePath: process.env.PAGEINDEX_STORE_PATH ?? "./pageindex_store",
  pageIndexServiceUrl: process.env.PAGEINDEX_SERVICE_URL ?? "http://localhost:8001",
};
