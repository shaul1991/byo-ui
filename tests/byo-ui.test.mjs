import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createByoUiServer } from "../server/index.mjs";
import { issuePageLease } from "../server/lease.mjs";

async function startServer(t, opts = {}) {
  const ctx = createByoUiServer(opts);
  ctx.server.listen(0, "127.0.0.1");
  await once(ctx.server, "listening");
  t.after(() => new Promise((resolve) => ctx.server.close(resolve)));
  const { port } = ctx.server.address();
  return { ...ctx, origin: `http://127.0.0.1:${port}` };
}

test("/my-page issues a page-scoped lease and allows /my-page/api/orders", async (t) => {
  const { origin, sessionId } = await startServer(t);
  const pageRes = await fetch(`${origin}/my-page`);
  assert.equal(pageRes.status, 200);
  const setCookie = pageRes.headers.get("set-cookie") || "";
  assert.match(setCookie, /Path=\/my-page/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);

  const html = await pageRes.text();
  const lease = html.match(/data-lease="([^"]+)"/)?.[1];
  assert.ok(lease, "lease token should be embedded on /my-page");

  const apiRes = await fetch(`${origin}/my-page/api/orders`, {
    headers: {
      "Sec-Fetch-Site": "same-origin",
      Referer: `${origin}/my-page`,
      Cookie: `byo_page_lease=${sessionId}`,
      "X-Page-Lease": lease,
    },
  });
  assert.equal(apiRes.status, 200);
  const body = await apiRes.json();
  assert.equal(body.ok, true);
  assert.equal(body.orders.length, 3);
  assert.equal(body.auditCount, 1);
});

test("calling /my-page/api/orders from /other-page is rejected with 403", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t);
  const lease = issuePageLease({ userId, allowedPath: "/my-page", secret });

  const res = await fetch(`${origin}/my-page/api/orders`, {
    headers: {
      "Sec-Fetch-Site": "same-origin",
      Referer: `${origin}/other-page`,
      Cookie: `byo_page_lease=${sessionId}`,
      "X-Page-Lease": lease,
    },
  });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.match(body.error, /\/my-page/);
});

test("cross-site request is rejected with 403", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t);
  const lease = issuePageLease({ userId, allowedPath: "/my-page", secret });

  const res = await fetch(`${origin}/my-page/api/orders`, {
    headers: {
      "Sec-Fetch-Site": "cross-site",
      Referer: `${origin}/my-page`,
      Cookie: `byo_page_lease=${sessionId}`,
      "X-Page-Lease": lease,
    },
  });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.match(body.error, /Cross-origin/);
});

test("expired, tampered, or missing lease tokens are rejected with 403", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t);
  const expired = issuePageLease({ userId, allowedPath: "/my-page", secret, ttlSec: -10 });

  for (const token of ["", "tampered.signature", expired]) {
    const res = await fetch(`${origin}/my-page/api/orders`, {
      headers: {
        "Sec-Fetch-Site": "same-origin",
        Referer: `${origin}/my-page`,
        Cookie: `byo_page_lease=${sessionId}`,
        "X-Page-Lease": token,
      },
    });
    assert.equal(res.status, 403);
  }
});

test("POST /my-page/api/orders/:id/note updates order and enforces rate limit", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t, { rateLimitPerMin: 2 });
  const lease = issuePageLease({ userId, allowedPath: "/my-page", secret });
  const headers = {
    "Content-Type": "application/json",
    "Sec-Fetch-Site": "same-origin",
    Referer: `${origin}/my-page`,
    Cookie: `byo_page_lease=${sessionId}`,
    "X-Page-Lease": lease,
  };

  const r1 = await fetch(`${origin}/my-page/api/orders/ORD-1001/note`, {
    method: "POST",
    headers,
    body: JSON.stringify({ note: "Priority shipment" }),
  });
  assert.equal(r1.status, 200);
  const b1 = await r1.json();
  assert.equal(b1.order.note, "Priority shipment");

  const r2 = await fetch(`${origin}/my-page/api/orders`, { headers });
  assert.equal(r2.status, 200);

  const r3 = await fetch(`${origin}/my-page/api/orders`, { headers });
  assert.equal(r3.status, 429);
});
