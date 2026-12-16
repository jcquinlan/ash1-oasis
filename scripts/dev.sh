#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "Installing web dependencies..."
cd "$REPO_ROOT/web" && bun install

echo "Installing api dependencies..."
cd "$REPO_ROOT/api" && bun install

echo "Starting services..."
docker compose -f "$REPO_ROOT/docker-compose.yml" up --build
