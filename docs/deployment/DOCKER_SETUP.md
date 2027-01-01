# Docker Setup Guide (EduTech)

EduTech runs as a **standalone Next.js 16 production container**. Managed Supabase, Razorpay, and Mux remain external services and are **not** containerized.

## Files
- `Dockerfile` — 3-stage build (`deps`, `builder`, `runner`) on `node:22-alpine`, non-root user `nextjs` (`UID 1001`), built-in `HEALTHCHECK` against `GET /api/health`, graceful SIGTERM via `node server.js`.
- `.dockerignore` — excludes `.env*`, `.git`, `node_modules`, `.next`, `docs`, `tests`, `supabase`, and agent config directories.
- `compose.yaml` — local container build/test bound to `127.0.0.1:3000`.
- `compose.production.yaml` — hardened runtime (`read_only: true`, `/tmp` tmpfs, `no-new-privileges`, `cap_drop: [ALL]`, resource limits, `json-file` log rotation).

## Local Build & Test
```powershell
docker compose up --build
curl http://127.0.0.1:3000/api/health
```

## Production Run
```bash
export EDUTECH_IMAGE=ghcr.io/<org>/edutech:<commit-sha>
docker compose -f compose.production.yaml up -d
```

## Base Image Update Policy
- Pin to `node:22-alpine` (and digest in production).
- Review and rebuild monthly or immediately upon HIGH/CRITICAL Trivy alerts.
- Never bake `.env` files, `SUPABASE_SERVICE_ROLE_KEY`, Razorpay secrets, Mux secrets, or SMTP passwords into Docker build args or layers.
