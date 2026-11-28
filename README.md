# BYO-UI (Bring Your Own UI)

**English** · [한국어](README.ko.md) · [日本語](README.ja.md)

**Page-Scoped, Client-Hosted BYO-UI** — an open-source reference server, sandbox bridge, and Manifest V3 Chrome Extension starter.

> **The server leases permissions and boundaries; the human and AI draw the interface.**

**Live Demo:** [https://byo-ui.io/demo](https://byo-ui.io/demo) · **Personal Canvas:** `https://byo-ui.io/{user-name}` · **Blocked Test:** [https://byo-ui.io/blocked](https://byo-ui.io/blocked)

---

## Why BYO-UI?

Traditional software forces a trade-off between **fixed SaaS dashboards** (easy to start, impossible to customize) and **Headless APIs** (flexible, but every team must host its own frontend and auth). Template builders try to bridge the gap with pre-defined JSON blocks, but fixed blocks cap human creativity in the AI era.

**BYO-UI** flips the model:

- **Provider:** *"Here are our ready-to-use APIs and an authorized canvas page (`/demo`)—customize the UI however you want and use it your way."*
- **User (+ AI):** *"Give me the API lease and boundary—I'll compose the exact UI I need on my own client resources."*

| Model | UI Freedom | Separate Frontend Hosting | Security Boundary |
|---|---|---|---|
| Traditional SaaS | Fixed vendor UI | None | Vendor-managed |
| Headless API | High | Customer must host & auth | API keys / OAuth |
| Declarative Block Builders | Capped by pre-built blocks | None | No arbitrary JS |
| **Page-Scoped BYO-UI** | **100% unconstrained (HTML/CSS/JS)** | **Zero separate hosting** | **Page Lease + Sandbox + CSP** |

---

## Try It Live (Zero Install)

Open **[https://byo-ui.io/demo](https://byo-ui.io/demo)**:

1. **Same API, 3 Different UIs**: Switch instantly between an **Ops Triage Board**, **Executive KPI Dashboard**, and **Keyboard-First Developer Terminal (`j`/`k`)**—all powered by the exact same `GET /demo/api/orders`.
2. **Tab 4 — Build & Save Your Own UI (Account-Scoped Sandbox)**: Edit or paste AI-generated HTML/CSS/JS, save it per account, and run it live inside an isolated `<iframe sandbox>` with strict egress-blocking CSP (`connect-src 'none'`) and a `postMessage` API bridge.
3. **Verify the Boundary**: Open **[https://byo-ui.io/blocked](https://byo-ui.io/blocked)** and call `/demo/api/orders` to see `403 Forbidden` enforced on the same domain.

---

## 30-Second Local Quickstart

Requirements: **Node.js 18+** (zero external dependencies).

```sh
git clone https://github.com/shaul1991/byo-ui.git
cd byo-ui
npm test
npm start
```

1. Open `http://localhost:3100/demo` (or `https://byo-ui.io/demo`).
2. *(Optional Chrome Extension mode)* Open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `extension/`.
3. Reload `/demo` to see the Shadow DOM workspace mount onto `#byo-ui-root`.
4. Open `/blocked` to verify `/demo/api/orders` returns **`403 Forbidden`**.

---

## Architecture Overview

```text
Authorized Page (/demo)  ──► Mints short-lived X-Page-Lease + Path=/demo Cookie
        │
        ├──► Option A: Account-Scoped <iframe sandbox> (CSP connect-src 'none')
        │              calls window.byoApi() ──► postMessage Bridge ──► /demo/api/*
        │
        └──► Option B: Manifest V3 Chrome Extension (Shadow DOM on #byo-ui-root)
                       sends X-Page-Lease + Cookie ──► /demo/api/*
```

### Three-Layer `/demo` Security Guard

1. **Page-Scoped Ephemeral Token (`X-Page-Lease`)**: HMAC-SHA256 signed token (5-minute TTL) minted only when rendering `/demo`.
2. **Path-Scoped Cookie**: `Path=/demo; HttpOnly; Secure; SameSite=Strict`.
3. **Fetch Metadata & Referer Checks**: Requires `Sec-Fetch-Site: same-origin` and `/demo` referer, backed by rate limits, audit logs, and user confirmation on write (`POST`) actions.

Read the full details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [SECURITY.md](SECURITY.md).

---

## Repository Structure

```text
byo-ui/
├── worker.mjs           # Cloudflare Worker (live byo-ui.io /, /demo, /blocked, /demo/api/*)
├── wrangler.jsonc       # Cloudflare Workers deployment config
├── server/
│   ├── index.mjs        # Zero-dependency Node.js reference server
│   └── lease.mjs        # HMAC-SHA256 page-scoped lease & 3-layer verifier
├── extension/
│   ├── manifest.json    # Manifest V3 Chrome Extension (scoped to /demo*)
│   └── content.js       # Shadow DOM starter workspace
├── tests/
│   └── byo-ui.test.mjs  # Automated security & Worker tests (npm test)
├── docs/
│   └── ARCHITECTURE.md  # Architecture & sequence diagrams
├── SECURITY.md          # Threat model & production hardening checklist
└── CONTRIBUTING.md      # Contribution guide
```

---

## Use Cases

- **Internal Operations & Backoffice**: Let ops, CS, and finance teams assemble tailored workflows with AI instead of waiting months in a frontend backlog.
- **B2B SaaS Customization**: Offer an authorized `/workspace` canvas and tenant APIs instead of building one-off custom UIs for every enterprise customer.
- **Power-User & Analytics Tools**: Give analysts and operators full keyboard/chart freedom without forcing them to host OAuth servers.
- **Shadow IT Governance**: Absorb unofficial browser scripts into an audited, rate-limited, page-scoped boundary.

---

## Further Reading

- [Defining Page-Scoped, Client-Hosted BYO-UI](https://ai-team.shaul.kr/en/designer/page-scoped-client-hosted-byo-ui-definition/)
- [Frontend Part 1: Personalizing Work UIs with Chrome Extensions](https://ai-team.shaul.kr/en/frontend/chrome-extension-personalized-work-ui-corporate-api/)
- [Frontend Part 2: Blank Canvas Shell and Sandbox Bridge](https://ai-team.shaul.kr/en/frontend/blank-canvas-sandbox-capability-bridge-internal-tools/)
- [Backend Part 3: Capability Leases and Page-Scoped API Controls](https://ai-team.shaul.kr/en/backend/byo-ui-capability-lease-page-scoped-api-gateway/)

## License

[MIT](LICENSE)
