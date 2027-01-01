# OWASP ASVS Compliance Checklist (EduTech)

- **Standard:** OWASP Application Security Verification Standard (**ASVS v4.0.3**)
- **Scope:** Next.js `16.3.4`, Supabase (Auth/Postgres/Storage), Razorpay, Mux
- **Status Legend:** `PASS` (verified in source + tests), `PARTIAL` (partial control or pending SQL), `FAIL` (confirmed gap), `NOT TESTED` (requires live/E2E/DAST).

| ASVS Ref | Control Area | Status | Evidence / Gap |
|---|---|---|---|
| **V2.1 / V2.2** | Password policy, rate limiting & anti-enumeration | `PARTIAL` | IP rate limits & removed `accountExists` in `send-otp`; password min length currently `6` chars (recommend `8+` with UI sync). In-memory limiter resets per instance (`SEC-013`). |
| **V2.5 / V2.8** | OTP & password reset single-use token integrity | `PASS` | Atomic DB consumption in `src/lib/otp-service.ts`; AES-256-GCM encryption for staged signup passwords; `createPasswordResetTokenAsync` awaited. |
| **V3.3 / V3.4** | Session logout & cookie attributes | `PARTIAL` | `/api/auth/logout` clears cookies with `HttpOnly`, `SameSite=Lax`, `Secure` (prod), `Clear-Site-Data`. Live revocation E2E not tested. |
| **V4.1** | Role & onboarding enforcement across APIs | `PARTIAL` | Canonical `student-auth.ts`, `teacher-auth.ts`, `parent-auth.ts` enforce `role`, `status !== 'suspended'`, `onboarding_completed !== false`. `admin-auth.ts` lacks `status !== 'suspended'` (`SEC-010`). |
| **V4.2** | Row-Level Security & cross-tenant isolation | `FAIL` | Confirmed open gaps: `live_sessions.mux_stream_key` exposed (`SEC-001`), `live_chat_messages` old policy name (`SEC-002`), `notifications`/`parent_students`/`teacher_messages`/`audit_logs` awaiting `20270101` (`SEC-005`–`SEC-009`), `quiz_questions`/`quiz_options` public (`SEC-004`). |
| **V4.3** | Administrative action audit logging | `PARTIAL` | `admin/users` PATCH logs status updates; `audit_logs` RLS lockdown staged in `20270101`. |
| **V5.1 / V5.2** | Input validation, UUIDs, bounds & sanitization | `PARTIAL` | Reusable `src/lib/validation.ts` used in hardened routes; 8 admin GET routes still use raw `parseInt` (`SEC-012`); `live/teacher/sessions/[id]` lacks `unit_id` ownership check (`SEC-011`). |
| **V5.3** | SQLi / XSS / PDF injection prevention | `PASS` | Parameterized Supabase SDK calls, 0 `'use server'` actions, ASCII escaping in `invoice-pdf.ts`, static theme script in `layout.tsx`. |
| **V6.4** | Secrets management | `PASS` | `0` secrets in `.next/static` or git history; only 3 public `NEXT_PUBLIC_*` vars. |
| **V7.4** | Error handling (no stack/DB leakage) | `PARTIAL` | Most APIs sanitized; `admin/issues/route.ts:64,95` and `auth/logout/route.ts:57` still return `err.message` (`SEC-012`). |
| **V11.1** | Payment & business-logic integrity | `PASS` | Server-side Razorpay signature + `payments.fetch()` amount/currency/status verification, webhook idempotency, refund revocation, strict UTC dynamic duration validation. Live test-mode E2E pending. |
| **V12.1 / V12.2** | File upload validation (magic bytes & size caps) | `PASS` | `detectImageType()` enforced on both `/api/issues/report` and `/api/teacher/withdrawals/upload-qr`; 5 MB cap. |
| **V14.2** | Dependency vulnerability management | `FAIL` | `npm audit --omit=dev` reports `1` critical (`next@16.3.4`), `4` high, `1` moderate (`SEC-003`). |
| **V14.4** | HTTP security headers (CSP, HSTS, XFO, nosniff) | `PARTIAL` | Configured in `next.config.ts`; live browser verification with Razorpay Checkout & Mux Player not executed yet. |
| **DAST / E2E** | Dynamic scan & multi-role runtime verification | `NOT TESTED` | ZAP, Semgrep, SonarQube, and Playwright not executed in this environment. |
