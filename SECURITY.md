# Security Model & Policy

## Threat Model

BYO-UI intentionally allows users and AI assistants to author unconstrained client-side UIs. Security is enforced at the **boundary**, not by restricting UI layouts.

### What Is Mitigated

1. **Cross-Origin & Cross-Route API Calls**
   - Enforced by `Sec-Fetch-Site: same-origin`, `Referer` prefix checks, `Path=/demo; HttpOnly; Secure; SameSite=Strict` cookies, and short-lived HMAC-SHA256 `X-Page-Lease` tokens.
2. **Session Cookie / Parent DOM Theft (XSS)**
   - User-authored HTML/JS in Tab 4 runs inside `<iframe sandbox="allow-scripts allow-modals">` without `allow-same-origin`, isolating it in an opaque `null` origin.
3. **External Data Exfiltration**
   - The sandbox document enforces a strict Content Security Policy:
     `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'`
   - Direct `fetch()`, `XMLHttpRequest`, image beacon leaks, and external form submissions from inside the sandbox are blocked by the browser.
4. **Unintended Mutating API Calls**
   - Write operations (`orders.note`) require explicit user confirmation in the parent shell before the bridge forwards the request.

### Production Hardening Recommendations

When deploying BYO-UI for a real organization:
- Replace the demo secret with a strong environment secret (`BYO_UI_SECRET`) rotated regularly.
- Serve user-authored sandboxes from a **separate cookie-free origin** (e.g., `sandbox.example-usercontent.com`) so `postMessage` can enforce exact origin matching instead of `"*"`.
- Store per-account UI bundles in authenticated server storage (KV/DB) with version history and rollback.
- Enforce per-user RBAC scopes, rate limits, quotas, and immutable audit logs at the API gateway.
- Never place password or payment prompts inside user-authored sandboxes.

### Honest Limit

No browser mechanism can physically prevent an already-authenticated user from copying their own short-lived token out of DevTools and replaying it manually. Server-side authorization, rate limiting, and audit logs remain the ultimate enforcement layer.

## Reporting a Vulnerability

Please open a private security advisory on GitHub (`shaul1991/byo-ui`) rather than filing a public issue.
