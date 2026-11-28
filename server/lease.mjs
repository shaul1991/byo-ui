import { createHmac, timingSafeEqual } from "node:crypto";

export function issuePageLease({ userId, allowedPath, scopes = ["orders:read", "orders:note"], secret, ttlSec = 300, nowSec = Math.floor(Date.now() / 1000) }) {
  const payload = {
    sub: userId,
    path: allowedPath,
    scopes,
    iat: nowSec,
    exp: nowSec + ttlSec,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function parseCookies(header = "") {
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

export function verifyPageLease({
  headers,
  secret,
  expectedOrigin,
  allowedPath = "/my-page",
  requiredScope,
  expectedCookieName = "byo_page_lease",
  expectedSessionId,
  nowSec = Math.floor(Date.now() / 1000),
}) {
  const fetchSite = headers["sec-fetch-site"];
  if (fetchSite && fetchSite !== "same-origin") {
    return { ok: false, status: 403, error: `Cross-origin request blocked (Sec-Fetch-Site: ${fetchSite})` };
  }

  const referer = String(headers.referer || "");
  const allowedPrefix = `${expectedOrigin}${allowedPath}`;
  if (referer !== allowedPrefix && !referer.startsWith(`${allowedPrefix}/`) && !referer.startsWith(`${allowedPrefix}?`)) {
    return { ok: false, status: 403, error: `Request must originate from ${allowedPath}` };
  }

  const cookies = parseCookies(headers.cookie);
  if (expectedSessionId && cookies[expectedCookieName] !== expectedSessionId) {
    return { ok: false, status: 403, error: `Missing or invalid path-scoped cookie (${expectedCookieName})` };
  }

  const token = String(headers["x-page-lease"] || "");
  const [body, sig] = token.split(".");
  if (!body || !sig) {
    return { ok: false, status: 403, error: "Missing X-Page-Lease token" };
  }

  const expectedSig = createHmac("sha256", secret).update(body).digest("base64url");
  if (sig.length !== expectedSig.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return { ok: false, status: 403, error: "Invalid page lease signature" };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { ok: false, status: 403, error: "Malformed page lease payload" };
  }

  if (payload.path !== allowedPath) {
    return { ok: false, status: 403, error: `Lease path mismatch (${payload.path})` };
  }
  if (!Number.isFinite(payload.exp) || payload.exp < nowSec) {
    return { ok: false, status: 403, error: "Page lease expired" };
  }
  if (requiredScope && (!Array.isArray(payload.scopes) || !payload.scopes.includes(requiredScope))) {
    return { ok: false, status: 403, error: `Missing required scope: ${requiredScope}` };
  }

  return { ok: true, payload };
}
