# Backup and Recovery Guide

## Supabase Database & Storage
- **Verify plan capabilities:** Confirm your Supabase plan's automated daily backup retention and whether Point-in-Time Recovery (PITR) is enabled (Pro/Team tiers).
- **Pre-migration snapshots:** Export schema/policies snapshot and verify row counts on financial tables before applying migrations.
- **Storage buckets:** Back up `avatars`, `withdrawal_qr_codes`, `banners`, and `issue_proofs` independently if not covered by DB snapshots.
- **Restore verification rule:** Do **not** assume backups work until a restore drill succeeds in a disposable staging Supabase project (verify `profiles`, `channels`, `payment_orders`, `channel_subscriptions`, and `content_entitlements` row counts and RLS).

## Recommended Recovery Objectives (Target)
- **RPO:** <= 24 hours (daily automated backup) or <= 15 minutes with PITR.
- **RTO:** <= 60 minutes for full service restoration to a clean Supabase/container target.
