# Production Deployment Guide

## Prerequisites
1. Separate **staging** and **production** Supabase projects (never share credentials or real student data).
2. Supabase migrations applied in order after running read-only pre-migration checks:
   - `20261219_security_audit_rls_and_constraints.sql` (applied)
   - `20261123_fix_subscription_duration_constraint.sql` (applied)
   - `20270101_security_hardening_rls.sql` (**PENDING — apply to staging first, verify, then production**)
3. Live **Razorpay** keys + webhook pointing to `https://<prod-domain>/api/webhooks/razorpay` (test keys in staging only).
4. **Mux** tokens + webhook pointing to `https://<prod-domain>/api/webhooks/mux` (configure Mux signing keys to lock VOD/live playback).
5. **Next.js** upgraded past `16.3.4` advisories (`next@16.5.3`+) and verified in staging.
6. Shared rate limiter (Redis/Upstash or edge WAF) enabled if deploying multiple instances.
7. TLS termination configured at reverse proxy / cloud load balancer (redirect HTTP → HTTPS).

## Promotion Flow
1. Pull request to `main` passes `ci.yml`, `security.yml`, and `docker-build.yml`.
2. Deploy immutable commit SHA to **staging** via `staging-deploy.yml` (GitHub Environment `staging`).
3. Run staging healthcheck, Razorpay test-mode checkout/webhook/refund test, OWASP ZAP baseline scan, and Playwright multi-role isolation suite.
4. Tag release (`vX.Y.Z`) and trigger `production-deploy.yml` (requires explicit approval in GitHub Environment `production`).
5. Confirm `GET https://<prod-domain>/api/health` returns `200 { "status": "ok" }` and monitor error/webhook logs for 30 minutes.
