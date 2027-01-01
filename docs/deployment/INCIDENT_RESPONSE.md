# Incident Response Playbook

## 1. Secret Leakage
1. Immediately rotate the compromised credential (Supabase service role, Razorpay secret/webhook secret, Mux token, OTP secret, or SMTP password).
2. Invalidate affected sessions/tokens.
3. Audit Git history, CI logs, and access logs for unauthorized usage during the exposure window.
4. Purge leaked secret from history if committed (rotation ALWAYS comes first).

## 2. Unauthorized Admin Access
1. Set the compromised admin profile `status = 'suspended'` and revoke active Supabase sessions.
2. Rotate `SUPABASE_SERVICE_ROLE_KEY` and review `audit_logs`, `payment_orders`, `withdrawal_requests`, and `profiles.role` changes.

## 3. Student Data Exposure / Cross-Account Leak
1. Identify the offending route or RLS policy and immediately restrict access (feature flag, WAF rule, or emergency RLS patch).
2. Preserve server & Supabase logs for scope determination (which `student_id`s were exposed).
3. Fix the root cause, add a regression test, and notify affected users per applicable privacy law.

## 4. Payment Manipulation or Webhook Failure
1. Inspect `payment_webhook_events`, `payment_orders`, and `payment_transactions` against the Razorpay Dashboard.
2. Replay unacknowledged verified webhooks safely (processing is idempotent by `event_id` and `razorpay_payment_id`).
3. Never delete payment records; record corrective adjustments in audit logs.

## 5. Database Corruption or Application Outage
1. Check `GET /api/health`, container logs, and Supabase status.
2. Roll back container to previous known-good image per `ROLLBACK_GUIDE.md`.
3. For DB corruption, restore from verified backup/PITR to a separate instance first, verify integrity, then cut over.
