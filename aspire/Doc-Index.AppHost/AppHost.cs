var builder = DistributedApplication.CreateBuilder(args);

var ollamaModel = builder.AddParameter("ollama-model", "qwen2.5:3b-instruct");
var postgresUser = builder.AddParameter("postgres-user", "docindex");
var postgresPassword = builder.AddParameter("postgres-password", "docindex", secret: true);

var postgresServer = builder.AddPostgres("postgres", postgresUser, postgresPassword, port: 5432)
    .WithDataVolume("doc-index-pgdata");
var postgresDb = postgresServer.AddDatabase("docindex");

var databaseUrl = ReferenceExpression.Create(
    $"postgresql://{postgresUser}:{postgresPassword}@{postgresServer.Resource.PrimaryEndpoint.Property(EndpointProperty.Host)}:{postgresServer.Resource.PrimaryEndpoint.Property(EndpointProperty.Port)}/docindex");

var ollama = builder.AddContainer("ollama", "ollama/ollama", "latest")
    .WithVolume("doc-index-ollama-data", "/root/.ollama")
    .WithEndpoint(port: 11434, targetPort: 11434, name: "http");

var ollamaEndpoint = ollama.GetEndpoint("http");

// Repo root is the build context for all Dockerfiles, matching docker-compose.yml.
var repoRoot = "../..";

var pageIndexService = builder.AddDockerfile("pageindex-service", repoRoot, "docker/pageindex-service.Dockerfile")
    .WithHttpEndpoint(port: 8001, targetPort: 8001)
    .WithEnvironment("OLLAMA_BASE_URL", ollamaEndpoint)
    .WithEnvironment("OLLAMA_MODEL", ollamaModel)
    .WithEnvironment("PAGEINDEX_STORE_PATH", "/data/pageindex_store")
    .WithVolume("doc-index-storage", "/data/storage")
    .WithVolume("doc-index-pageindex-store", "/data/pageindex_store")
    .WaitFor(ollama);

var backend = builder.AddDockerfile("backend", repoRoot, "docker/backend.Dockerfile")
    .WithHttpEndpoint(port: 4000, targetPort: 4000)
    .WithEnvironment("PORT", "4000")
    .WithEnvironment("DATABASE_URL", databaseUrl)
    .WithEnvironment("JWT_SECRET", builder.AddParameter("jwt-secret", "change-me", secret: true))
    .WithEnvironment("OLLAMA_BASE_URL", ollamaEndpoint)
    .WithEnvironment("OLLAMA_MODEL", ollamaModel)
    .WithEnvironment("STORAGE_PATH", "/data/storage")
    .WithEnvironment("PAGEINDEX_STORE_PATH", "/data/pageindex_store")
    .WithEnvironment("PAGEINDEX_SERVICE_URL", pageIndexService.GetEndpoint("http"))
    .WithVolume("doc-index-storage", "/data/storage")
    .WithVolume("doc-index-pageindex-store", "/data/pageindex_store")
    .WaitFor(postgresDb)
    .WaitFor(pageIndexService);

builder.AddDockerfile("frontend", repoRoot, "docker/frontend.Dockerfile")
    .WithBuildArg("VITE_API_BASE_URL", backend.GetEndpoint("http"))
    .WithHttpEndpoint(port: 5173, targetPort: 80)
    .WaitFor(backend);

builder.Build().Run();
