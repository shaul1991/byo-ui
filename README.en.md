# BYO-UI (Bring Your Own UI)

[한국어 안내](README.md)

Zero-dependency reference server and Manifest V3 Chrome Extension starter for **Page-Scoped, Client-Hosted BYO-UI**.

> **The server leases permissions and boundaries; the human and AI draw the interface.**

Instead of shipping a fixed UI or forcing customers to host separate frontend apps, the provider exposes an authorized canvas page (`/my-page`) with a short-lived API capability lease. Users compose any UI they want directly on client browser resources and share extensions as lightweight folders or ZIP files.

---

## Live Demo (`byo-ui.io`) & 30-Second Local Quickstart

- **Live demo**: `https://byo-ui.io/demo` (blocked test: `https://byo-ui.io/blocked`)

```sh
git clone https://github.com/shaul1991/byo-ui.git
cd byo-ui
npm test
npm start
```

1. Open `https://byo-ui.io/demo` or `http://localhost:3100/demo` in Chrome.
2. Open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `extension/`.
3. Reload `/demo` to see your custom Shadow DOM workspace call `/demo/api/orders`.
4. Open `/blocked` and click the test button to verify that `/demo/api/orders` returns **`403 Forbidden`**.

---

## Three-Layer `/my-page` Guard

- **Page-Scoped Ephemeral Token (`X-Page-Lease`)**: HMAC-SHA256 signed token (5-minute TTL) issued only on `/my-page`.
- **Path-Scoped Cookie**: `Path=/my-page; HttpOnly; SameSite=Strict`.
- **Fetch Metadata & Referer Verification**: Requires `Sec-Fetch-Site: same-origin` and `/my-page` referer, backed by per-user rate limits and audit logging.

---

## Architecture Series (`ai-team.shaul.kr`)

- [Defining Page-Scoped, Client-Hosted BYO-UI](https://ai-team.shaul.kr/en/designer/page-scoped-client-hosted-byo-ui-definition/)
- [Frontend Part 1: Personalizing Work UIs with Chrome Extensions](https://ai-team.shaul.kr/en/frontend/chrome-extension-personalized-work-ui-corporate-api/)
- [Frontend Part 2: Blank Canvas Shell and Sandbox Bridge](https://ai-team.shaul.kr/en/frontend/blank-canvas-sandbox-capability-bridge-internal-tools/)
- [Backend Part 3: Capability Leases and Page-Scoped API Controls](https://ai-team.shaul.kr/en/backend/byo-ui-capability-lease-page-scoped-api-gateway/)
