#!/bin/sh
set -e

MODEL="${OLLAMA_MODEL:-qwen2.5:7b-instruct}"
HOST="${OLLAMA_BASE_URL:-http://ollama:11434}"

echo "Waiting for Ollama at ${HOST}..."
until curl -sf "${HOST}/api/tags" >/dev/null 2>&1; do
  sleep 2
done

echo "Pulling model: ${MODEL}"
curl -sf "${HOST}/api/pull" -d "{\"name\": \"${MODEL}\"}"
echo "Model pull complete: ${MODEL}"
