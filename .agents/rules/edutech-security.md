---
description: EduTech security, auth, RLS, input validation, and dynamic subscription guardrails.
trigger: always_on
---

# EduTech Security & Engineering Guardrails

Apply these invariants to all backend, API, auth, payment, and Supabase SQL changes in this repository.

## 1. Canonical Auth & Onboarding Guards
- Never duplicate `requireStudent`, `requireTeacher`, `requireParent`, or `requireAdmin`.
- Always import and reuse the canonical helpers:
  - `src/lib/student-auth.ts` (`requireStudent`) — re-exported by `src/lib/parent-auth.ts`
  - `src/lib/teacher-auth.ts` (`requireTeacher`)
  - `src/lib/parent-auth.ts` (`requireParent`)
  - `src/lib/admin-auth.ts` (`requireAdmin`)
- Every protected route guard must enforce all four checks: valid Supabase user (`getUser()`), expected `role`, `status !== 'suspended'`, and `onboarding_completed !== false` (admins exempt from student/teacher/parent onboarding).
- Never overwrite `status = 'suspended'` to `'active'` or reset/overwrite an `admin` role in OAuth callback or onboarding routes.

## 2. Input Validation, Uploads & Safe Errors
- Reuse `src/lib/validation.ts` at every API boundary instead of ad-hoc checks:
  - `detectImageType(buffer)` for image uploads (inspect binary magic bytes; never trust browser MIME type or filename extension; reject spoofed SVG/HTML/SQL/scripts).
  - `clampInt(raw, min, max, fallback)` for `page` and `limit` query parameters (never pass raw `parseInt` to database queries).
  - `isValidUuid(value)` for all UUID route/body parameters.
  - `validatePaisePrice(value, { allowZero })` for integer currency amounts in paise.
  - `isValidSafeHttpUrl(raw)` for user-supplied external URLs (reject `javascript:` and `data:` schemes).
  - `isValidUserStatus(value)` for status allowlisting (`active`, `suspended`, `inactive`); never allow admins to suspend themselves.
- Rate-limit unauthenticated, OTP, password-reset, and public submission endpoints with `src/lib/rate-limit.ts` (note: pair with shared Redis/edge limiting before multi-instance scaling).
- Never return raw exception messages (`err.message`), stack traces, SQL errors, or secrets in HTTP `500` responses; log diagnostics server-side only.
- Never allow wildcard image proxy patterns (`**`) or `dangerouslyAllowSVG: true` in `next.config.ts`. Keep security headers (`Content-Security-Policy`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) intact.

## 3. Atomic One-Time Tokens, Payments & Idempotency
- Consume OTPs, password reset tokens, webhooks, and single-use tokens atomically in the database (`UPDATE ... SET used_at/verified_at = NOW() WHERE id = $1 AND used_at/verified_at IS NULL RETURNING id`). Reject immediately when zero rows are returned.
- Always `await` token persistence (`createPasswordResetTokenAsync`) in serverless routes; never rely on fire-and-forget DB writes.
- Never grant paid access from frontend callbacks alone. Always verify Razorpay HMAC signature, `status === 'captured'`, `order_id`, exact integer `amount_paise`, and `currency` on the server via Razorpay API / verified webhook.
- Never expose `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `MUX_TOKEN_SECRET`, `MUX_WEBHOOK_SECRET`, `OTP_SECRET`, or SMTP credentials via `NEXT_PUBLIC_*`, logs, or client bundles. Fail closed when server secrets are missing.

## 4. Supabase RLS & Database Migration Safety
- Every new Supabase table MUST include `ENABLE ROW LEVEL SECURITY` in the same migration that creates it.
- Pair RLS with explicit table-level `REVOKE`/`GRANT` privileges for `anon` and `authenticated` on financial, auth, audit, and withdrawal tables.
- Remember permissive PostgreSQL RLS policies combine with `OR`. Never leave broad `USING (true)` or `WITH CHECK (true)` write policies for `anon` or `authenticated`.
- Every subscription-gated RLS policy (e.g., `live_chat_messages`, `teacher_messages`) MUST check `cs.status = 'active' AND cs.expires_at > NOW()`.
- Restrict student updates on shared tables (e.g., `teacher_messages`) to direct rows (`student_id = auth.uid()`).
- Constrain workflow state transitions explicitly in `WITH CHECK` (e.g., parents may only set `parent_students.status = 'cancelled'`, never `'accepted'`).
- Protect privileged `profiles` columns (`role`, `status`, `onboarding_completed`, `email`, `student_id_code`) from direct client self-modification.
- Set `SET search_path = public, pg_temp` on every `SECURITY DEFINER` function.
- Never auto-execute migrations against production or destructively clean/expire historical subscription or payment records without explicit approval. Always include read-only pre-migration and post-migration verification queries.

## 5. Dynamic Subscription Duration & Single Pricing Authority
- Use `src/lib/duration-utils.ts` as the single duration validation and UTC calendar-expiry contract. Never hardcode `28 days` as the universal duration or silently default missing/invalid durations to `1_month` (legacy `'28_days'` remains a supported alias).
- Keep SQL `public.calculate_subscription_interval()` in sync with `duration-utils.ts` (including explicit singular `'1_month'` and `'1_year'`).
- Treat disabled pricing (`is_active = false`) as **unavailable for purchase**, never free. Allow zero-price access only when explicitly configured (`is_active = true` and `amount_paise = 0`).
- Price updates must never mutate existing purchases, active subscriptions, or historical earnings.
