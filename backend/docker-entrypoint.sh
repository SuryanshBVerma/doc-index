#!/bin/sh
set -e

# Retry migration until postgres accepts connections (compose 'depends_on' only waits for the container, not readiness).
until node dist/db/migrate.js; do
  echo "Postgres not ready yet, retrying migration in 2s..."
  sleep 2
done

exec node dist/index.js
