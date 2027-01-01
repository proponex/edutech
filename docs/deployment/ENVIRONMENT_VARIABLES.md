# Environment Variables Reference (Names Only — Zero Values)

## Public (Build-Time & Browser — Safe for `NEXT_PUBLIC_`)
| Name | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anonymous key (enforced by RLS) |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay public key ID (`rzp_test_*` in staging, `rzp_live_*` in prod) |
| `NEXT_PUBLIC_SITE_URL` | Optional canonical app origin (used to restrict Mux upload `cors_origin`) |

## Server-Only Secrets (NEVER Prefix with `NEXT_PUBLIC_`)
| Name | Purpose |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted server-side DB access (auth/payment/webhook/admin APIs only) |
| `OTP_SECRET` | HMAC/AES-256-GCM secret for OTP hashing and staged signup password encryption |
| `RAZORPAY_KEY_ID` | Server-side Razorpay API key ID |
| `RAZORPAY_KEY_SECRET` | Server-side Razorpay HMAC verification & API secret |
| `RAZORPAY_WEBHOOK_SECRET` | Raw-body webhook signature secret |
| `MUX_TOKEN_ID` | Mux API token ID |
| `MUX_TOKEN_SECRET` | Mux API token secret |
| `MUX_WEBHOOK_SECRET` | Mux webhook signing secret |
| `SMTP_HOST` | Outbound email SMTP host |
| `SMTP_PORT` | Outbound email SMTP port |
| `SMTP_SECURE` | TLS mode (`true`/`false`) |
| `SMTP_USER` | SMTP username |
| `SMTP_PASSWORD` | SMTP password |
| `SMTP_FROM_EMAIL` | Sender email address |
| `SMTP_FROM_NAME` | Sender display name |

## CI/CD & GitHub Environment Variables
- `staging` / `production` Environments: `DEPLOY_WEBHOOK_URL` (secret), `DEPLOY_TOKEN` (secret), `STAGING_HEALTH_URL` / `PROD_HEALTH_URL` (variable).
- Never store production secrets in `.env*` committed to Git or in staging environments.
