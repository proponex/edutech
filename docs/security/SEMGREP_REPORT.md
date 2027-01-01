# Semgrep Report — NOT EXECUTED

- **Tool:** Semgrep (`https://github.com/semgrep/semgrep`)
- **Status:** **NOT EXECUTED**
- **Reason:**
  1. `semgrep` CLI is not installed locally.
  2. Docker daemon is not currently running (`//./pipe/dockerDesktopLinuxEngine` not found), so `semgrep/semgrep` container cannot run yet.
- **No Semgrep findings were produced or fabricated.**

## How to Execute (Read-Only Container)
1. Start Docker Desktop.
2. Run Semgrep read-only against the EduTech source:
   ```powershell
   docker run --rm -v "D:\Documents\edutech\edutech:/src:ro" semgrep/semgrep `
     semgrep --config p/owasp-top-ten --config p/typescript --config p/nextjs /src
   ```
3. Alternatively, add `semgrep/semgrep-action@v1` to `.github/workflows/ci.yml`.
