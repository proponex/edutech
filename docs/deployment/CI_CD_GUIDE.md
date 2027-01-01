# CI/CD Guide

## Workflows (`.github/workflows/`)
| Workflow | Trigger | Purpose |
|---|---|---|
| `ci.yml` | PR / push to `main` | Lint, `tsc --noEmit`, unit/security tests, migration marker checks, `next build`, CycloneDX SBOM, `npm audit --omit=dev --audit-level=high` |
| `security.yml` | PR / push to `main` | Semgrep SAST, Gitleaks full-history secret scan, OWASP ZAP baseline against local prod build |
| `docker-build.yml` | PR / push to `main` & `v*` tags | Buildx multi-stage image build, Trivy CRITICAL/HIGH scan, container `/api/health` smoke check |
| `staging-deploy.yml` | Manual dispatch (`image_tag`) | Deploy immutable image to `staging` GitHub Environment + health check |
| `production-deploy.yml` | Manual dispatch (`main` / `v*` tag only) | Protected deploy to `production` GitHub Environment requiring reviewer approval + health check |
| `scheduled-security.yml` | Weekly Monday 03:00 UTC | Recurring `npm audit` + Gitleaks scan |

## Branch Protection & Hardening Checklist
- Require `ci.yml`, `security.yml`, and `docker-build.yml` status checks before merging to `main`.
- Configure `staging` and `production` GitHub Environments (enable required reviewers on `production`).
- Replace major action tags (`@v4`, `@v6`, etc.) with reviewed immutable commit SHAs via Dependabot/Renovate.
