# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This repository is the source for **jamescq.com**, James's personal website, self-hosted on a single server. It doubles as a learning journey to develop infrastructure and DevOps skills.

**Mentoring Approach**: When working together, provide guidance as an experienced DevOps professional. Focus on:
- Infrastructure as Code best practices
- Container orchestration patterns
- Monitoring and observability strategies
- Security hardening techniques
- CI/CD pipeline design
- Service mesh and networking concepts
- Backup and disaster recovery planning

## Project Structure

```
jamescq.com/
├── web/           # Astro site (public pages) + React app (signed-in pages)
├── api/           # Hono API server
├── scripts/db/init/     # PostgreSQL initialization scripts
├── docker-compose.yml   # Development compose (with HMR)
└── docker-compose.prod.yml  # Production compose
```

Services:
- `db` - PostgreSQL 16 database container
- `web` - Astro site on a Node server (dev: 3000, prod: 8081)
- `api` - Hono API server (dev: 3001, prod: 8082)

## Development Commands

### Docker (recommended)
```bash
# Start all services with HMR
docker compose up

# Production build
docker compose -f docker-compose.prod.yml up -d
```

### Frontend (web/)
```bash
bun install      # Install dependencies
bun run dev      # Development server
bun run build    # Type-check (astro check) and build for production
bun run start    # Run the built server with Node
```

### API (api/)
```bash
bun install      # Install dependencies
bun run dev      # Development with hot reload
bun run deploy   # Production server
```

## Technology Stack

- **Runtime**: Bun for the API and MCP server; the web server runs on Node (Bun only installs its packages)
- **Frontend**: Astro 7 (Node adapter, server output) + TypeScript; React 18 for the signed-in app
- **Backend**: Hono framework
- **Database**: PostgreSQL 16
- **Containerization**: Docker with docker-compose
- **CI/CD**: Drone CI
- **System Monitoring**: Direct system calls to /proc filesystem and Docker CLI

## Architecture Overview

Caddy runs on the host (it is not in this repo). It sends `jamescq.com/api/*` to the API container and everything else to the web container.

`web/` is an Astro site with two kinds of pages:

- **Public pages** (`/`, `/blog`, `/blog/<slug>`, `/rss.xml`, `/sitemap.xml`) are HTML rendered by Astro and ship no React. The home page is prerendered at build time. Blog pages are rendered per request from the API (`web/src/lib/api.ts`, using `API_URL`), because posts live in Postgres. If the API fails, these pages return a 500, never an empty blog. SEO tags for every page are in `web/src/layouts/BaseLayout.astro`; site-wide text and links are in `web/src/lib/site.ts`.
- **The signed-in app** (`/login`, `/dashboard`, `/journal/*`, `/projects/*`) is a React single-page app in `web/src/app/`. Astro serves a shell page and the app runs in the browser only (`client:only`). It calls the API directly, and the API's `requireAuth` is the security boundary.

The public pages change without a full reload (Astro's `ClientRouter`, in `BaseLayout.astro`), so the radio on the home page's fridge keeps playing from page to page, muffled as if through a wall, with a switch in the header. This means a `<script>` on a public page runs once per visit, not once per page: set up each page inside an `astro:page-load` listener, as `web/src/components/Header.astro` does. The fridge itself is built once and kept while the visitor is on other pages (end of `web/src/pages/index.astro`). The signed-in app has no `ClientRouter`, so going to or from it is an ordinary page load.

`/healthz` on the web server checks that the API is reachable. Docker's healthcheck and the deploy pipeline both use it.

The dashboard polls `/api/containers` and `/api/system` every 5 seconds. The API gathers these with Bun.spawn (`docker ps`) and the `/proc` filesystem.

## Database Migrations

Migration files live in `scripts/db/init/` and are run by the `migrations` container on every `docker compose up`. All SQL in migration files **must be idempotent** so they can safely re-run against an existing database. Use patterns like:
- `CREATE SCHEMA IF NOT EXISTS`
- `CREATE TABLE IF NOT EXISTS`
- `CREATE INDEX IF NOT EXISTS`
- `CREATE OR REPLACE FUNCTION`
- `DROP TRIGGER IF EXISTS` before `CREATE TRIGGER` (Postgres has no `IF NOT EXISTS` for triggers)

## Fail Loudly

New services and CI/CD pipelines **must fail noisily** — silent failures are the worst kind of failures. Apply these principles:

### Services
- Containers should use **health checks** that cause restarts on failure, not just keep running in a degraded state
- Use `restart: unless-stopped` or `restart: on-failure` with clear exit codes — never swallow errors to stay "up"
- Startup dependencies should be explicit (`depends_on` with `condition: service_healthy`) so a broken dependency blocks startup rather than producing runtime errors
- Log to stdout/stderr so failures surface in `docker compose logs` — never log to a file inside the container where it won't be seen

### CI/CD Pipelines
- Pipeline steps must use `set -euo pipefail` (or equivalent) so any command failure stops the build immediately
- Never use `|| true`, `set +e`, or ignore exit codes unless there is a documented reason
- Builds and deploys should fail the pipeline on warnings, not just errors, where practical
- Notifications (webhook, email, etc.) should fire on failure — a red pipeline nobody sees is the same as no pipeline

### General
- Prefer crashing over silently returning defaults or empty results
- Health check endpoints should verify actual dependencies (database connectivity, upstream reachability), not just return 200
- When adding error handling, handle the error *or* propagate it — never catch and ignore

## DevOps Learning Goals

This monorepo supports hands-on learning of:
- **Container orchestration** with Docker and future Kubernetes migration
- **Service discovery** and inter-service communication patterns
- **Infrastructure monitoring** with metrics, logs, and alerting
- **GitOps workflows** for declarative deployments
- **Security practices** including secrets management and network policies
- **High availability** design patterns and load balancing
- **Backup strategies** and disaster recovery procedures

As new services are added, each should follow established patterns for configuration management, health checks, logging, and deployment automation.

## Agent Harness

This project includes an agent harness for autonomous PRD-driven work.

- **Activate**: `/harness "description of work to do"`
- **Normal mode**: When `/harness` is not invoked, Claude works normally with no harness constraints
- **Requires**: `jq` must be installed on the system

The harness decomposes work into small PRDs with testable acceptance criteria and keeps Claude working until all PRDs are complete. See `.claude/skills/harness/SKILL.md` for details.