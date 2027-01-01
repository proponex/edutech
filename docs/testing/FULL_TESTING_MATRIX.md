# Full Testing Matrix (EduTech)

Updated with actual executed verification results from `2027-01-01`.

| Test Layer | File / Command | Actual Status | Evidence |
|---|---|---|---|
| **Unit: Duration, Razorpay Crypto, Pricing, Security Regressions** | `tests/security_and_subscription.test.ts` | **PASS** | `7/7` passed (`npx tsx --test`) |
| **Unit: Validation, Magic Bytes, Rate Limit, Hardening Regressions** | `tests/validation_and_hardening.test.ts` | **PASS** | `5/5` passed (`npx tsx --test`) |
| **Static/API Matrix: 23 Admin Routes, Pagination, Stream Keys, Health** | `tests/api_auth_matrix.test.ts` | **PASS** | `4/4` passed (`16/16` total across suite) |
| **TypeScript Check** | `npx tsc --noEmit` | **PASS** | Exit code `0` (`0` errors; `tests/e2e` excluded until Playwright installed) |
| **Production Build (Standalone)** | `npm run build` | **PASS** | Exit code `0`, `79/79` pages, `.next/standalone/server.js` confirmed |
| **Live Browser Smoke Test (Desktop `1280x800` & Mobile `390x844`)** | `browser` subagent on `http://127.0.0.1:3000` | **PASS (with findings)** | `/api/health` → `200`; `/api/admin/users` → `401`; **0 CSP violations**; **0 horizontal overflow** on desktop & mobile; all 5 `<img>` loaded. **Found:** missing `/privacy` and `/terms` routes (`404` on prefetch from `/` & `/signup`). |
| **Playwright Multi-Role E2E** | `tests/e2e/role-isolation.spec.ts` | **BLOCKED / NOT TESTED** | `@playwright/test` not installed & staging dummy accounts not provided |
| **Razorpay Test-Mode E2E (Checkout/Webhook/Refund)** | Live staging | **NOT TESTED** | Requires staging Razorpay test keys + webhook tunnel |
| **Supabase RLS Multi-Identity Integration Tests** | Live disposable staging DB | **NOT TESTED** | Requires staging Supabase + executing `20270101` |
| **Semgrep SAST** | `.github/workflows/security.yml` / Docker | **BLOCKED / NOT TESTED** | Docker daemon not running locally |
| **OWASP ZAP Baseline DAST** | `.github/workflows/security.yml` / Docker | **BLOCKED / NOT TESTED** | Docker daemon not running locally |
| **Gitleaks Secret Scan** | `.github/workflows/security.yml` | **NOT TESTED** | Configured for GitHub Actions |
| **Trivy Container Scan** | `.github/workflows/docker-build.yml` | **NOT TESTED** | Configured for GitHub Actions |
| **SonarQube Quality Gate** | `sonar-onboard` | **BLOCKED / NOT TESTED** | Plugin installed; `sonar` CLI not installed / not authenticated |
| **Performance (LCP/INP/CLS on 4 GB Android)** | Lighthouse / staging | **NOT TESTED** | Requires live staging target |
