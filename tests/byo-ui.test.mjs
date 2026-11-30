import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { once } from "node:events";
if (!globalThis.crypto) globalThis.crypto = webcrypto;
import { createByoUiServer } from "../server/index.mjs";
import { issuePageLease } from "../server/lease.mjs";
import worker from "../worker.mjs";
import { fetchFscFinance } from "../finance.mjs";

async function startServer(t, opts = {}) {
  const ctx = createByoUiServer(opts);
  ctx.server.listen(0, "127.0.0.1");
  await once(ctx.server, "listening");
  t.after(() => new Promise((resolve) => ctx.server.close(resolve)));
  const { port } = ctx.server.address();
  return { ...ctx, origin: `http://127.0.0.1:${port}` };
}

test("/demo issues a page-scoped lease and allows /demo/api/orders", async (t) => {
  const { origin, sessionId } = await startServer(t);
  const pageRes = await fetch(`${origin}/demo`);
  assert.equal(pageRes.status, 200);
  const setCookie = pageRes.headers.get("set-cookie") || "";
  assert.match(setCookie, /Path=\/demo/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);

  const html = await pageRes.text();
  const lease = html.match(/data-lease="([^"]+)"/)?.[1];
  assert.ok(lease, "lease token should be embedded on /demo");

  const apiRes = await fetch(`${origin}/demo/api/orders`, {
    headers: {
      "Sec-Fetch-Site": "same-origin",
      Referer: `${origin}/demo`,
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

test("calling /demo/api/orders from /blocked is rejected with 403", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t);
  const lease = issuePageLease({ userId, allowedPath: "/demo", secret });

  const res = await fetch(`${origin}/demo/api/orders`, {
    headers: {
      "Sec-Fetch-Site": "same-origin",
      Referer: `${origin}/blocked`,
      Cookie: `byo_page_lease=${sessionId}`,
      "X-Page-Lease": lease,
    },
  });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.match(body.error, /\/demo/);
});

test("cross-site request is rejected with 403", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t);
  const lease = issuePageLease({ userId, allowedPath: "/demo", secret });

  const res = await fetch(`${origin}/demo/api/orders`, {
    headers: {
      "Sec-Fetch-Site": "cross-site",
      Referer: `${origin}/demo`,
      Cookie: `byo_page_lease=${sessionId}`,
      "X-Page-Lease": lease,
    },
  });
  assert.equal(res.status, 403);
});

test("expired, tampered, or missing lease tokens are rejected with 403", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t);
  const expired = issuePageLease({ userId, allowedPath: "/demo", secret, ttlSec: -10 });

  for (const token of ["", "tampered.signature", expired]) {
    const res = await fetch(`${origin}/demo/api/orders`, {
      headers: {
        "Sec-Fetch-Site": "same-origin",
        Referer: `${origin}/demo`,
        Cookie: `byo_page_lease=${sessionId}`,
        "X-Page-Lease": token,
      },
    });
    assert.equal(res.status, 403);
  }
});

test("POST /demo/api/orders/:id/note updates order and enforces rate limit", async (t) => {
  const { origin, secret, sessionId, userId } = await startServer(t, { rateLimitPerMin: 2 });
  const lease = issuePageLease({ userId, allowedPath: "/demo", secret });
  const headers = {
    "Content-Type": "application/json",
    "Sec-Fetch-Site": "same-origin",
    Referer: `${origin}/demo`,
    Cookie: `byo_page_lease=${sessionId}`,
    "X-Page-Lease": lease,
  };

  const r1 = await fetch(`${origin}/demo/api/orders/ORD-1001/note`, {
    method: "POST",
    headers,
    body: JSON.stringify({ note: "Priority shipment" }),
  });
  assert.equal(r1.status, 200);
  const b1 = await r1.json();
  assert.equal(b1.order.note, "Priority shipment");

  assert.equal((await fetch(`${origin}/demo/api/orders`, { headers })).status, 200);
  assert.equal((await fetch(`${origin}/demo/api/orders`, { headers })).status, 429);
});

test("Cloudflare Worker serves /, /demo, /blocked and enforces /demo API lease", async () => {
  const env = { BYO_UI_SECRET: "test-worker-secret" };
  const homeRes = await worker.fetch(new Request("https://byo-ui.io/"), env);
  assert.equal(homeRes.status, 200);

  const demoRes = await worker.fetch(new Request("https://byo-ui.io/demo"), env);
  assert.equal(demoRes.status, 200);
  assert.match(demoRes.headers.get("set-cookie") || "", /Path=\/demo; HttpOnly; Secure; SameSite=Strict/);
  const html = await demoRes.text();
  const lease = html.match(/data-lease="([^"]+)"/)?.[1];
  assert.ok(lease);

  const okApi = await worker.fetch(
    new Request("https://byo-ui.io/demo/api/orders", {
      headers: {
        "Sec-Fetch-Site": "same-origin",
        Referer: "https://byo-ui.io/demo",
        Cookie: "byo_demo_lease=1",
        "X-Page-Lease": lease,
      },
    }),
    env
  );
  assert.equal(okApi.status, 200);

  const blockedApi = await worker.fetch(
    new Request("https://byo-ui.io/demo/api/orders", {
      headers: {
        "Sec-Fetch-Site": "same-origin",
        Referer: "https://byo-ui.io/blocked",
        Cookie: "byo_demo_lease=1",
        "X-Page-Lease": lease,
      },
    }),
    env
  );
  assert.equal(blockedApi.status, 403);
});

test("Personal workspace /{user-name} scopes cookie and API strictly to that user path", async () => {
  const env = { BYO_UI_SECRET: "test-worker-secret" };
  const pageRes = await worker.fetch(new Request("https://byo-ui.io/shaul"), env);
  assert.equal(pageRes.status, 200);
  assert.match(pageRes.headers.get("set-cookie") || "", /Path=\/shaul; HttpOnly; Secure; SameSite=Strict/);
  const html = await pageRes.text();
  const lease = html.match(/data-lease="([^"]+)"/)?.[1];
  assert.ok(lease);

  const okApi = await worker.fetch(
    new Request("https://byo-ui.io/shaul/api/orders", {
      headers: {
        "Sec-Fetch-Site": "same-origin",
        Referer: "https://byo-ui.io/shaul",
        Cookie: "byo_demo_lease=1",
        "X-Page-Lease": lease,
      },
    }),
    env
  );
  assert.equal(okApi.status, 200);
  const okBody = await okApi.json();
  assert.equal(okBody.user, "shaul");
  assert.equal(okBody.scope, "/shaul");

  const crossUserApi = await worker.fetch(
    new Request("https://byo-ui.io/shaul/api/orders", {
      headers: {
        "Sec-Fetch-Site": "same-origin",
        Referer: "https://byo-ui.io/kim",
        Cookie: "byo_demo_lease=1",
        "X-Page-Lease": lease,
      },
    }),
    env
  );
  assert.equal(crossUserApi.status, 403);
});

test("Public Finance example (/finance) enforces path-scoped lease, validates params, and isolates from /demo", async () => {
  const env = { BYO_UI_SECRET: "test-worker-secret" };
  const pageRes = await worker.fetch(new Request("https://byo-ui.io/finance"), env);
  assert.equal(pageRes.status, 200);
  assert.match(pageRes.headers.get("set-cookie") || "", /Path=\/finance; HttpOnly; Secure; SameSite=Strict/);
  const html = await pageRes.text();
  const finLease = html.match(/data-lease="([^"]+)"/)?.[1];
  assert.ok(finLease);

  const finHeaders = {
    "Sec-Fetch-Site": "same-origin",
    Referer: "https://byo-ui.io/finance",
    Cookie: "byo_demo_lease=1",
    "X-Page-Lease": finLease,
  };

  // Sample mode works without secret key
  const summaryRes = await worker.fetch(
    new Request("https://byo-ui.io/finance/api/summary?crno=1301110006246&bizYear=2024", { headers: finHeaders }),
    env
  );
  assert.equal(summaryRes.status, 200);
  const summaryBody = await summaryRes.json();
  assert.equal(summaryBody.ok, true);
  assert.equal(summaryBody.mode, "sample");
  assert.equal(summaryBody.items.length, 1);

  const bsRes = await worker.fetch(
    new Request("https://byo-ui.io/finance/api/bs?crno=1301110006246&bizYear=2024", { headers: finHeaders }),
    env
  );
  assert.equal(bsRes.status, 200);
  const bsBody = await bsRes.json();
  assert.ok(bsBody.items[0].pvtrAcitAmt, "bs item should expose V2 pvtrAcitAmt field");
  assert.match(html, /pvtrAcitAmt/);

  // Invalid or explicitly empty crno / bizYear rejected with 400
  for (const query of ["crno=abc&bizYear=2024", "crno=&bizYear=2024", "crno=1301110006246&bizYear="]) {
    const badParamRes = await worker.fetch(
      new Request(`https://byo-ui.io/finance/api/summary?${query}`, { headers: finHeaders }),
      env
    );
    assert.equal(badParamRes.status, 400);
  }

  // Cross-route isolation: /finance lease cannot call /demo/api/orders
  const crossRouteRes = await worker.fetch(
    new Request("https://byo-ui.io/demo/api/orders", {
      headers: { ...finHeaders, Referer: "https://byo-ui.io/demo" },
    }),
    env
  );
  assert.equal(crossRouteRes.status, 403);

  // Synthetic upstream live proxy test (no real network call)
  const liveMock = await fetchFscFinance("summary", {
    crno: "1301110006246",
    bizYear: "2024",
    env: { DATA_GO_KR_SERVICE_KEY: "synthetic-test-key" },
    fetchImpl: async (url) => {
      assert.match(url, /GetFinaStatInfoService_V2\/getSummFinaStat_V2/);
      assert.match(url, /serviceKey=synthetic-test-key/);
      return new Response(
        JSON.stringify({
          response: {
            header: { resultCode: "00", resultMsg: "NORMAL SERVICE." },
            body: { totalCount: 1, items: { item: [{ crno: "1301110006246", bizYear: "2024", enpSaleAmt: "1000" }] } },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });
  assert.equal(liveMock.ok, true);
  assert.equal(liveMock.payload.mode, "live");
  assert.equal(liveMock.payload.items[0].enpSaleAmt, "1000");
});
