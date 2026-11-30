import { FINANCE_CATALOG, FINANCE_PRESETS, fetchFscFinance, renderFinancePage, validateFinanceParams } from "./finance.mjs";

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
    { method: "GET", path: "/demo/api/orders", scope: "orders:read", description: "List 6 realistic B2B orders with SLA, stock, amount, and ops notes" },
    { method: "POST", path: "/demo/api/orders/:id/note", scope: "orders:note", body: { note: "string" }, description: "Attach an ops note to an order" },
  ],
};

const DEFAULT_ORDERS = [
  { id: "ORD-1001", customer: "Hanbit Cloud", category: "GPU Cluster", amountUsd: 4800, status: "delayed", stock: 0, priority: "high", slaHoursLeft: 2, owner: "Ops-A", note: "Waiting restock from Busan DC" },
  { id: "ORD-1002", customer: "Seoul Infra", category: "K8s Managed", amountUsd: 2400, status: "pending", stock: 14, priority: "high", slaHoursLeft: 5, owner: "Ops-B", note: "Confirm VLAN range" },
  { id: "ORD-1003", customer: "K8s Lab", category: "Edge Node", amountUsd: 1250, status: "ready", stock: 42, priority: "medium", slaHoursLeft: 18, owner: "Ops-A", note: "" },
  { id: "ORD-1004", customer: "Nara Robotics", category: "GPU Cluster", amountUsd: 9600, status: "delayed", stock: 1, priority: "high", slaHoursLeft: 1, owner: "Ops-C", note: "Escalated to vendor" },
  { id: "ORD-1005", customer: "Mirae Fintech", category: "Security HSM", amountUsd: 6200, status: "ready", stock: 9, priority: "medium", slaHoursLeft: 12, owner: "Ops-B", note: "Compliance signed" },
  { id: "ORD-1006", customer: "Garam Media", category: "CDN Edge", amountUsd: 890, status: "shipped", stock: 64, priority: "low", slaHoursLeft: 48, owner: "Ops-C", note: "Delivered" },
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

export async function issueDemoLease({ userId, allowedPath = "/demo", scopes = ["orders:read", "orders:note"], secret, ttlSec = 300, nowSec = Math.floor(Date.now() / 1000) }) {
  const payload = { sub: userId, path: allowedPath, scopes, iat: nowSec, exp: nowSec + ttlSec };
  const body = toBase64Url(enc.encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, body);
  return `${body}.${sig}`;
}

export async function verifyDemoRequest(request, { secret, expectedOrigin, allowedPath = "/demo", requiredScope, nowSec = Math.floor(Date.now() / 1000) }) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") {
    return { ok: false, status: 403, error: `Cross-origin request blocked (Sec-Fetch-Site: ${fetchSite})` };
  }
  const referer = request.headers.get("referer") || "";
  const allowedPrefix = `${expectedOrigin}${allowedPath}`;
  if (referer !== allowedPrefix && !referer.startsWith(`${allowedPrefix}/`) && !referer.startsWith(`${allowedPrefix}?`)) {
    return { ok: false, status: 403, error: `Request must originate from ${allowedPath}` };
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
  if (payload.path !== allowedPath) return { ok: false, status: 403, error: `Lease path mismatch (${payload.path})` };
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
  :root { --bg: #f6f8f7; --surface: #fff; --ink: #162421; --muted: #4b5f5a; --line: #d4dfda; --accent: #0b6b52; --danger: #a12b2b; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 1rem/1.6 system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif; color: var(--ink); background: var(--bg); }
  header { background: #142c26; color: #fff; border-bottom: 4px solid #228b6b; padding: 0.9rem 0; }
  .wrap { width: min(62rem, 100%); margin: 0 auto; padding: 0 1.2rem; }
  header .wrap { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.75rem; }
  header a { color: #d6ebe2; text-decoration: none; font-weight: 600; margin-left: 1rem; font-size: 0.95rem; }
  header a.brand { color: #fff; margin-left: 0; font-size: 1.15rem; }
  main { padding: 2rem 0 3.5rem; }
  h1 { font-size: clamp(1.65rem, 4vw, 2.35rem); line-height: 1.25; margin: 0 0 0.6rem; }
  h2 { margin: 0 0 0.65rem; font-size: 1.25rem; }
  .card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 1.2rem 1.35rem; margin: 1rem 0; }
  .btn { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.55rem 1rem; border-radius: 8px; border: 1px solid transparent; background: var(--accent); color: #fff; font-weight: 600; text-decoration: none; cursor: pointer; font-size: 0.92rem; }
  .btn.secondary { background: #23423a; }
  .btn.outline { background: #fff; color: var(--ink); border-color: var(--line); }
  .btn.outline.active { background: #e5f3ee; border-color: var(--accent); color: var(--accent); }
  .btn.danger { background: var(--danger); }
  .row { display: flex; flex-wrap: wrap; gap: 0.55rem; align-items: center; margin: 0.7rem 0; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.8rem; margin: 0.85rem 0; }
  .kpi { background: #f8fbf9; border: 1px solid var(--line); border-radius: 10px; padding: 0.9rem 1rem; }
  .kpi small { color: var(--muted); display: block; font-weight: 600; }
  .kpi strong { font-size: 1.55rem; line-height: 1.3; }
  .badge { display: inline-block; padding: 0.12rem 0.5rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
  .b-delayed { background: #fde8e8; color: #9b1c1c; }
  .b-pending { background: #fef3c7; color: #92400e; }
  .b-ready { background: #def7ec; color: #03543f; }
  .b-shipped { background: #e5edff; color: #1e429f; }
  table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
  th, td { border-bottom: 1px solid var(--line); padding: 0.6rem 0.45rem; text-align: left; }
  .term { background: #0e1715; color: #c7f2df; border-radius: 10px; padding: 1rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.86rem; overflow-x: auto; }
  .term-row { padding: 0.25rem 0.4rem; border-radius: 4px; white-space: pre; }
  .term-row.sel { background: #1f4d3f; color: #fff; }
  pre { background: #10201c; color: #eef5f2; padding: 0.9rem; border-radius: 8px; overflow-x: auto; font-size: 0.84rem; margin: 0.6rem 0 0; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .muted { color: var(--muted); }
  .bar-bg { background: #e5efea; height: 10px; border-radius: 999px; overflow: hidden; margin-top: 4px; }
  .bar-fill { height: 100%; background: var(--accent); }
`;

function renderHome(lang = "ko") {
  const en = lang === "en";
  return `<!doctype html>
<html lang="${en ? "en" : "ko"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BYO-UI — Bring Your Own UI (Page-Scoped Capability Lease)</title>
  <meta name="description" content="${en
    ? "The server leases permissions and page boundaries; the human and AI draw the interface. Explore the Page-Scoped, Client-Hosted BYO-UI live demo."
    : "서버는 검증된 API 사용권과 허용 페이지(/demo) 경계만 대여하고, 화면은 사람과 AI가 클라이언트 자원으로 자유롭게 그리는 Page-Scoped BYO-UI 레퍼런스입니다."}" />
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header><div class="wrap">
    <a class="brand" href="/${en ? "?lang=en" : ""}">byo-ui.io</a>
    <nav>
      <a href="/demo">Live Demo (/demo)</a>
      <a href="/finance">Finance API (/finance)</a>
      <a href="/blocked">Blocked (/blocked)</a>
      <a href="https://github.com/shaul1991/byo-ui">GitHub</a>
      <a href="/${en ? "" : "?lang=en"}">${en ? "한국어" : "English"}</a>
    </nav>
  </div></header>
  <main class="wrap">
    <h1>Bring Your Own UI (BYO-UI)</h1>
    <p class="muted"><strong>${en
      ? "“The server leases permissions and boundaries; the human and AI draw the interface.”"
      : "“서버는 권한과 경계만 빌려주고, 화면은 사람과 AI가 그린다.”"}</strong><br />
      ${en
        ? "Unlike traditional Headless APIs—where users must host frontend servers and OAuth apps—BYO-UI puts authentication, hosting, and security boundaries on an authorized canvas page, so users only bring the UI."
        : "기존 Headless API는 프론트 서버·호스팅·OAuth를 사용자가 직접 띄워야 하지만, BYO-UI는 인증·호스팅·보안 경계를 공급자 페이지가 떠안고 사용자는 UI만 얹습니다."}</p>
    <div class="row">
      <a class="btn" href="/demo">${en ? "15s Interactive Demo (/demo)" : "15초 인터랙티브 데모 (/demo)"}</a>
      <a class="btn secondary" href="/blocked">${en ? "403 Boundary Test (/blocked)" : "403 차단 테스트 (/blocked)"}</a>
      <a class="btn outline" href="https://github.com/shaul1991/byo-ui">GitHub</a>
    </div>

    <section class="card">
      <h2>${en ? "Open Your Personal Canvas" : "내 전용 BYO-UI 페이지 열기"} (<code>byo-ui.io/{user-name}</code>)</h2>
      <p class="muted">${en
        ? "Enter any handle to open a personal canvas protected by a path-scoped cookie (Path=/{user-name}) and X-Page-Lease token."
        : "원하는 사용자 이름을 입력하면 해당 경로 전용 쿠키(Path=/{user-name})와 X-Page-Lease가 발급되는 개인 캔버스가 열립니다."}</p>
      <form class="row" onsubmit="event.preventDefault(); const u=document.getElementById('uname').value.trim().toLowerCase(); if(/^[a-z0-9][a-z0-9_-]{1,31}$/.test(u)) location.href='/'+u;">
        <input id="uname" placeholder="${en ? "e.g. shaul" : "예: shaul"}" pattern="[a-zA-Z0-9][a-zA-Z0-9_-]{1,31}" required style="padding:0.55rem 0.75rem;border:1px solid var(--line);border-radius:8px;font-size:0.95rem;" />
        <button class="btn" type="submit">${en ? "Open Canvas →" : "내 페이지 열기 →"}</button>
      </form>
    </section>

    <section class="card">
      <h2>${en ? "Provider vs. Client Mindset" : "서비스 제공자 vs 사용자"}</h2>
      <ul>
        <li><strong>${en ? "Provider" : "서비스 제공자"}</strong>: ${en
          ? "“Here are our ready-to-use APIs (/v1/) and an authorized page—customize the UI however you want and use it your way.”"
          : "“준비되어 있는 API(/v1/)와 허용 페이지를 열어둘 테니, UI는 네가 알아서 커스텀해서 사용해.”"}</li>
        <li><strong>${en ? "User (+ AI)" : "사용자 (+ AI)"}</strong>: ${en
          ? "“Give me the API lease and boundary—I'll compose the exact UI I need on my own browser resources, and let AI regenerate it whenever the API evolves.”"
          : "“화면은 내가 필요한 대로 만들 테니 재료만 제공해 줘. API 스펙이 바뀌어도 카탈로그만 주면 AI가 UI를 바로 갱신해 줘.”"}</li>
      </ul>
    </section>

    <section class="card">
      <h2>${en ? "When to Use vs. When NOT to Use BYO-UI" : "적합한 서비스 vs 부적합한 서비스"}</h2>
      <ul>
        <li><strong>${en ? "Great Fit (Server-settled value)" : "적합 (서버 기준 과금·검증)"}</strong>: ${en
          ? "Seat/usage-billed B2B SaaS, internal backoffice & ERP tools, developer/analytics workspaces, and transaction-settled workflows."
          : "구독(Seat)·API 사용량 과금 B2B SaaS, 사내 백오피스·ERP, 파워유저 분석 툴, 실제 주문·결제 트랜잭션 중심 서비스"}</li>
        <li><strong>${en ? "Poor Fit (Frontend-dependent revenue)" : "부적합 (프론트 의존 수익·추적)"}</strong>: ${en
          ? "Ad-impression or dwell-time B2C apps, click-based reward/affiliate tracking, or services where vendor-controlled client rendering is the billing proof."
          : "광고 노출·체류시간 기반 B2C, 프론트 클릭·조회 기반 리워드/어필리에이트 추적처럼 공급자 화면 렌더링 자체가 정산 근거인 서비스"}</li>
      </ul>
    </section>

    <section class="card">
      <h2>${en ? "Security Boundary & Honest Scope" : "3중 보안 경계와 정직한 한계"}</h2>
      <ul>
        <li><strong>Page-Scoped Token</strong>: ${en ? "Short-lived HMAC-SHA256 X-Page-Lease minted only on the allowed page." : "허용 페이지 진입 시에만 HMAC-SHA256 단기 토큰 발급"}</li>
        <li><strong>Path-Scoped Cookie &amp; Fetch Metadata</strong>: <code>Path=/demo; HttpOnly; Secure; SameSite=Strict</code> + <code>Sec-Fetch-Site: same-origin</code></li>
        <li><strong>Sandbox Egress Lock</strong>: ${en ? "Isolated iframe sandbox + CSP (connect-src 'none') + write-action confirmation." : "격리 iframe sandbox + 외부 반출 차단 CSP(connect-src 'none') + 쓰기 승인 모달"}</li>
        <li><strong>${en ? "Honest Limit" : "정직한 한계"}</strong>: ${en
          ? "Browser guards stop cross-site/cross-route XSS and stray scripts; abuse by an already-authenticated user is enforced server-side via scopes, rate limits, and audit logs."
          : "브라우저 3중 경계는 타 사이트·타 페이지 XSS와 오작동 스크립트 차단용이며, 로그인한 본인의 오남용은 서버의 스코프·Rate Limit·감사 로그로 최종 통제합니다."}</li>
      </ul>
    </section>
  </main>
</body>
</html>`;
}

function renderDemo(lease, userId, { basePath = "/demo", defaultMode = "ops" } = {}) {
  const isPersonal = basePath !== "/demo";
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${isPersonal ? `BYO-UI Personal Canvas (${basePath})` : "BYO-UI Live Demo (/demo)"}</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header><div class="wrap">
    <a class="brand" href="/">byo-ui.io</a>
    <nav><a href="/demo">Live Demo (/demo)</a><a href="/blocked">Blocked Test (/blocked)</a><a href="https://github.com/shaul1991/byo-ui">GitHub</a></nav>
  </div></header>
  <main class="wrap">
    <h1>${isPersonal ? `${userId}의 개인 BYO-UI 캔버스 (<code>${basePath}</code>)` : "같은 API, 전혀 다른 3가지 UI (<code>/demo</code>)"}</h1>
    <p class="muted">${isPersonal
      ? `이 페이지는 <code>${basePath}</code> 전용 단기 토큰(<code>X-Page-Lease</code>)과 <code>Path=${basePath}</code> 쿠키로 보호됩니다. 다른 경로에서는 <code>${basePath}/api/*</code> 호출이 <code>403</code>으로 차단됩니다.`
      : "백엔드 API(<code>GET /demo/api/orders</code>)는 단 한 줄도 바뀌지 않습니다. 아래 버튼으로 UI만 갈아끼워 보고, <code>/blocked</code>에서는 같은 API가 <code>403</code>으로 차단되는 경계까지 직접 확인해 보세요."}</p>

    <div class="row">
      <button class="btn outline ${defaultMode === "ops" ? "active" : ""}" data-mode="ops" type="button">1. 운영팀 트리아지 보드</button>
      <button class="btn outline ${defaultMode === "exec" ? "active" : ""}" data-mode="exec" type="button">2. PM/임원 KPI 대시보드</button>
      <button class="btn outline ${defaultMode === "dev" ? "active" : ""}" data-mode="dev" type="button">3. 개발자 터미널 (j/k)</button>
      <button class="btn outline ${defaultMode === "custom" ? "active" : ""}" data-mode="custom" type="button">4. 내 UI 직접 만들기 · 저장</button>
      <button class="btn secondary" id="btn-copy-prompt" type="button">AI 프롬프트 복사</button>
      <a class="btn danger" href="/blocked">/blocked 403 확인 →</a>
    </div>
    <p id="demo-status" class="muted" style="font-size:0.88rem;margin:0.25rem 0 0.75rem;">Loading ${basePath}/api/orders with X-Page-Lease...</p>

    <section id="byo-ui-root" class="card" data-lease="${lease}" data-user="${userId}" data-base="${basePath}">
      <div id="stage">불러오는 중...</div>
    </section>

    <section class="card">
      <h2>BYO-UI 핵심 정의</h2>
      <p class="muted"><strong>“특정 허용 페이지(<code>${basePath}</code>) 안에서, 허가받은 클라이언트가 UI를 마음대로 구성해 사용할 수 있는 개방형 웹 캔버스.”</strong><br />4번 탭에서 크롬 익스텐션 없이도 계정별 UI를 직접 작성·저장해 격리된 <code>iframe sandbox</code>에서 실행해 볼 수 있으며, <a href="https://github.com/shaul1991/byo-ui">GitHub 크롬 익스텐션 스타터</a>로도 동일하게 연동됩니다.</p>
      <details>
        <summary style="cursor:pointer;font-weight:600;">원본 API 응답 JSON 보기 (<code>GET ${basePath}/api/orders</code>)</summary>
        <pre id="raw-json">Loading...</pre>
      </details>
    </section>
  </main>

  <script>
    const root = document.getElementById("byo-ui-root");
    const stage = document.getElementById("stage");
    const statusEl = document.getElementById("demo-status");
    const rawEl = document.getElementById("raw-json");
    const lease = root.dataset.lease;
    const basePath = root.dataset.base || "/demo";

    let orders = [];
    let mode = "${defaultMode}";
    let opsFilter = "all";
    let selIndex = 0;
    let activeAccount = root.dataset.user || "demo-user@byo-ui.io";
    let sandboxFrame = null;

    const DEFAULT_CUSTOM_UI = \`<style>
  body { margin: 0; padding: 16px; background: #0f172a; color: #e2e8f0; font-family: system-ui, sans-serif; }
  h3 { margin: 0 0 12px; color: #38bdf8; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
  .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 12px; }
  .card.urgent { border-color: #f43f5e; box-shadow: 0 0 0 1px #f43f5e55; }
  .tag { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #334155; }
  .urgent .tag { background: #be123c; color: #fff; }
  button { margin-top: 8px; padding: 5px 10px; border: 0; border-radius: 6px; background: #0ea5e9; color: #0f172a; font-weight: 700; cursor: pointer; }
</style>
<h3>내 커스텀 네온 SLA 경고 보드 (Sandbox 실행)</h3>
<div id="grid" class="cards">Loading via byoApi("orders.list")...</div>
<script>
  async function draw() {
    const { orders } = await window.byoApi("orders.list");
    const grid = document.getElementById("grid");
    grid.innerHTML = orders.map((o) => {
      const urgent = o.status === "delayed" || o.slaHoursLeft <= 4;
      return '<div class="card ' + (urgent ? "urgent" : "") + '">' +
        '<span class="tag">' + (urgent ? "URGENT " + o.slaHoursLeft + "h" : o.status) + '</span>' +
        '<h4 style="margin:8px 0 4px">' + o.customer + ' ($' + o.amountUsd + ')</h4>' +
        '<div style="font-size:13px;color:#94a3b8">' + o.category + ' · Stock: ' + o.stock + '</div>' +
        '<div style="font-size:13px;margin-top:6px">Note: ' + (o.note || "-") + '</div>' +
        '<button data-id="' + o.id + '">메모 추가</button>' +
      '</div>';
    }).join("");
    grid.querySelectorAll("button").forEach((b) => {
      b.onclick = async () => {
        const note = prompt(b.dataset.id + " 메모 입력:");
        if (!note) return;
        await window.byoApi("orders.note", { id: b.dataset.id, note });
        draw();
      };
    });
  }
  draw();
<\\/script>\`;

    function storageKey(acc) { return "byo-ui:saved-ui:v1:" + acc; }
    function loadSavedUi(acc) {
      try { return localStorage.getItem(storageKey(acc)) || DEFAULT_CUSTOM_UI; }
      catch { return DEFAULT_CUSTOM_UI; }
    }
    function saveUi(acc, code) {
      try { localStorage.setItem(storageKey(acc), code); } catch {}
    }

    function buildSandboxDoc(userHtml) {
      const csp = "<meta http-equiv='Content-Security-Policy' content=\\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'\\">";
      const bridgeScript = \`<script>
        window.byoApi = function(action, params) {
          return new Promise((resolve, reject) => {
            const requestId = Math.random().toString(36).slice(2) + Date.now();
            function onMsg(ev) {
              if (!ev.data || ev.data.type !== "BYO_API_RESULT" || ev.data.requestId !== requestId) return;
              window.removeEventListener("message", onMsg);
              if (ev.data.ok) resolve(ev.data.data);
              else reject(new Error(ev.data.error || "API error"));
            }
            window.addEventListener("message", onMsg);
            window.parent.postMessage({ type: "BYO_API_CALL", requestId, action, params: params || {} }, "*");
          });
        };
      <\\/script>\`;
      return "<!doctype html><html><head><meta charset='utf-8'>" + csp + bridgeScript + "</head><body>" + userHtml + "</body></html>";
    }

    window.addEventListener("message", async (ev) => {
      if (!sandboxFrame || ev.source !== sandboxFrame.contentWindow) return;
      if (!ev.data || ev.data.type !== "BYO_API_CALL") return;
      const { requestId, action, params } = ev.data;
      try {
        let result;
        if (action === "orders.list") {
          const { data } = await callApi(basePath + "/api/orders");
          orders = data.orders;
          result = data;
          statusEl.textContent = "Sandbox → postMessage Bridge → GET " + basePath + "/api/orders (200 OK · 계정: " + activeAccount + ")";
        } else if (action === "catalog.get") {
          const { data } = await callApi(basePath + "/api/catalog");
          result = data;
        } else if (action === "orders.note" && params?.id) {
          const ok = confirm("[BYO-UI 쓰기 승인] Sandbox UI가 " + params.id + " 주문에 메모를 저장하려 합니다. 허용할까요?");
          if (!ok) throw new Error("사용자가 쓰기 요청을 거부했습니다.");
          const { data } = await callApi(basePath + "/api/orders/" + encodeURIComponent(params.id) + "/note", {
            method: "POST",
            body: JSON.stringify({ note: String(params.note ?? "") }),
          });
          orders = orders.map((x) => (x.id === params.id ? data.order : x));
          result = data;
          statusEl.textContent = "Sandbox → postMessage Bridge → POST " + basePath + "/api/orders/" + params.id + "/note (200 OK)";
        } else {
          throw new Error("허용되지 않은 API action: " + action);
        }
        sandboxFrame.contentWindow?.postMessage({ type: "BYO_API_RESULT", requestId, ok: true, data: result }, "*");
      } catch (err) {
        sandboxFrame.contentWindow?.postMessage({ type: "BYO_API_RESULT", requestId, ok: false, error: err.message }, "*");
      }
    });

    function renderCustom() {
      const saved = loadSavedUi(activeAccount);
      stage.innerHTML = \`
        <div class="row" style="justify-content:space-between;">
          <div><strong>계정별 커스텀 UI 편집 · Sandbox 실행</strong></div>
          <div class="row" style="margin:0;">
            <label style="font-size:0.88rem;color:var(--muted);">계정:
              <select id="acc-select" style="padding:0.35rem 0.5rem;border:1px solid var(--line);border-radius:6px;">
                <option value="demo-user@byo-ui.io" \${activeAccount==="demo-user@byo-ui.io"?"selected":""}>demo-user@byo-ui.io</option>
                <option value="ops-lead@byo-ui.io" \${activeAccount==="ops-lead@byo-ui.io"?"selected":""}>ops-lead@byo-ui.io</option>
              </select>
            </label>
            <button type="button" class="btn" id="btn-run-ui">계정에 저장 &amp; 실행</button>
            <button type="button" class="btn outline" id="btn-reset-ui">기본 템플릿 복원</button>
          </div>
        </div>
        <p class="muted" style="font-size:0.88rem;margin:0.35rem 0 0.65rem;">아래 HTML/CSS/JS를 직접 수정하거나 AI가 생성한 코드를 붙여넣고 <strong>[계정에 저장 &amp; 실행]</strong>을 누르면, 격리된 <code>iframe sandbox="allow-scripts"</code> 안에서 <code>window.byoApi("orders.list")</code>로 실제 <code>/demo/api/orders</code>를 호출합니다.</p>
        <textarea id="custom-code" style="width:100%;min-height:11rem;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.82rem;padding:0.75rem;border:1px solid var(--line);border-radius:8px;background:#fcfdfd;"></textarea>
        <div style="margin-top:0.85rem;">
          <iframe id="byo-sandbox" sandbox="allow-scripts allow-modals" style="width:100%;min-height:22rem;border:1px solid var(--line);border-radius:10px;background:#0f172a;" title="BYO-UI Account Sandbox"></iframe>
        </div>
      \`;
      const ta = document.getElementById("custom-code");
      const frame = document.getElementById("byo-sandbox");
      sandboxFrame = frame;
      ta.value = saved;
      frame.srcdoc = buildSandboxDoc(saved);

      document.getElementById("acc-select").onchange = (e) => {
        activeAccount = e.target.value;
        statusEl.textContent = "계정 전환됨: " + activeAccount + " (저장된 UI 로드)";
        renderCustom();
      };
      document.getElementById("btn-run-ui").onclick = () => {
        saveUi(activeAccount, ta.value);
        frame.srcdoc = buildSandboxDoc(ta.value);
        statusEl.textContent = activeAccount + " 계정에 커스텀 UI 저장 및 Sandbox 실행 완료!";
      };
      document.getElementById("btn-reset-ui").onclick = () => {
        saveUi(activeAccount, DEFAULT_CUSTOM_UI);
        ta.value = DEFAULT_CUSTOM_UI;
        frame.srcdoc = buildSandboxDoc(DEFAULT_CUSTOM_UI);
        statusEl.textContent = activeAccount + " 계정 UI를 기본 템플릿으로 복원했습니다.";
      };
    }

    async function callApi(path, opts = {}) {
      const res = await fetch(path, {
        ...opts,
        headers: { "Content-Type": "application/json", "X-Page-Lease": lease, ...(opts.headers || {}) },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || ("HTTP " + res.status));
      return { status: res.status, data };
    }

    function esc(s) {
      return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }

    function renderOps() {
      const list = orders.filter((o) => opsFilter === "all" || o.status === opsFilter);
      const urgent = orders.filter((o) => o.status === "delayed" || o.slaHoursLeft <= 4).length;
      stage.innerHTML = \`
        <div class="row" style="justify-content:space-between;">
          <div><strong>운영팀 트리아지 보드</strong> <span class="badge b-delayed">긴급 SLA \${urgent}건</span></div>
          <div class="row" style="margin:0;">
            \${["all","delayed","pending","ready","shipped"].map((f) =>
              \`<button type="button" class="btn outline \${opsFilter===f?"active":""}" data-filter="\${f}">\${f}</button>\`
            ).join("")}
          </div>
        </div>
        <table>
          <thead><tr><th>주문</th><th>고객사</th><th>상태</th><th>SLA</th><th>재고</th><th>메모</th><th>액션</th></tr></thead>
          <tbody>
            \${list.map((o) => \`
              <tr>
                <td><code>\${esc(o.id)}</code></td>
                <td><strong>\${esc(o.customer)}</strong><br/><span class="muted" style="font-size:0.82rem;">\${esc(o.category)}</span></td>
                <td><span class="badge b-\${esc(o.status)}">\${esc(o.status)}</span></td>
                <td>\${o.slaHoursLeft <= 4 ? "<strong style='color:#9b1c1c'>" + o.slaHoursLeft + "h</strong>" : o.slaHoursLeft + "h"}</td>
                <td>\${o.stock === 0 ? "<strong style='color:#9b1c1c'>0 (품절)</strong>" : o.stock}</td>
                <td>\${esc(o.note || "-")}</td>
                <td><button type="button" class="btn outline" data-note="\${esc(o.id)}">메모</button></td>
              </tr>\`).join("")}
          </tbody>
        </table>
      \`;
      stage.querySelectorAll("[data-filter]").forEach((b) => {
        b.onclick = () => { opsFilter = b.dataset.filter; render(); };
      });
      stage.querySelectorAll("[data-note]").forEach((b) => {
        b.onclick = async () => {
          const id = b.dataset.note;
          const cur = orders.find((x) => x.id === id);
          const note = prompt(id + " 운영 메모 입력:", cur?.note || "");
          if (note === null) return;
          try {
            const { data } = await callApi(basePath + "/api/orders/" + encodeURIComponent(id) + "/note", {
              method: "POST",
              body: JSON.stringify({ note }),
            });
            orders = orders.map((x) => (x.id === id ? data.order : x));
            statusEl.textContent = "POST " + basePath + "/api/orders/" + id + "/note → 200 OK (메모 반영됨)";
            render();
          } catch (err) {
            statusEl.textContent = "오류: " + err.message;
          }
        };
      });
    }

    function renderExec() {
      const totalRev = orders.reduce((s, o) => s + o.amountUsd, 0);
      const delayed = orders.filter((o) => o.status === "delayed");
      const delayedRev = delayed.reduce((s, o) => s + o.amountUsd, 0);
      const lowStock = orders.filter((o) => o.stock <= 2).length;
      const statuses = ["delayed","pending","ready","shipped"];
      stage.innerHTML = \`
        <h2>PM / 임원 KPI 대시보드</h2>
        <div class="grid">
          <div class="kpi"><small>파이프라인 총액</small><strong>$\${totalRev.toLocaleString()}</strong></div>
          <div class="kpi"><small>지연 위험 금액</small><strong style="color:#9b1c1c">$\${delayedRev.toLocaleString()}</strong></div>
          <div class="kpi"><small>지연 주문</small><strong>\${delayed.length} / \${orders.length}건</strong></div>
          <div class="kpi"><small>재고 임계(≤2)</small><strong>\${lowStock}건</strong></div>
        </div>
        <div style="margin-top:1rem;">
          \${statuses.map((st) => {
            const cnt = orders.filter((o) => o.status === st).length;
            const pct = orders.length ? Math.round((cnt / orders.length) * 100) : 0;
            return \`<div style="margin:0.5rem 0;">
              <div style="display:flex;justify-content:space-between;font-size:0.9rem;"><span>\${st}</span><span>\${cnt}건 (\${pct}%)</span></div>
              <div class="bar-bg"><div class="bar-fill" style="width:\${pct}%;\${st==="delayed"?"background:#a12b2b":""}"></div></div>
            </div>\`;
          }).join("")}
        </div>
      \`;
    }

    function renderDev() {
      const sel = orders[selIndex] || orders[0];
      stage.innerHTML = \`
        <div class="term">
          <div style="color:#7be0be;margin-bottom:0.5rem;">$ byo-ui watch /demo/api/orders  # keys: [j/k] move  [r] reload</div>
          \${orders.map((o, i) => \`
            <div class="term-row \${i===selIndex?"sel":""}" data-idx="\${i}">\${i===selIndex?">":" "} \${o.id}  \${o.status.padEnd(8)}  SLA:\${String(o.slaHoursLeft).padStart(2)}h  STK:\${String(o.stock).padStart(2)}  $\${String(o.amountUsd).padStart(5)}  \${o.customer}</div>
          \`).join("")}
          <div style="margin-top:0.75rem;border-top:1px solid #26483f;padding-top:0.6rem;color:#9fd3c0;">
            Selected: \${sel ? esc(JSON.stringify(sel)) : "none"}
          </div>
        </div>
      \`;
      stage.querySelectorAll("[data-idx]").forEach((row) => {
        row.onclick = () => { selIndex = Number(row.dataset.idx); renderDev(); };
      });
    }

    function render() {
      rawEl.textContent = JSON.stringify({ orders }, null, 2);
      if (mode === "ops") renderOps();
      else if (mode === "exec") renderExec();
      else if (mode === "dev") renderDev();
      else renderCustom();
    }

    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.onclick = () => {
        mode = btn.dataset.mode;
        document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        render();
      };
    });

    document.addEventListener("keydown", (e) => {
      if (mode !== "dev" || !orders.length) return;
      if (e.key === "j") { selIndex = (selIndex + 1) % orders.length; renderDev(); }
      else if (e.key === "k") { selIndex = (selIndex - 1 + orders.length) % orders.length; renderDev(); }
      else if (e.key === "r") { load(); }
    });

    document.getElementById("btn-copy-prompt").onclick = async () => {
      const promptText = [
        "https://byo-ui.io/demo 의 4번 탭(Sandbox)에 붙여넣을 단일 HTML/CSS/JS 코드를 만들어줘.",
        "- 데이터 조회: const { orders } = await window.byoApi('orders.list')",
        "- orders 항목 구조: { id, customer, category, amountUsd, status, stock, priority, slaHoursLeft, owner, note }",
        "- 메모 저장: await window.byoApi('orders.note', { id, note })",
        "- 제약 없이 독창적인 UI(예: SLA 위험도별 칸반, 다크 네온 카드, 필터·차트 등)로 구성해줘."
      ].join("\\n");
      try {
        await navigator.clipboard.writeText(promptText);
        statusEl.textContent = "AI 프롬프트 복사 완료! ChatGPT/Claude/Gemini에 붙여넣어 나온 코드를 4번 탭에 넣어보세요.";
      } catch {
        prompt("아래 프롬프트를 복사하세요:", promptText);
      }
    };

    async function load() {
      try {
        const { status, data } = await callApi(basePath + "/api/orders");
        orders = data.orders;
        statusEl.textContent = "GET " + basePath + "/api/orders → HTTP " + status + " (Page-Scoped Lease 인증 통과 · " + orders.length + "건 로드)";
        render();
      } catch (err) {
        statusEl.textContent = "API 차단됨: " + err.message;
        stage.textContent = err.message;
      }
    }
    load();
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
      <div class="row">
        <button class="btn danger" id="btn-try" type="button">Try GET /demo/api/orders (Expect 403)</button>
        <a class="btn outline" href="/demo">← /demo로 돌아가기</a>
      </div>
      <pre id="out">버튼을 눌러 /demo 외부에서의 403 차단 결과를 확인하세요.</pre>
      <p class="muted" style="font-size:0.86rem;margin-top:0.85rem;">참고: 이 3중 경계는 타 사이트·타 페이지 XSS와 오작동 스크립트를 차단하기 위한 브라우저 방어선이며, 인증된 본인 토큰의 오남용은 서버의 스코프·Rate Limit·감사 로그로 최종 통제합니다.</p>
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
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (isRead && url.pathname === "/") {
      const lang = url.searchParams.get("lang") === "en" ? "en" : "ko";
      return new Response(request.method === "HEAD" ? null : renderHome(lang), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "same-origin" },
      });
    }

    if (isRead && (url.pathname === "/demo" || url.pathname === "/demo/")) {
      const lease = await issueDemoLease({ userId, secret, ttlSec: 300 });
      const cookie = `byo_demo_lease=1; Path=/demo; HttpOnly; ${isHttps ? "Secure; " : ""}SameSite=Strict; Max-Age=300`;
      return new Response(request.method === "HEAD" ? null : renderDemo(lease, userId), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Referrer-Policy": "same-origin",
          "Set-Cookie": cookie,
        },
      });
    }

    if (isRead && (url.pathname === "/blocked" || url.pathname === "/blocked/")) {
      return new Response(request.method === "HEAD" ? null : renderBlocked(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "same-origin" },
      });
    }

    if (isRead && (url.pathname === "/finance" || url.pathname === "/finance/")) {
      const lease = await issueDemoLease({ userId, allowedPath: "/finance", scopes: ["finance:read"], secret, ttlSec: 300 });
      const cookie = `byo_demo_lease=1; Path=/finance; HttpOnly; ${isHttps ? "Secure; " : ""}SameSite=Strict; Max-Age=300`;
      return new Response(request.method === "HEAD" ? null : renderFinancePage(lease, userId, SHARED_CSS), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Referrer-Policy": "same-origin",
          "Set-Cookie": cookie,
        },
      });
    }

    if (url.pathname.startsWith("/finance/api/")) {
      const subPath = url.pathname.slice("/finance/api/".length);
      const check = await verifyDemoRequest(request, { secret, expectedOrigin: origin, allowedPath: "/finance", requiredScope: "finance:read" });
      if (!check.ok) return jsonResponse({ ok: false, error: check.error }, check.status);

      if (request.method === "GET" && subPath === "catalog") {
        return jsonResponse({ ok: true, catalog: FINANCE_CATALOG });
      }
      if (request.method === "GET" && subPath === "presets") {
        return jsonResponse({ ok: true, presets: FINANCE_PRESETS });
      }
      if (request.method === "GET" && (subPath === "summary" || subPath === "bs" || subPath === "income")) {
        const params = validateFinanceParams(url.searchParams);
        if (!params.ok) return jsonResponse({ ok: false, error: params.error }, params.status);
        const result = await fetchFscFinance(subPath, { crno: params.crno, bizYear: params.bizYear, env });
        if (!result.ok) return jsonResponse({ ok: false, error: result.error }, result.status);
        return jsonResponse(result.payload, result.status);
      }
      return jsonResponse({ ok: false, error: "Unknown finance API endpoint" }, 404);
    }

    const userPageMatch = url.pathname.match(/^\/([a-z0-9][a-z0-9_-]{1,31})\/?$/i);
    const reserved = new Set(["demo", "blocked", "finance", "favicon.ico", "robots.txt"]);
    if (isRead && userPageMatch && !reserved.has(userPageMatch[1].toLowerCase())) {
      const username = userPageMatch[1].toLowerCase();
      const basePath = `/${username}`;
      const lease = await issueDemoLease({ userId: username, allowedPath: basePath, secret, ttlSec: 300 });
      const cookie = `byo_demo_lease=1; Path=${basePath}; HttpOnly; ${isHttps ? "Secure; " : ""}SameSite=Strict; Max-Age=300`;
      return new Response(request.method === "HEAD" ? null : renderDemo(lease, username, { basePath, defaultMode: "custom" }), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Referrer-Policy": "same-origin",
          "Set-Cookie": cookie,
        },
      });
    }

    const apiMatch = url.pathname.match(/^\/(demo|[a-z0-9][a-z0-9_-]{1,31})\/api\/(.*)$/i);
    if (apiMatch && apiMatch[1].toLowerCase() !== "blocked" && apiMatch[1].toLowerCase() !== "finance") {
      const scopeName = apiMatch[1].toLowerCase();
      const allowedPath = `/${scopeName}`;
      const subPath = apiMatch[2];
      const requiredScope = request.method === "POST" ? "orders:note" : "orders:read";
      const check = await verifyDemoRequest(request, { secret, expectedOrigin: origin, allowedPath, requiredScope });
      if (!check.ok) return jsonResponse({ ok: false, error: check.error }, check.status);

      if (request.method === "GET" && subPath === "catalog") {
        return jsonResponse({ ok: true, catalog: { ...CATALOG, allowedPage: allowedPath } });
      }
      if (request.method === "GET" && subPath === "orders") {
        return jsonResponse({ ok: true, user: check.payload.sub, scope: allowedPath, orders: DEFAULT_ORDERS });
      }
      const match = subPath.match(/^orders\/([^/]+)\/note$/);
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
