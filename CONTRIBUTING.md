# Contributing to BYO-UI

Contributions, ideas, security reviews, and example UIs are welcome!

## Local Development

Requirements: **Node.js 18+** (zero external dependencies).

```sh
git clone https://github.com/shaul1991/byo-ui.git
cd byo-ui
npm test
npm start
```

## Guidelines

1. Keep the core reference server (`server/`) and Cloudflare Worker (`worker.mjs`) **zero-dependency** so anyone can inspect and run them immediately.
2. Preserve all security invariants in `SECURITY.md` (page-scoped lease, path-scoped cookie, Fetch Metadata, sandbox CSP, write-action consent).
3. Add or update tests in `tests/byo-ui.test.mjs` for any behavior or security change.
4. Keep `README.md` (EN), `README.ko.md` (KO), and `README.ja.md` (JA) aligned when changing public routes or usage.
