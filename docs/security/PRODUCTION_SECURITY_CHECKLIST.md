# Production Security Checklist (EduTech)

- [x] Canonical auth guards (`requireStudent`, `requireTeacher`, `requireParent`, `requireAdmin`) check `getUser()`, `role`, `status !== 'suspended'`, and `onboarding_completed !== false` (admin exempt from onboarding).
- [x] Zero `'use server'` Server Actions.
- [x] All 23 `/api/admin/*` routes enforce `requireAdmin()`.
- [x] Input validation (`src/lib/validation.ts`) with magic-byte upload checks, UUID checks, integer paise bounds, and `clampInt` pagination.
- [x] Atomic single-use OTP & password-reset token consumption.
- [x] Razorpay HMAC verification + server-side `payments.fetch()` + webhook idempotency + refund revocation.
- [x] Security headers (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) + HTTPS image allowlist (`dangerouslyAllowSVG: false`).
- [x] Non-root standalone `Dockerfile` with `read_only` production compose and `/api/health`.
- [ ] **Execute `supabase/migrations/20270101_security_hardening_rls.sql`** in staging then production (closes `SEC-001`, `SEC-002`, `SEC-005`–`SEC-009`).
- [ ] **Upgrade `next@16.3.4` → `16.5.3`+** and remediate `npm audit` findings (`SEC-003`).
- [ ] Move `quiz_questions` / `quiz_options` fetching & grading server-side before locking public `SELECT` (`SEC-004`).
- [ ] Configure shared Redis/Upstash or edge rate limiting for multi-instance deployment (`SEC-013`).
- [ ] Configure Mux signing keys for signed playback URLs (`SEC-014`).
- [ ] Run Semgrep, Gitleaks, Trivy, OWASP ZAP baseline, SonarQube, and Playwright multi-role tests in CI/staging.
- [ ] Confirm CSP allows Razorpay Checkout & Mux Player in a live browser.
