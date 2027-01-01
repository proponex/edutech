# EduTech Full-Stack Red-Team Security Audit Report

- **Target:** `D:\Documents\edutech\edutech` (Next.js `16.3.4`, React `19.2.8`, Supabase, Razorpay, Mux)
- **Assessment Mode:** Authorized read-only defensive source-code & configuration audit (plus verification of previously applied hardening changes & tests).
- **Assessment Date:** 2027-01-01
- **Data Safety:** Zero production records modified, zero migrations executed, zero secrets or real user data included in this report.

---

## Section 1: Executive Summary

- **Overall Security Posture:** **Improved, but NOT yet production-ready.** Critical backend protections (Razorpay verification, webhook deduplication, canonical onboarding/suspension guards, magic-byte upload checks, CSP/HSTS headers, atomic OTP consumption) are implemented and covered by passing unit/regression tests (`12/12`), `tsc --noEmit` (`0` errors), and `next build` (`79/79` pages).
- **Most Important Remaining Risks:**
  1. **Critical (`SEC-001`):** `live_sessions` RLS exposes `mux_stream_key` to subscribed students (including expired ones) via direct Supabase PostgREST queries.
  2. **Critical (`SEC-002`):** Pending migration `20270101_security_hardening_rls.sql` has NOT been executed yet — and its `live_chat_messages` DROP name misses the real existing policy name `"Subscribers can read chat messages"`.
  3. **Critical (`SEC-003`):** `next@16.3.4` has critical/high advisories in `npm audit --omit=dev` (Image Optimization RCE/SSRF, cache poisoning); wildcard `remotePatterns` was removed, but upgrading `next` to `16.5.3`+ is still pending.
  4. **High (`SEC-004`):** `quiz_questions` and `quiz_options` remain publicly selectable (`USING (true)`), exposing paid quiz content and answers until quiz delivery moves server-side.
  5. **High (`SEC-005`):** Dynamic scanners (OWASP ZAP), SAST (Semgrep, SonarQube), and multi-role Playwright E2E tests have **not** been executed yet.
- **Production Readiness Decision:** **NOT READY FOR PRODUCTION** (see Section 13).

---

## Section 2: Skills and Tools Used

| Skill/Tool | GitHub / Repository | Installed | Configured | Used | Result |
|---|---|---|---|---|---|
| **Cloudflare `security-audit`** | https://github.com/cloudflare/security-audit-skill | Yes (`~/.gemini/config/skills/security-audit`) | Yes | **Yes** (single-session source-code review + `advise.cjs`) | Confirmed findings in Sections 3–9. Note: 354-agent multi-agent workflow was **not** executed. |
| **OWASP ASVS v4.0.3** | https://github.com/OWASP/ASVS | Standard / checklist | Yes | **Yes** (manual mapping) | See [ASVS_COMPLIANCE_CHECKLIST.md](./ASVS_COMPLIANCE_CHECKLIST.md). |
| **OWASP ZAP** | https://github.com/zaproxy/zaproxy | No (`zap` missing; Docker daemon stopped) | No | **No** | **NOT EXECUTED** — see [OWASP_ZAP_REPORT.md](./OWASP_ZAP_REPORT.md). |
| **Semgrep** | https://github.com/semgrep/semgrep | No (`semgrep` missing; Docker daemon stopped) | No | **No** | **NOT EXECUTED** — see [SEMGREP_REPORT.md](./SEMGREP_REPORT.md). |
| **SonarQube** | https://github.com/SonarSource/sonarqube | Plugin installed (`sonarqube`), CLI missing | No (`sonar` not on PATH / not logged in) | **No** | **NOT EXECUTED** — see [SONARQUBE_REPORT.md](./SONARQUBE_REPORT.md). |
| **Playwright** | https://github.com/microsoft/playwright | No (Python & Node checks missing) | No | **No** | **NOT EXECUTED** — see [PLAYWRIGHT_SECURITY_TEST_REPORT.md](./PLAYWRIGHT_SECURITY_TEST_REPORT.md). |
| **Node.js test runner (`npx tsx --test`)** | Built-in Node.js | Yes | Yes | **Yes** (prior verification run) | **12/12 passed** (`security_and_subscription.test.ts`, `validation_and_hardening.test.ts`). |
| **`npm audit --omit=dev`** | npm CLI | Yes | Yes | **Yes** | **6 vulnerabilities**: `1` critical (`next`), `4` high (`axios`, `follow-redirects`, `sharp`, `source-map-js`), `1` moderate (`semver`). |
| **`npx tsc --noEmit` & `npm run build`** | TypeScript / Next.js | Yes | Yes | **Yes** (prior verification run) | `tsc`: `0` errors. `next build`: `79/79` pages passed. |

---

## Section 3: Security Findings

| ID | Vulnerability | Severity | Affected Location | Status |
|---|---|---|---|---|
| **SEC-001** | `live_sessions` RLS exposes `mux_stream_key` to subscribed (and expired) students | **Critical** | `supabase/live_streaming_schema.sql:108-121` | **OPEN** (requires SQL fix & column revoke / secret table) |
| **SEC-002** | Permissive RLS policy name mismatch in pending migration (`"Subscribers can read chat messages"` left intact) + `20270101` not yet applied | **Critical** | `supabase/migrations/20270101_security_hardening_rls.sql`, `supabase/live_streaming_schema.sql:137-155` | **OPEN** (pending approval to update & execute SQL) |
| **SEC-003** | Vulnerable `next@16.3.4` dependencies (Image Optimization RCE/SSRF, cache poisoning) | **Critical** | `package.json`, `package-lock.json` | **PARTIAL** (wildcard `remotePatterns` removed & SVG disabled; upgrade to `16.5.3`+ pending) |
| **SEC-004** | `quiz_questions` and `quiz_options` allow public `SELECT USING (true)` | **High** | `supabase/phase4_schema.sql:429-442`, `src/app/student/quiz/[quizId]/page.tsx` | **OPEN** (requires moving quiz delivery/grading server-side) |
| **SEC-005** | `notifications` table lacks `ENABLE ROW LEVEL SECURITY` | **Critical** | `supabase/migrations/20261121_notifications.sql` | **STAGED** in `20270101_security_hardening_rls.sql` (unexecuted) |
| **SEC-006** | Parent self-acceptance of `parent_students` pending requests via PostgREST | **Critical** | `supabase/parent_student_schema.sql:172-177` | **STAGED** in `20270101_security_hardening_rls.sql` (unexecuted) |
| **SEC-007** | `teacher_messages` missing `expires_at > NOW()` & allows student updates on shared channel-wide rows | **High** | `supabase/phase5_1_schema.sql:207-230` | **STAGED** in `20270101_security_hardening_rls.sql` (unexecuted) |
| **SEC-008** | `audit_logs` allows any authenticated user to insert; `activity_logs` allows anon insert; `withdrawal_requests` allows direct client insert | **High** | `supabase/super_admin_schema.sql:124-134`, `supabase/teacher_withdrawal_and_pricing_schema.sql:61-68` | **STAGED** in `20270101_security_hardening_rls.sql` (unexecuted) |
| **SEC-009** | `avatars` storage `UPDATE`/`INSERT` lack owner check; `profiles` allows updating `status`/`onboarding_completed`/`email` directly | **High** | `supabase/phase5_1_schema.sql:233-241`, `supabase/schema.sql:94-106` | **STAGED** in `20270101_security_hardening_rls.sql` (unexecuted) |
| **SEC-010** | `src/lib/admin-auth.ts` does not check `status !== 'suspended'` | **Medium** | `src/lib/admin-auth.ts:47-61` | **OPEN** (pending approval) |
| **SEC-011** | `live/teacher/sessions/[id]` PATCH/GET/DELETE lack UUID validation & `unit_id` channel ownership check | **Medium** | `src/app/api/live/teacher/sessions/[id]/route.ts` | **OPEN** (pending approval) |
| **SEC-012** | Raw `err.message` returned in `admin/issues` & `auth/logout`; 8 admin GET routes use uncapped `parseInt` | **Medium** | `src/app/api/admin/issues/route.ts:64,95`, `src/app/api/auth/logout/route.ts:57`, 8 `src/app/api/admin/*/route.ts` | **OPEN** (pending approval) |
| **SEC-013** | In-memory rate limiter (`src/lib/rate-limit.ts`) resets per serverless instance | **Medium** | `src/lib/rate-limit.ts` | **OPEN** (move to Redis/Upstash or edge rate limiting before multi-instance prod) |
| **SEC-014** | Mux VOD & live playback use `playback_policy: ['public']` | **Medium** | `src/app/api/mux/create-upload/route.ts`, `src/app/api/live/teacher/sessions/[id]/go-live/route.ts` | **OPEN** (requires Mux signing keys) |
| **SEC-015** | Duplicate `requireStudent()` bypassed onboarding & suspension; OTP & reset-token race conditions; unauthenticated upload trusted client MIME | **High** | `src/lib/parent-auth.ts`, `src/lib/otp-service.ts`, `src/app/api/issues/report/route.ts` | **FIXED** (verified by unit/regression tests) |

### Key Open Evidence Details
- **`SEC-001` Root Cause & Reproduction (do NOT run against prod):** In `supabase/live_streaming_schema.sql:108-121`, `"Students can view sessions for subscribed channels"` grants `SELECT` on all columns of `public.live_sessions` when `cs.status = 'active'` (without checking `cs.expires_at > NOW()`). Even though `GET /api/live/student/sessions/[id]` omits `mux_stream_key`, a subscribed user with the public anon key and their own JWT could request `GET /rest/v1/live_sessions?select=id,mux_stream_key` against Supabase directly and retrieve the broadcaster's RTMP stream key.
  - **Recommended Fix:** Move `mux_stream_key` and `mux_stream_key_id` into a `service_role`-only table (e.g., `live_session_secrets`), OR `REVOKE SELECT (mux_stream_key, mux_stream_key_id) ON public.live_sessions FROM anon, authenticated;`, and add `AND cs.expires_at > NOW()` to the policy.
- **`SEC-002` Root Cause:** `20270101_security_hardening_rls.sql` ran `DROP POLICY IF EXISTS "Participants can view chat messages"`, whereas `live_streaming_schema.sql:137` actually created `"Subscribers can read chat messages"`. Because permissive PostgreSQL policies combine with `OR`, that old policy must be dropped explicitly.

---

## Section 4: OWASP Coverage

See detailed mapping in [ASVS_COMPLIANCE_CHECKLIST.md](./ASVS_COMPLIANCE_CHECKLIST.md) (OWASP ASVS v4.0.3).
- **A01 Broken Access Control:** `SEC-001`, `SEC-002`, `SEC-004`, `SEC-005`, `SEC-006`, `SEC-007`, `SEC-008`, `SEC-009`, `SEC-011`.
- **A02 Cryptographic Failures:** No secrets in `.next/static` or git history; AES-256-GCM encryption for staged signup passwords in `email_otps`; HMAC-SHA256 timing-safe verification for Razorpay.
- **A03 Injection:** Zero raw SQL concatenation or `'use server'` actions found; `invoice-pdf.ts` escapes PDF literals; magic-byte check blocks spoofed SVG/HTML/SQL uploads on `/api/issues/report` and `/api/teacher/withdrawals/upload-qr`.
- **A05 Security Misconfiguration:** Security headers & HTTPS image allowlist configured in `next.config.ts`; `SEC-003` (`next@16.3.4` upgrade) and `SEC-014` (Mux signed playback) remain open.
- **A07 Identification & Authentication Failures:** Canonical guards enforce `getUser()`, `role`, `status !== 'suspended'`, and `onboarding_completed !== false` (except `SEC-010` in `admin-auth.ts`); atomic OTP/reset consumption fixed (`SEC-015`).

---

## Section 5: Authentication and Authorization
- **Fixed earlier:** Canonical `requireStudent`, `requireTeacher`, `requireParent` enforce `onboarding_completed` & `status !== 'suspended'`; atomic OTP/reset-token consumption; `send-otp` removes `accountExists` enumeration flag; `auth/callback` & `complete-onboarding` reject suspended users without resetting status; password reset triggers best-effort global signOut.
- **Still open:** `src/lib/admin-auth.ts` should also check `status !== 'suspended'`; legacy non-async `createPasswordResetToken()` export still exists in `src/lib/otp-service.ts:418` (unused by routes); live OAuth/session-revocation E2E testing not yet executed.
- **Server Actions:** Confirmed **0** `'use server'` directives exist in `src/`.

---

## Section 6: Student Data Isolation

No live dummy accounts were provided, so the matrix reflects **static code + SQL policy review** (live API/UI isolation testing via Playwright remains **NOT EXECUTED**).

| Scenario | API / Backend Status | Database RLS Status | Live Test |
|---|---|---|---|
| Student A → Student B watch history (`student_content_progress`) | Filtered by `auth.user.id` | Scoped `student_id = auth.uid()` | Not executed |
| Student A → Student B messages (`teacher_messages`) | Filtered by `userId` & active channels | **Needs `20270101` (`SEC-007`)** | Not executed |
| Student A → Student B payments / invoices | `requireStudent()` + `order.student_id === user.id` | Locked (`20261219` applied) | Not executed |
| Student A → Student B notifications | Scoped + persisted read state | **Needs `20270101` (`SEC-005`)** | Not executed |
| Student → Teacher live stream key (`mux_stream_key`) | API omits column | **CRITICAL OPEN (`SEC-001`)** | Not executed |
| Parent → unlinked Student analytics | Verified in `ParentService` | **Needs `20270101` (`SEC-006`)** | Not executed |
| Student / Teacher → Admin routes | `requireAdmin()` on all 23 `/api/admin/*` routes | `public.is_admin()` (`search_path` hardened in `20261219`) | Not executed |

---

## Section 7: Payment and Subscription Security
- Verified in source (`src/lib/payment-service.ts`, `src/lib/monetization-service.ts`, `src/lib/duration-utils.ts`):
  - HMAC-SHA256 timing-safe verification for Checkout & webhooks.
  - Server-side `rzp.payments.fetch()` validates `status === 'captured'`, `order_id`, exact integer `amount_paise`, and `currency`.
  - Webhook deduplication via `payment_webhook_events` unique `event_id`.
  - Cumulative refund cap + full-refund entitlement/subscription revocation.
  - `is_active: false` treated as unavailable (never free).
  - Unit tests (`tests/security_and_subscription.test.ts`): **7/7 passed**.
- **Not executed:** Razorpay test-mode live checkout, webhook delivery, and concurrent renewal race testing.

---

## Section 8: Database and RLS
- **Already applied in Supabase (confirmed in earlier session):** `20261219_security_audit_rls_and_constraints.sql` and `20261123_fix_subscription_duration_constraint.sql`.
- **Pending (NOT executed):** `20270101_security_hardening_rls.sql` — **must be updated before execution** to fix `SEC-001` (`live_sessions.mux_stream_key`) and `SEC-002` (drop `"Subscribers can read chat messages"`).
- **Deferred architectural change:** `quiz_questions` & `quiz_options` (`SEC-004`) require moving quiz fetching/grading to an authenticated server API before revoking public `SELECT`.

---

## Section 9: API and Frontend Security
- **Verified controls:** CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`, HTTPS image allowlist (`dangerouslyAllowSVG: false`), `0` client JS secret matches in `.next/static`, `0` tracked `.env`/key files, only 3 public `NEXT_PUBLIC_*` vars (`URL`, `ANON_KEY`, `RAZORPAY_KEY_ID`).
- **Remaining gaps:** `SEC-011` (`live/teacher/sessions/[id]` UUID + `unit_id` ownership), `SEC-012` (`admin/issues` & `auth/logout` error sanitization + 8 admin GET `parseInt` routes), `SEC-013` (shared rate limiter), and live browser verification that CSP allows Razorpay Checkout and Mux Player cleanly.

---

## Section 10: Performance and Functionality
- **Verified:** `npx tsc --noEmit` (`0` errors), `npm run build` (`79/79` pages), `student-notifications-popover.tsx` redesigned with compact Lucide UI and persisted read state.
- **Not executed:** Live Playwright button-by-button functional testing, Core Web Vitals (LCP/INP/CLS), slow-query `EXPLAIN ANALYZE`, and Android 4 GB RAM profiling.

---

## Section 11: Fixes Implemented (Prior Hardening Pass — Zero Edits in This Read-Only Pass)
- Core helpers added: `src/lib/validation.ts`, `src/lib/rate-limit.ts`, `src/lib/duration-utils.ts`.
- Auth/API hardening across 20+ routes (`student-auth.ts`, `teacher-auth.ts`, `parent-auth.ts`, `admin-auth.ts`, `otp-service.ts`, `send-otp`, `verify-otp`, `reset-password`, `complete-onboarding`, `auth/callback`, `issues/report`, `admin/users`, `admin/pricing`, `admin/courses`, `payments/create-order`, `teacher/withdrawals`, `live/chat`, `live/student/sessions`, `mux/create-upload`, `student/notifications`, `teacher/notifications`, `parent/notifications`, `student/my-id`, `student/register-id`).
- Config & CI: `next.config.ts`, `.github/workflows/ci.yml`.
- Tests: `tests/security_and_subscription.test.ts`, `tests/validation_and_hardening.test.ts` (**12/12 passed**).
- Pending migration: `supabase/migrations/20270101_security_hardening_rls.sql`.

---

## Section 12: Unresolved Vulnerabilities & Required Approvals
1. **`SEC-001` (Critical):** Protect `live_sessions.mux_stream_key` & add `expires_at > NOW()`.
2. **`SEC-002` (Critical):** Update `20270101_security_hardening_rls.sql` to drop `"Subscribers can read chat messages"` before executing in Supabase.
3. **`SEC-003` (Critical):** Upgrade `next@16.3.4` → `16.5.3`+ and remediate `npm audit` highs/moderates.
4. **`SEC-004` (High):** Move quiz delivery & grading server-side, then lock `quiz_questions` / `quiz_options` RLS.
5. **`SEC-010`–`SEC-012` (Medium):** Add `status !== 'suspended'` to `admin-auth.ts`, validate UUID/`unit_id` in `live/teacher/sessions/[id]`, sanitize `admin/issues` & `auth/logout` errors, and replace raw `parseInt` with `clampInt` in 8 admin routes.
6. **`SEC-013`–`SEC-014` (Medium):** Shared Redis/edge rate limiter; Mux signed playback keys.
7. **Tooling & E2E gaps:** Start Docker Desktop to run Semgrep & OWASP ZAP baseline; install/login `sonar` CLI for SonarQube; install `@playwright/test` and run multi-role isolation tests with dummy accounts.

---

## Section 13: Final Production Readiness

**NOT READY FOR PRODUCTION**

Reason: Two critical live-stream/RLS findings (`SEC-001`, `SEC-002`), unapplied RLS hardening (`SEC-005`–`SEC-009`), critical `next@16.3.4` dependency advisories (`SEC-003`), public quiz answer exposure (`SEC-004`), and unexecuted dynamic/E2E tests (ZAP, Semgrep, SonarQube, Playwright) remain open.
