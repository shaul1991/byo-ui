# BYO-UI Architecture

**Page-Scoped, Client-Hosted BYO-UI (Bring Your Own UI)** separates **governed server capabilities** from **unconstrained client-side interfaces**.

> **The server leases permissions and boundaries; the human and AI draw the interface.**

---

## 1. Core Flow

```mermaid
sequenceDiagram
  participant User as User / AI Browser Agent
  participant Page as Authorized Canvas (/demo)
  participant Sandbox as Isolated UI (Sandbox iframe / Extension)
  participant API as Page-Scoped API (/demo/api/*)

  User->>Page: GET /demo (Authenticated)
  Page-->>User: HTML + Short-lived X-Page-Lease + Path=/demo Cookie
  Page->>Sandbox: Mount Custom UI (CSP connect-src 'none')
  Sandbox->>Page: postMessage({ action: "orders.list" })
  Page->>API: GET /demo/api/orders (X-Page-Lease + Cookie + Sec-Fetch-Site)
  API-->>Page: 200 OK JSON (Rate-limited & Audited)
  Page-->>Sandbox: postMessage({ ok: true, data })
```

---

## 2. Three-Layer Page Boundary

| Layer | Mechanism | What It Blocks |
|---|---|---|
| **1. Ephemeral Page Lease** | HMAC-SHA256 signed `X-Page-Lease` token (`sub`, `path`, `scopes`, `exp`) minted only on `/demo` | Calls from other routes or expired sessions |
| **2. Path-Scoped Cookie** | `Path=/demo; HttpOnly; Secure; SameSite=Strict` | Cross-site requests and sibling routes such as `/blocked` |
| **3. Fetch Metadata & Referer** | `Sec-Fetch-Site: same-origin` + `Referrer-Policy: same-origin` + `Referer` prefix check | Cross-origin scripts and misrouted extensions |

---

## 3. Two Execution Modes for Client UIs

1. **Account-Scoped Sandboxed Canvas (Zero Install, Mobile + Desktop)**
   - Users (or AI agents) edit and save custom HTML/CSS/JS per account.
   - Rendered inside `<iframe sandbox="allow-scripts allow-modals">` (no `allow-same-origin` → `null` origin).
   - Egress blocked via CSP (`default-src 'none'; connect-src 'none'; img-src data:; form-action 'none'`).
   - All backend calls go through `window.byoApi(action, params)` → parent `postMessage` bridge, with explicit user confirmation on mutating (`POST`) actions.
2. **Manifest V3 Chrome Extension (Local / ZIP Sharing)**
   - Scoped strictly to authorized URLs (`https://byo-ui.io/demo*`, `http://localhost:3100/demo*`).
   - Mounts inside a **Shadow DOM** on `#byo-ui-root` to isolate CSS from the host page.

---

## 4. How BYO-UI Compares to Existing Patterns

| Pattern | Who Controls UI | Hosting Burden | Creative Freedom | Security Boundary |
|---|---|---|---|---|
| **Traditional SaaS** | Vendor (fixed) | Vendor | Low | Vendor-controlled |
| **Headless API** | Customer dev team | Customer runs servers | High | API keys / OAuth |
| **Declarative JSON UI** | Pre-defined blocks | Vendor | Constrained by blocks | No arbitrary JS |
| **Page-Scoped BYO-UI** | **User + AI (unconstrained)** | **Zero separate hosting** | **100% (HTML/CSS/JS)** | **Page Lease + Sandbox + CSP** |
