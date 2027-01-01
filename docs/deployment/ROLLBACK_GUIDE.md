# Rollback Guide

## Application Rollback (Fast — < 2 Minutes)
1. Identify the previous known-good immutable image tag (`<prev-sha>` or `vX.Y.Z`).
2. Re-run `production-deploy.yml` with `image_tag=<prev-sha>` (or on the host):
   ```bash
   export EDUTECH_IMAGE=ghcr.io/<org>/edutech:<prev-sha>
   docker compose -f compose.production.yaml up -d
   ```
3. Verify `GET https://<prod-domain>/api/health` returns `200`.
4. Confirm login, course browse, and Razorpay webhook ingestion work cleanly.

## Database Rollback Notes
- All security/duration migrations run inside `BEGIN ... COMMIT` transactions, so partial failures abort cleanly.
- Take a pre-migration snapshot of `pg_policies` and affected table counts before executing any migration.
- Never run destructive `DROP TABLE` / `DELETE` rollbacks on `payment_orders`, `payment_transactions`, `channel_subscriptions`, or `content_entitlements`. Use targeted policy restores or Supabase Point-in-Time Recovery (PITR) if enabled on your Supabase plan.
