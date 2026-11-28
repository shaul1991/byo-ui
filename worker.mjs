const enc = new TextEncoder();
const dec = new TextDecoder();

const CATALOG = {
  name: "BYO-UI Live Demo API",
  allowedPage: "/demo",
  auth: {
    header: "X-Page-Lease",
    note: "Read from document.getElementById('byo-ui-root').dataset.lease on /demo",
  },
  endpoints: [
    { method: "GET", path: "/demo/api/catalog", scope: "orders:read", description: "Machine-readable API catalog for AI prompts" },
    { method: "GET", path: "/demo/api/orders", scope: "orders:read", description: "List sample orders with inventory status" },
    { method: "POST", path: "/demo/api/orders/:id/note", scope: "orders:note", body: { note: "string" }, description: "Attach an ops note (demo in-memory response)" },
  ],
};

const DEFAULT_ORDERS = [
  { id: "ORD-1001", customer: "Hanbit Cloud", status: "pending", stock: 14, note: "" },
  { id: "ORD-1002", customer: "Seoul Infra", status: "delayed", stock: 0, note: "Waiting restock" },
  { id: "ORD-1003", customer: "K8s Lab", status: "ready", stock: 42, note: "" },
];

function toBase64Url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hmacSign(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseCookies(header = "") {
  const out = Object.create(null);
  for (const part of String(header).split(";")) {
    const idx = part.indexOf("=");
    if (idx < 1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export async function issueDemoLease({ userId, secret, ttlSec = 300, nowSec = Math.floor(Date.now() / 1000) }) {
  const payload = { sub: userId, path: "/demo", scopes: ["orders:read", "orders:note"], iat: nowSec, exp: nowSec + ttlSec };
  const body = toBase64Url(enc.encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, body);
  return `${body}.${sig}`;
}

export async function verifyDemoRequest(request, { secret, expectedOrigin, requiredScope, nowSec = Math.floor(Date.now() / 1000) }) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") {
    return { ok: false, status: 403, error: `Cross-origin request blocked (Sec-Fetch-Site: ${fetchSite})` };
  }
  const referer = request.headers.get("referer") || "";
  const allowedPrefix = `${expectedOrigin}/demo`;
  if (referer !== allowedPrefix && !referer.startsWith(`${allowedPrefix}/`) && !referer.startsWith(`${allowedPrefix}?`)) {
    return { ok: false, status: 403, error: "Request must originate from /demo" };
  }
  const cookies = parseCookies(request.headers.get("cookie") || "");
  if (!cookies.byo_demo_lease) {
    return { ok: false, status: 403, error: "Missing path-scoped cookie (byo_demo_lease)" };
  }
  const token = request.headers.get("x-page-lease") || "";
  const [body, sig] = token.split(".");
  if (!body || !sig) return { ok: false, status: 403, error: "Missing X-Page-Lease token" };

  const expectedSig = await hmacSign(secret, body);
  if (!constantTimeEqual(sig, expectedSig)) return { ok: false, status: 403, error: "Invalid page lease signature" };

  let payload;
  try {
    payload = JSON.parse(dec.decode(fromBase64Url(body)));
  } catch {
    return { ok: false, status: 403, error: "Malformed page lease payload" };
  }
  if (payload.path !== "/demo") return { ok: false, status: 403, error: `Lease path mismatch (${payload.path})` };
  if (!Number.isFinite(payload.exp) || payload.exp < nowSec) return { ok: false, status: 403, error: "Page lease expired" };
  if (requiredScope && (!Array.isArray(payload.scopes) || !payload.scopes.includes(requiredScope))) {
    return { ok: false, status: 403, error: `Missing required scope: ${requiredScope}` };
  }
  return { ok: true, payload };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const SHARED_CSS = `
  :root { --bg: #f8faf9; --surface: #fff; --ink: #162421; --muted: #4b5f5a; --line: #d4dfda; --accent: #0b6b52; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 1rem/1.65 system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif; color: var(--ink); background: var(--bg); }
  header { background: #142c26; color: #fff; border-bottom: 4px solid #228b6b; padding: 1rem 0; }
  .wrap { width: min(56rem, 100%); margin: 0 auto; padding: 0 1.25rem; }
  header .wrap { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.75rem; }
  header a { color: #d6ebe2; text-decoration: none; font-weight: 600; margin-left: 1rem; }
  header a.brand { color: #fff; margin-left: 0; font-size: 1.1rem; }
  main { padding: 2.25rem 0 3.5rem; }
  h1 { font-size: clamp(1.75rem, 4vw, 2.5rem); line-height: 1.25; margin: 0 0 0.75rem; }
  .card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 1.25rem 1.4rem; margin: 1.1rem 0; }
  .btn { display: inline-block; padding: 0.6rem 1.1rem; border-radius: 8px; border: 0; background: var(--accent); color: #fff; font-weight: 600; text-decoration: none; cursor: pointer; font-size: 0.95rem; }
  .btn.secondary { background: #26483f; }
  .btn.danger { background: #8f2d2d; }
  .row { display: flex; flex-wrap: wrap; gap: 0.65rem; align-items: center; margin: 0.75rem 0; }
  pre { background: #10201c; color: #eef5f2; padding: 1rem; border-radius: 8px; overflow-x: auto; font-size: 0.88rem; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .muted { color: var(--muted); }
`;

function renderHome() {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BYO-UI — Bring Your Own UI (Page-Scoped Capability Lease)</title>
  <meta name="description" content="서버는 검증된 API 사용권과 허용 페이지(/demo) 경계만 대여하고, 화면은 사람과 AI가 클라이언트 자원으로 자유롭게 그리는 Page-Scoped BYO-UI 레퍼런스입니다." />
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header><div class="wrap">
    <a class="brand" href="/">byo-ui.io</a>
    <nav><a href="/demo">Live Demo (/demo)</a><a href="/blocked">Blocked Test (/blocked)</a><a href="https://github.com/shaul1991/byo-ui">GitHub</a></nav>
  </div></header>
  <main class="wrap">
    <h1>Bring Your Own UI (BYO-UI)</h1>
    <p class="muted"><strong>“서버는 권한과 경계만 빌려주고, 화면은 사람과 AI가 그린다.”</strong><br />The server leases permissions and boundaries; the human and AI draw the interface.</p>
    <div class="row">
      <a class="btn" href="/demo">라이브 데모 열기 (/demo)</a>
      <a class="btn secondary" href="/blocked">차단 테스트 (/blocked)</a>
      <a class="btn secondary" href="https://github.com/shaul1991/byo-ui">GitHub Starter</a>
    </div>
    <section class="card">
      <h2>Page-Scoped, Client-Hosted BYO-UI란?</h2>
      <p>고정된 SaaS UI나 양산형 웹 빌더 블록에 창의성을 가두지 않습니다. 서비스 제공자는 <strong>허용된 페이지(<code>/demo</code>)와 단기 API 사용권(<code>X-Page-Lease</code> + <code>Path=/demo</code> 쿠키)</strong>만 준비하고, 사용자는 크롬 익스텐션 등 클라이언트 자원으로 필요한 UI를 AI와 함께 자유롭게 구성해 사용합니다.</p>
    </section>
    <section class="card">
      <h2>3중 경계 구조</h2>
      <ul>
        <li><strong>Page-Scoped Token</strong>: <code>/demo</code> 진입 시에만 HMAC-SHA256 단기 토큰 발급</li>
        <li><strong>Path-Scoped Cookie</strong>: <code>Path=/demo; HttpOnly; Secure; SameSite=Strict</code></li>
        <li><strong>Fetch Metadata &amp; Referer</strong>: <code>Sec-Fetch-Site: same-origin</code> + <code>/demo</code> 출처 검증</li>
      </ul>
    </section>
  </main>
</body>
</html>`;
}

function renderDemo(lease, userId) {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BYO-UI Live Demo (/demo)</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header><div class="wrap">
    <a class="brand" href="/">byo-ui.io</a>
    <nav><a href="/demo">Live Demo (/demo)</a><a href="/blocked">Blocked Test (/blocked)</a><a href="https://github.com/shaul1991/byo-ui">GitHub</a></nav>
  </div></header>
  <main class="wrap">
    <h1>BYO-UI Live Demo (<code>/demo</code>)</h1>
    <p class="muted">이 페이지는 <code>/demo</code> 전용 단기 토큰(<code>X-Page-Lease</code>)과 <code>Path=/demo</code> 쿠키를 발급받았습니다. 크롬 익스텐션(<code>extension/</code>)을 로드하면 아래 <code>#byo-ui-root</code>에 커스텀 UI가 즉시 마운트됩니다.</p>
    <section class="card">
      <h2>1. 브라우저에서 바로 테스트</h2>
      <div class="row">
        <button class="btn" id="btn-orders" type="button">GET /demo/api/orders (200 OK)</button>
        <button class="btn secondary" id="btn-catalog" type="button">GET /demo/api/catalog</button>
        <a class="btn danger" href="/blocked">/blocked에서 차단 확인 →</a>
      </div>
      <pre id="quick-out">버튼을 눌러 /demo 전용 API 응답을 확인하세요.</pre>
    </section>
    <section id="byo-ui-root" class="card" data-lease="${lease}" data-user="${userId}">
      <h2>2. BYO-UI 마운트 캔버스 (<code>#byo-ui-root</code>)</h2>
      <p class="muted">Chrome에서 <code>chrome://extensions</code> → 개발자 모드 → <code>shaul1991/byo-ui</code>의 <code>extension/</code> 폴더를 로드한 뒤 새로고침하면, 이 영역이 Shadow DOM 기반 커스텀 업무 UI로 교체됩니다.</p>
    </section>
  </main>
  <script>
    const root = document.getElementById("byo-ui-root");
    const out = document.getElementById("quick-out");
    async function callDemo(path) {
      out.textContent = "Requesting " + path + "...";
      const res = await fetch(path, { headers: { "X-Page-Lease": root.dataset.lease } });
      out.textContent = "HTTP " + res.status + "\\n" + await res.text();
    }
    document.getElementById("btn-orders").onclick = () => callDemo("/demo/api/orders");
    document.getElementById("btn-catalog").onclick = () => callDemo("/demo/api/catalog");
  </script>
</body>
</html>`;
}

function renderBlocked() {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BYO-UI Blocked Page (/blocked)</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header><div class="wrap">
    <a class="brand" href="/">byo-ui.io</a>
    <nav><a href="/demo">Live Demo (/demo)</a><a href="/blocked">Blocked Test (/blocked)</a><a href="https://github.com/shaul1991/byo-ui">GitHub</a></nav>
  </div></header>
  <main class="wrap">
    <h1>Blocked Page (<code>/blocked</code>)</h1>
    <p class="muted">같은 도메인(<code>byo-ui.io</code>)이지만 <code>/demo</code>가 아니므로 <code>Path=/demo</code> 쿠키도, <code>X-Page-Lease</code> 토큰도 없습니다.</p>
    <section class="card">
      <button class="btn danger" id="btn-try" type="button">Try GET /demo/api/orders (Expect 403)</button>
      <pre id="out">버튼을 눌러 /demo 외부에서의 차단 결과를 확인하세요.</pre>
    </section>
  </main>
  <script>
    document.getElementById("btn-try").onclick = async () => {
      const res = await fetch("/demo/api/orders");
      document.getElementById("out").textContent = "HTTP " + res.status + "\\n" + await res.text();
    };
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const origin = url.origin;
    const secret = env.BYO_UI_SECRET || "byo-ui-public-demo-secret-v1";
    const userId = "demo-user@byo-ui.io";
    const isHttps = url.protocol === "https:";

    if (request.method === "GET" && url.pathname === "/") {
      return new Response(renderHome(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "same-origin" },
      });
    }

    if (request.method === "GET" && (url.pathname === "/demo" || url.pathname === "/demo/")) {
      const lease = await issueDemoLease({ userId, secret, ttlSec: 300 });
      const cookie = `byo_demo_lease=1; Path=/demo; HttpOnly; ${isHttps ? "Secure; " : ""}SameSite=Strict; Max-Age=300`;
      return new Response(renderDemo(lease, userId), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Referrer-Policy": "same-origin",
          "Set-Cookie": cookie,
        },
      });
    }

    if (request.method === "GET" && (url.pathname === "/blocked" || url.pathname === "/blocked/")) {
      return new Response(renderBlocked(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "same-origin" },
      });
    }

    if (url.pathname.startsWith("/demo/api/")) {
      const requiredScope = request.method === "POST" ? "orders:note" : "orders:read";
      const check = await verifyDemoRequest(request, { secret, expectedOrigin: origin, requiredScope });
      if (!check.ok) return jsonResponse({ ok: false, error: check.error }, check.status);

      if (request.method === "GET" && url.pathname === "/demo/api/catalog") {
        return jsonResponse({ ok: true, catalog: CATALOG });
      }
      if (request.method === "GET" && url.pathname === "/demo/api/orders") {
        return jsonResponse({ ok: true, user: check.payload.sub, orders: DEFAULT_ORDERS });
      }
      const match = url.pathname.match(/^\/demo\/api\/orders\/([^/]+)\/note$/);
      if (request.method === "POST" && match) {
        let body = {};
        try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400); }
        const id = decodeURIComponent(match[1]);
        const found = DEFAULT_ORDERS.find((o) => o.id === id);
        if (!found) return jsonResponse({ ok: false, error: "Order not found" }, 404);
        return jsonResponse({ ok: true, order: { ...found, note: String(body.note ?? "").slice(0, 200) } });
      }
      return jsonResponse({ ok: false, error: "Unknown API endpoint" }, 404);
    }

    return jsonResponse({ ok: false, error: "Not found" }, 404);
  },
};
