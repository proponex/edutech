# OWASP ZAP Report — NOT EXECUTED

- **Tool:** OWASP ZAP (`https://github.com/zaproxy/zaproxy`)
- **Status:** **NOT EXECUTED**
- **Reason:**
  1. `zap-baseline.py` / `zap.bat` is not installed on this Windows host.
  2. Docker is installed (`C:\Program Files\Docker\Docker\resources\bin\docker.exe`), **but the Docker daemon is not running** (`//./pipe/dockerDesktopLinuxEngine` not found).
- **No dynamic scan results were produced or fabricated.**

## How to Execute Safely (Local Production Build Only)
1. Start Docker Desktop.
2. Build and start the app locally (never scan production):
   - `npm run build`
   - `npm run start`
3. Run ZAP baseline against the local server:
   ```powershell
   docker run --rm -v "D:\Documents\edutech\edutech\docs\security:/zap/wrk:rw" `
     ghcr.io/zaproxy/zaproxy:stable zap-baseline.py `
     -t http://host.docker.internal:3000 -r zap-baseline.html
   ```
4. Verify CSP compatibility with Razorpay Checkout and Mux Player and triage any alerts before updating this report.
