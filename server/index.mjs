import http from "node:http";
import { randomBytes } from "node:crypto";
import { issuePageLease, verifyPageLease } from "./lease.mjs";

const CATALOG = {
  name: "BYO-UI Demo Corporate API",
  allowedPage: "/my-page",
  auth: {
    header: "X-Page-Lease",
    note: "Read from document.getElementById('byo-ui-root').dataset.lease on /my-page",
  },
  endpoints: [
    { method: "GET", path: "/my-page/api/catalog", scope: "orders:read", description: "Machine-readable API catalog" },
    { method: "GET", path: "/my-page/api/orders", scope: "orders:read", description: "List sample orders with stock status" },
    { method: "POST", path: "/my-page/api/orders/:id/note", scope: "orders:note", body: { note: "string" }, description: "Attach an internal ops note" },
  ],
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(data, null, 2));
}

function readJsonBody(req, maxBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

export function createByoUiServer({
  secret = process.env.BYO_UI_SECRET || randomBytes(32).toString("hex"),
  sessionId = "demo-session-" + randomBytes(8).toString("hex"),
  userId = "demo-user@company.internal",
  rateLimitPerMin = 60,
  ttlSec = 300,
} = {}) {
  const orders = [
    { id: "ORD-1001", customer: "Hanbit Cloud", status: "pending", stock: 14, note: "" },
    { id: "ORD-1002", customer: "Seoul Infra", status: "delayed", stock: 0, note: "Waiting restock" },
    { id: "ORD-1003", customer: "K8s Lab", status: "ready", stock: 42, note: "" },
  ];
  const auditLog = [];
  const hits = new Map();

  function checkRateLimit(sub) {
    const bucket = Math.floor(Date.now() / 60_000);
    const key = `${sub}:${bucket}`;
    const count = (hits.get(key) || 0) + 1;
    hits.set(key, count);
    return count <= rateLimitPerMin;
  }

  const server = http.createServer(async (req, res) => {
    const host = req.headers.host || "localhost:3100";
    const origin = `http://${host}`;
    const url = new URL(req.url || "/", origin);

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(302, { Location: "/my-page" });
      res.end();
      return;
    }

    if (req.method === "GET" && url.pathname === "/my-page") {
      const lease = issuePageLease({ userId, allowedPath: "/my-page", secret, ttlSec });
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Referrer-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
        "Set-Cookie": `byo_page_lease=${sessionId}; Path=/my-page; HttpOnly; SameSite=Strict; Max-Age=${ttlSec}`,
      });
      res.end(`<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BYO-UI Blank Canvas (/my-page)</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 52rem; margin: 2rem auto; padding: 0 1rem; color: #162421; background: #f8faf9; }
    .box { background: #fff; border: 1px solid #d4dfda; border-radius: 10px; padding: 1.25rem; margin-top: 1rem; }
    code { background: #eef4f1; padding: 0.15rem 0.35rem; border-radius: 4px; }
  </style>
</head>
<body>
  <h1>BYO-UI Blank Canvas (<code>/my-page</code>)</h1>
  <p>This page holds a short-lived page-scoped API lease. Load the Chrome Extension in <code>extension/</code> to mount your own UI into <code>#byo-ui-root</code>.</p>
  <p><a href="/other-page">Test blocked page (/other-page)</a></p>
  <main id="byo-ui-root" class="box" data-lease="${lease}" data-user="${userId}">
    <p>Waiting for your BYO-UI Chrome Extension... (Open <code>chrome://extensions</code> → Load unpacked → select <code>extension/</code>)</p>
  </main>
</body>
</html>`);
      return;
    }

    if (req.method === "GET" && url.pathname === "/other-page") {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Referrer-Policy": "same-origin",
      });
      res.end(`<!doctype html>
<html lang="ko">
<head><meta charset="utf-8" /><title>Other Page (/other-page)</title></head>
<body>
  <h1>Other Page (<code>/other-page</code>)</h1>
  <p>This page has NO <code>/my-page</code> lease token and NO <code>Path=/my-page</code> cookie. Calling <code>/my-page/api/orders</code> from here returns <code>403 Forbidden</code>.</p>
  <button id="try-call">Try calling /my-page/api/orders</button>
  <pre id="out"></pre>
  <script>
    document.getElementById("try-call").onclick = async () => {
      const res = await fetch("/my-page/api/orders");
      document.getElementById("out").textContent = res.status + " " + await res.text();
    };
  </script>
</body>
</html>`);
      return;
    }

    if (url.pathname.startsWith("/my-page/api/")) {
      const requiredScope = req.method === "POST" ? "orders:note" : "orders:read";
      const check = verifyPageLease({
        headers: req.headers,
        secret,
        expectedOrigin: origin,
        allowedPath: "/my-page",
        requiredScope,
        expectedSessionId: sessionId,
      });
      if (!check.ok) {
        sendJson(res, check.status, { ok: false, error: check.error });
        return;
      }
      if (!checkRateLimit(check.payload.sub)) {
        sendJson(res, 429, { ok: false, error: "Rate limit exceeded" });
        return;
      }

      auditLog.push({
        at: new Date().toISOString(),
        user: check.payload.sub,
        method: req.method,
        path: url.pathname,
      });

      if (req.method === "GET" && url.pathname === "/my-page/api/catalog") {
        sendJson(res, 200, { ok: true, catalog: CATALOG });
        return;
      }

      if (req.method === "GET" && url.pathname === "/my-page/api/orders") {
        sendJson(res, 200, { ok: true, user: check.payload.sub, orders, auditCount: auditLog.length });
        return;
      }

      const noteMatch = url.pathname.match(/^\/my-page\/api\/orders\/([^/]+)\/note$/);
      if (req.method === "POST" && noteMatch) {
        try {
          const body = await readJsonBody(req);
          const order = orders.find((o) => o.id === decodeURIComponent(noteMatch[1]));
          if (!order) return sendJson(res, 404, { ok: false, error: "Order not found" });
          order.note = String(body.note ?? "").slice(0, 200);
          return sendJson(res, 200, { ok: true, order });
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
      }

      sendJson(res, 404, { ok: false, error: "Unknown API endpoint" });
      return;
    }

    sendJson(res, 404, { ok: false, error: "Not found" });
  });

  return { server, secret, sessionId, userId, auditLog };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 3100);
  const { server } = createByoUiServer();
  server.listen(port, "127.0.0.1", () => {
    console.log(`BYO-UI server running at http://localhost:${port}/my-page`);
  });
}
