const FSC_BASE_URL = "https://apis.data.go.kr/1160100/service/GetFinaStatInfoService_V2";

const OP_MAP = {
  summary: "/getSummFinaStat_V2",
  bs: "/getBs_V2",
  income: "/getIncoStat_V2",
};

export const FINANCE_PRESETS = [
  { name: "삼성전자", nameEn: "Samsung Electronics", crno: "1301110006246", defaultYear: "2024" },
  { name: "네이버", nameEn: "NAVER", crno: "1311110002495", defaultYear: "2024" },
  { name: "카카오", nameEn: "Kakao", crno: "1101111129497", defaultYear: "2024" },
  { name: "현대자동차", nameEn: "Hyundai Motor", crno: "1101110002959", defaultYear: "2024" },
  { name: "SK하이닉스", nameEn: "SK hynix", crno: "1345110000838", defaultYear: "2024" },
];

export const FINANCE_CATALOG = {
  name: "BYO-UI Public Finance Proxy API (금융위원회 기업 재무정보 V2)",
  allowedPage: "/finance",
  source: "https://www.data.go.kr/data/15043459/openapi.do",
  auth: {
    header: "X-Page-Lease",
    note: "Read from document.getElementById('byo-ui-root').dataset.lease on /finance. Upstream serviceKey is isolated on the server.",
  },
  endpoints: [
    { method: "GET", path: "/finance/api/catalog", scope: "finance:read", description: "Machine-readable API catalog for AI prompts" },
    { method: "GET", path: "/finance/api/presets", scope: "finance:read", description: "Sample listed Korean companies with 13-digit corporate registration numbers (crno)" },
    { method: "GET", path: "/finance/api/summary?crno=1301110006246&bizYear=2024", scope: "finance:read", description: "Summary financial statement (요약재무제표조회: 매출액, 영업이익, 순이익, 총자산, 총부채, 자본총계)" },
    { method: "GET", path: "/finance/api/bs?crno=1301110006246&bizYear=2024", scope: "finance:read", description: "Balance sheet items (재무상태표조회: 계정과목별 자산·부채·자본)" },
    { method: "GET", path: "/finance/api/income?crno=1301110006246&bizYear=2024", scope: "finance:read", description: "Income statement items (손익계산서조회: 계정과목별 매출·비용·이익)" },
  ],
};

function getSampleData(kind, crno, bizYear) {
  const preset = FINANCE_PRESETS.find((p) => p.crno === crno);
  const label = preset ? preset.name : `법인(${crno})`;
  if (kind === "summary") {
    return [
      {
        basDt: `${bizYear}1231`,
        crno,
        bizYear,
        fnclDcd: "110",
        fnclDcdNm: "연결요약재무제표(샘플)",
        enpSaleAmt: "300870903000000",
        enpBzopPft: "32725961000000",
        iclsPalClcAmt: "36148752000000",
        enpCrtmNpf: "34451351000000",
        enpTastAmt: "514531948000000",
        enpTdbtAmt: "112339878000000",
        enpTcptAmt: "402192070000000",
        enpCptlAmt: "897514000000",
        fnclDebtRto: "27.93",
        _companyHint: label,
      },
    ];
  }
  if (kind === "bs") {
    return [
      { crno, bizYear, fnclDcdNm: "연결재무상태표(샘플)", acitNm: "유동자산", crtmAcitAmt: "227062266000000", frmtrmAcitAmt: "195936557000000" },
      { crno, bizYear, fnclDcdNm: "연결재무상태표(샘플)", acitNm: "비유동자산", crtmAcitAmt: "287469682000000", frmtrmAcitAmt: "259969423000000" },
      { crno, bizYear, fnclDcdNm: "연결재무상태표(샘플)", acitNm: "자산총계", crtmAcitAmt: "514531948000000", frmtrmAcitAmt: "455905980000000" },
      { crno, bizYear, fnclDcdNm: "연결재무상태표(샘플)", acitNm: "유동부채", crtmAcitAmt: "93326299000000", frmtrmAcitAmt: "75719452000000" },
      { crno, bizYear, fnclDcdNm: "연결재무상태표(샘플)", acitNm: "비유동부채", crtmAcitAmt: "19013579000000", frmtrmAcitAmt: "16508663000000" },
      { crno, bizYear, fnclDcdNm: "연결재무상태표(샘플)", acitNm: "부채총계", crtmAcitAmt: "112339878000000", frmtrmAcitAmt: "92228115000000" },
      { crno, bizYear, fnclDcdNm: "연결재무상태표(샘플)", acitNm: "자본총계", crtmAcitAmt: "402192070000000", frmtrmAcitAmt: "363677865000000" },
    ];
  }
  return [
    { crno, bizYear, fnclDcdNm: "연결손익계산서(샘플)", acitNm: "매출액", crtmAcitAmt: "300870903000000", frmtrmAcitAmt: "258935494000000" },
    { crno, bizYear, fnclDcdNm: "연결손익계산서(샘플)", acitNm: "매출원가", crtmAcitAmt: "186562268000000", frmtrmAcitAmt: "180388580000000" },
    { crno, bizYear, fnclDcdNm: "연결손익계산서(샘플)", acitNm: "매출총이익", crtmAcitAmt: "114308635000000", frmtrmAcitAmt: "78546914000000" },
    { crno, bizYear, fnclDcdNm: "연결손익계산서(샘플)", acitNm: "판매비와관리비", crtmAcitAmt: "81582674000000", frmtrmAcitAmt: "71979938000000" },
    { crno, bizYear, fnclDcdNm: "연결손익계산서(샘플)", acitNm: "영업이익", crtmAcitAmt: "32725961000000", frmtrmAcitAmt: "6566976000000" },
    { crno, bizYear, fnclDcdNm: "연결손익계산서(샘플)", acitNm: "당기순이익", crtmAcitAmt: "34451351000000", frmtrmAcitAmt: "15487100000000" },
  ];
}

export function validateFinanceParams(searchParams) {
  const crno = (searchParams.has("crno") ? searchParams.get("crno") : FINANCE_PRESETS[0].crno).trim();
  const bizYear = (searchParams.has("bizYear") ? searchParams.get("bizYear") : "2024").trim();
  if (!/^\d{13}$/.test(crno)) {
    return { ok: false, status: 400, error: "Invalid crno: must be a 13-digit corporate registration number" };
  }
  if (!/^20\d{2}$/.test(bizYear)) {
    return { ok: false, status: 400, error: "Invalid bizYear: must be a 4-digit year (2000-2099)" };
  }
  return { ok: true, crno, bizYear };
}

export async function fetchFscFinance(kind, { crno, bizYear, env = {}, fetchImpl = fetch }) {
  const opPath = OP_MAP[kind];
  if (!opPath) return { ok: false, status: 404, error: "Unknown finance operation" };

  const serviceKey = (env.DATA_GO_KR_SERVICE_KEY || "").trim();
  if (!serviceKey) {
    return {
      ok: true,
      status: 200,
      payload: {
        ok: true,
        mode: "sample",
        notice: "DATA_GO_KR_SERVICE_KEY is not configured; returning schema-compatible sample data.",
        operation: kind,
        crno,
        bizYear,
        items: getSampleData(kind, crno, bizYear),
      },
    };
  }

  // Normalize cache key without exposing the secret key
  const cacheUrl = `https://cache.byo-ui.io/finance/${kind}?crno=${crno}&bizYear=${bizYear}`;
  const cfCache = typeof caches !== "undefined" && caches?.default ? caches.default : null;
  if (cfCache) {
    const cached = await cfCache.match(cacheUrl);
    if (cached) {
      const data = await cached.json();
      return { ok: true, status: 200, payload: { ...data, cached: true } };
    }
  }

  const encodedKey = serviceKey.includes("%") ? serviceKey : encodeURIComponent(serviceKey);
  const upstreamUrl = `${FSC_BASE_URL}${opPath}?serviceKey=${encodedKey}&numOfRows=50&pageNo=1&resultType=json&crno=${crno}&bizYear=${bizYear}`;

  let res;
  try {
    res = await fetchImpl(upstreamUrl, {
      headers: { Accept: "application/json" },
    });
  } catch {
    return { ok: false, status: 502, error: "Failed to reach upstream data.go.kr API" };
  }

  if (!res.ok) {
    return { ok: false, status: 502, error: `Upstream data.go.kr returned HTTP ${res.status}` };
  }

  let json;
  try {
    json = await res.json();
  } catch {
    return { ok: false, status: 502, error: "Upstream data.go.kr returned non-JSON response (key may still be propagating)" };
  }

  const header = json?.response?.header;
  if (header && header.resultCode && header.resultCode !== "00") {
    return { ok: false, status: 502, error: `Upstream API error (${header.resultCode}): ${header.resultMsg || "Unknown"}` };
  }

  const rawItems = json?.response?.body?.items?.item;
  const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];

  const payload = {
    ok: true,
    mode: "live",
    cached: false,
    operation: kind,
    crno,
    bizYear,
    totalCount: json?.response?.body?.totalCount ?? items.length,
    items,
  };

  if (cfCache && items.length > 0) {
    try {
      await cfCache.put(
        cacheUrl,
        new Response(JSON.stringify(payload), {
          headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=21600" },
        }),
      );
    } catch {
      // Ignore cache write errors
    }
  }

  return { ok: true, status: 200, payload };
}

export function renderFinancePage(lease, userId, sharedCss) {
  const presetsJson = JSON.stringify(FINANCE_PRESETS);
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BYO-UI Public Finance Example (/finance)</title>
  <meta name="description" content="금융위원회 기업 재무정보 공공API(요약재무제표·재무상태표·손익계산서)를 서버 프록시로 안전하게 보호하고, 투자자·구직자·재무담당자·AI 커스텀 UI로 조합해 보는 BYO-UI 실전 예제입니다." />
  <style>${sharedCss}
    .controls { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.75rem 0; }
    .controls select, .controls input { padding: 0.48rem 0.65rem; border: 1px solid var(--line); border-radius: 8px; font-size: 0.92rem; background: #fff; color: var(--ink); }
    .mode-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.75rem 0 0.4rem; }
    .mode-btn { padding: 0.5rem 0.9rem; border-radius: 8px; border: 1px solid var(--line); background: #fff; color: var(--ink); font-weight: 700; cursor: pointer; font-size: 0.9rem; }
    .mode-btn.active { background: var(--accent); color: #fff; border-color: var(--accent); }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.75rem; margin: 0.9rem 0; }
    .kpi { border: 1px solid var(--line); border-radius: 10px; padding: 0.9rem; background: #fbfdfc; }
    .kpi .label { font-size: 0.82rem; color: var(--muted); }
    .kpi .val { font-size: 1.3rem; font-weight: 800; margin-top: 0.25rem; }
    .badge { display: inline-block; padding: 0.15rem 0.5rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .badge.live { background: #dff5eb; color: #0b6b52; }
    .badge.sample { background: #fef3c7; color: #92400e; }
    .badge.ok { background: #dff5eb; color: #0b6b52; }
    .badge.warn { background: #fef3c7; color: #92400e; }
    .badge.bad { background: #fde8e8; color: #a12b2b; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; margin-top: 0.6rem; }
    th, td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--line); }
    th { background: #f3f7f5; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    textarea.code { width: 100%; min-height: 220px; font: 0.82rem/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; padding: 0.75rem; border-radius: 8px; border: 1px solid var(--line); background: #10201c; color: #dff5eb; }
    iframe.sandbox-frame { width: 100%; min-height: 360px; border: 1px solid var(--line); border-radius: 10px; background: #fff; margin-top: 0.75rem; }
  </style>
</head>
<body>
  <header><div class="wrap">
    <a class="brand" href="/">byo-ui.io</a>
    <nav>
      <a href="/demo">Live Demo (/demo)</a>
      <a href="/finance">Finance API (/finance)</a>
      <a href="/blocked">Blocked (/blocked)</a>
      <a href="https://github.com/shaul1991/byo-ui">GitHub</a>
    </nav>
  </div></header>
  <main class="wrap">
    <h1>금융위원회 기업 재무정보 × BYO-UI (<code>/finance</code>)</h1>
    <p class="muted">공공데이터포털(<code>data.go.kr/data/15043459</code>) 인증키는 서버(Cloudflare Worker Secret)에만 격리됩니다. 브라우저는 <code>X-Page-Lease</code> + <code>Path=/finance</code> 쿠키로 프록시 API 3종만 호출하고, 목적에 맞게 화면만 자유롭게 갈아끼웁니다.</p>

    <section class="card">
      <div class="controls">
        <label>대표 기업:
          <select id="preset-select"></select>
        </label>
        <label>법인등록번호:
          <input id="crno-input" value="1301110006246" maxlength="13" size="15" />
        </label>
        <label>사업연도:
          <select id="year-select">
            <option value="2024" selected>2024</option>
            <option value="2023">2023</option>
            <option value="2022">2022</option>
          </select>
        </label>
        <button class="btn" id="btn-fetch" type="button">재무제표 조회</button>
        <button class="btn outline" id="btn-copy-prompt" type="button">AI 프롬프트 복사</button>
      </div>
      <div class="mode-bar">
        <button class="mode-btn active" data-mode="investor" type="button">1. 투자자 KPI 뷰</button>
        <button class="mode-btn" data-mode="jobseeker" type="button">2. 이직·구직자 건전성 체크</button>
        <button class="mode-btn" data-mode="accounting" type="button">3. 재무·회계 계정과목 표</button>
        <button class="mode-btn" data-mode="custom" type="button">4. AI 커스텀 캔버스 (Sandbox)</button>
      </div>
      <p id="fin-status" class="muted" style="font-size:0.88rem;margin:0.25rem 0 0;">Loading /finance/api/summary with X-Page-Lease...</p>
    </section>

    <div id="byo-ui-root" class="card" data-lease="${lease}" data-user="${userId}" data-base="/finance"></div>
  </main>

  <script>
    const PRESETS = ${presetsJson};
    const root = document.getElementById("byo-ui-root");
    const statusEl = document.getElementById("fin-status");
    const presetSel = document.getElementById("preset-select");
    const crnoInput = document.getElementById("crno-input");
    const yearSel = document.getElementById("year-select");
    const lease = root.dataset.lease;

    PRESETS.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.crno;
      opt.textContent = p.name + " (" + p.crno + ")";
      presetSel.appendChild(opt);
    });
    presetSel.onchange = () => {
      crnoInput.value = presetSel.value;
      loadAll();
    };

    let currentMode = "investor";
    let state = { summary: null, bs: null, income: null, mode: "sample", cached: false };

    const DEFAULT_CUSTOM_UI = \`<!doctype html>
<html>
<head><meta charset="utf-8" /><style>
  body { font-family: system-ui, sans-serif; margin: 16px; color: #162421; }
  .card { border: 1px solid #d4dfda; border-radius: 10px; padding: 14px; background: #f8fbf9; }
  h3 { margin: 0 0 8px; }
  .row { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 8px; }
  .pill { background: #fff; border: 1px solid #d4dfda; border-radius: 8px; padding: 8px 12px; }
</style></head>
<body>
  <div class="card">
    <h3>내 커스텀 재무 스크리너 (Sandbox)</h3>
    <div id="out">window.byoApi("finance.summary") 호출 중...</div>
  </div>
  <script>
    (async () => {
      const res = await window.byoApi("finance.summary", {});
      const item = (res.items && res.items[0]) || null;
      if (!item) { document.getElementById("out").textContent = "데이터가 없습니다."; return; }
      const sale = Number(item.enpSaleAmt || 0);
      const op = Number(item.enpBzopPft || 0);
      const margin = sale > 0 ? ((op / sale) * 100).toFixed(1) : "0.0";
      const debt = Number(item.fnclDebtRto || 0).toFixed(1);
      document.getElementById("out").innerHTML =
        "<p><strong>" + (item.fnclDcdNm || "요약재무제표") + "</strong> (" + item.bizYear + ")</p>" +
        "<div class='row'>" +
        "<div class='pill'>영업이익률: <strong>" + margin + "%</strong></div>" +
        "<div class='pill'>부채비율: <strong>" + debt + "%</strong></div>" +
        "<div class='pill'>판정: <strong>" + (Number(margin) >= 10 && Number(debt) <= 200 ? "통과 ✅" : "주의 ⚠️") + "</strong></div>" +
        "</div>";
    })();
  <\\/script>
</body>
</html>\`;

    function esc(s) {
      return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function fmtKRW(v) {
      const n = Number(v || 0);
      if (!Number.isFinite(n) || n === 0) return "-";
      const abs = Math.abs(n);
      if (abs >= 1e12) return (n / 1e12).toFixed(2) + "조원";
      if (abs >= 1e8) return Math.round(n / 1e8).toLocaleString("ko-KR") + "억원";
      return n.toLocaleString("ko-KR") + "원";
    }

    async function callFinanceApi(kind, params = {}) {
      const crno = (params.crno || crnoInput.value || "").trim();
      const bizYear = (params.bizYear || yearSel.value || "2024").trim();
      const res = await fetch("/finance/api/" + kind + "?crno=" + encodeURIComponent(crno) + "&bizYear=" + encodeURIComponent(bizYear), {
        headers: { "X-Page-Lease": lease },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
      return data;
    }

    function pickBestSummary(items) {
      if (!Array.isArray(items) || !items.length) return null;
      return items.find((i) => String(i.fnclDcdNm || "").includes("연결")) || items[0];
    }

    function render() {
      const summary = pickBestSummary(state.summary?.items);
      if (currentMode === "custom") {
        const storageKey = "byo_finance_custom_ui_v1";
        const saved = localStorage.getItem(storageKey) || DEFAULT_CUSTOM_UI;
        root.innerHTML =
          "<h2>4. AI 커스텀 재무 캔버스 (<code>iframe sandbox</code> + <code>CSP connect-src 'none'</code>)</h2>" +
          "<p class='muted' style='font-size:0.88rem;'>AI가 만든 HTML/CSS/JS를 붙여넣고 실행하면, 외부 통신이 차단된 샌드박스 안에서 <code>window.byoApi('finance.summary' | 'finance.bs' | 'finance.income')</code>로 실제 공공데이터 프록시만 호출합니다.</p>" +
          "<textarea class='code' id='custom-code'></textarea>" +
          "<div class='row' style='margin-top:0.6rem;'><button class='btn' id='btn-run-custom' type='button'>저장 &amp; 샌드박스 실행</button><button class='btn outline' id='btn-reset-custom' type='button'>기본 예제 복원</button></div>" +
          "<iframe id='fin-sandbox' class='sandbox-frame' sandbox='allow-scripts allow-modals'></iframe>";
        const ta = document.getElementById("custom-code");
        ta.value = saved;
        const mountSandbox = (code) => {
          const bridge =
            "<meta http-equiv=\\"Content-Security-Policy\\" content=\\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'\\">" +
            "<script>window.byoApi=function(action,params){return new Promise(function(resolve,reject){var id='f_'+Math.random().toString(36).slice(2);function onMsg(ev){if(ev.data&&ev.data.id===id){window.removeEventListener('message',onMsg);if(ev.data.ok)resolve(ev.data.data);else reject(new Error(ev.data.error||'Bridge error'));}}window.addEventListener('message',onMsg);parent.postMessage({__byoFin:true,id:id,action:action,params:params||{}},'*');});};<\\/script>";
          document.getElementById("fin-sandbox").srcdoc = bridge + code;
        };
        document.getElementById("btn-run-custom").onclick = () => {
          localStorage.setItem(storageKey, ta.value);
          mountSandbox(ta.value);
        };
        document.getElementById("btn-reset-custom").onclick = () => {
          ta.value = DEFAULT_CUSTOM_UI;
          localStorage.setItem(storageKey, DEFAULT_CUSTOM_UI);
          mountSandbox(DEFAULT_CUSTOM_UI);
        };
        mountSandbox(saved);
        return;
      }

      if (!summary) {
        root.innerHTML = "<p class='muted'>조회된 재무제표 데이터가 없습니다. 다른 사업연도나 법인등록번호를 선택해 보세요.</p>";
        return;
      }

      const sale = Number(summary.enpSaleAmt || 0);
      const op = Number(summary.enpBzopPft || 0);
      const net = Number(summary.enpCrtmNpf || 0);
      const assets = Number(summary.enpTastAmt || 0);
      const debt = Number(summary.enpTdbtAmt || 0);
      const equity = Number(summary.enpTcptAmt || 0);
      const opMargin = sale > 0 ? (op / sale) * 100 : 0;
      const debtRatio = summary.fnclDebtRto ? Number(summary.fnclDebtRto) : (equity > 0 ? (debt / equity) * 100 : 0);

      if (currentMode === "investor") {
        root.innerHTML =
          "<h2>1. 투자자 KPI 뷰 — " + esc(summary.fnclDcdNm || "요약재무제표") + " (" + esc(summary.bizYear) + ")</h2>" +
          "<div class='kpi-grid'>" +
          "<div class='kpi'><div class='label'>매출액</div><div class='val'>" + esc(fmtKRW(sale)) + "</div></div>" +
          "<div class='kpi'><div class='label'>영업이익</div><div class='val'>" + esc(fmtKRW(op)) + "</div></div>" +
          "<div class='kpi'><div class='label'>영업이익률</div><div class='val'>" + opMargin.toFixed(1) + "%</div></div>" +
          "<div class='kpi'><div class='label'>부채비율</div><div class='val'>" + debtRatio.toFixed(1) + "%</div></div>" +
          "</div>" +
          "<p class='muted'>당기순이익: <strong>" + esc(fmtKRW(net)) + "</strong> · 총자산: <strong>" + esc(fmtKRW(assets)) + "</strong> · 자본총계: <strong>" + esc(fmtKRW(equity)) + "</strong></p>";
        return;
      }

      if (currentMode === "jobseeker") {
        const checks = [
          { name: "영업이익 흑자 여부", ok: op > 0, detail: fmtKRW(op) },
          { name: "영업이익률 10% 이상", ok: opMargin >= 10, warn: opMargin > 0 && opMargin < 10, detail: opMargin.toFixed(1) + "%" },
          { name: "부채비율 200% 이하", ok: debtRatio > 0 && debtRatio <= 200, detail: debtRatio.toFixed(1) + "%" },
          { name: "자본잠식 없음 (자본총계 > 0)", ok: equity > 0, detail: fmtKRW(equity) },
        ];
        root.innerHTML =
          "<h2>2. 이직·구직자 재무 건전성 체크리스트 (" + esc(summary.bizYear) + ")</h2>" +
          "<table><thead><tr><th>점검 항목</th><th>수치</th><th>판정</th></tr></thead><tbody>" +
          checks.map((c) => {
            const cls = c.ok ? "ok" : (c.warn ? "warn" : "bad");
            const txt = c.ok ? "양호 🟢" : (c.warn ? "보통 🟡" : "주의 🔴");
            return "<tr><td>" + esc(c.name) + "</td><td class='num'>" + esc(c.detail) + "</td><td><span class='badge " + cls + "'>" + txt + "</span></td></tr>";
          }).join("") +
          "</tbody></table>";
        return;
      }

      const bsItems = (state.bs?.items || []).slice(0, 12);
      const incItems = (state.income?.items || []).slice(0, 12);
      const renderTable = (title, rows) =>
        "<h3 style='margin-top:1rem;'>" + esc(title) + "</h3>" +
        (rows.length
          ? "<table><thead><tr><th>계정과목</th><th class='num'>당기 금액</th><th class='num'>전기 금액</th></tr></thead><tbody>" +
            rows.map((r) => "<tr><td>" + esc(r.acitNm || "-") + "</td><td class='num'>" + esc(fmtKRW(r.crtmAcitAmt)) + "</td><td class='num'>" + esc(fmtKRW(r.frmtrmAcitAmt)) + "</td></tr>").join("") +
            "</tbody></table>"
          : "<p class='muted'>세부 계정과목 데이터가 없습니다.</p>");

      root.innerHTML =
        "<h2>3. 재무·회계 계정과목 비교표 (" + esc(summary.bizYear) + ")</h2>" +
        renderTable("재무상태표 (/finance/api/bs)", bsItems) +
        renderTable("손익계산서 (/finance/api/income)", incItems);
    }

    async function loadAll() {
      statusEl.textContent = "금융위원회 API 프록시 조회 중...";
      try {
        const [summary, bs, income] = await Promise.all([
          callFinanceApi("summary"),
          callFinanceApi("bs"),
          callFinanceApi("income"),
        ]);
        state = { summary, bs, income, mode: summary.mode, cached: !!summary.cached };
        const badge = state.mode === "live"
          ? "<span class='badge live'>LIVE 공공데이터" + (state.cached ? " · Cache" : "") + "</span>"
          : "<span class='badge sample'>SAMPLE 스키마 모드</span>";
        statusEl.innerHTML = badge + " 법인등록번호 <code>" + esc(crnoInput.value) + "</code> (" + esc(yearSel.value) + "년) 조회 완료";
        render();
      } catch (err) {
        statusEl.textContent = "조회 오류: " + err.message;
        root.innerHTML = "<p style='color:var(--danger);'>조회 실패: " + esc(err.message) + "</p>";
      }
    }

    window.addEventListener("message", async (ev) => {
      const msg = ev.data;
      if (!msg || !msg.__byoFin || !msg.id) return;
      const frame = document.getElementById("fin-sandbox");
      if (!frame || ev.source !== frame.contentWindow) return;
      try {
        const map = { "finance.summary": "summary", "finance.bs": "bs", "finance.income": "income" };
        const kind = map[msg.action];
        if (!kind) throw new Error("Unsupported action: " + msg.action);
        const data = await callFinanceApi(kind, msg.params || {});
        ev.source.postMessage({ id: msg.id, ok: true, data }, "*");
      } catch (err) {
        ev.source.postMessage({ id: msg.id, ok: false, error: err.message }, "*");
      }
    });

    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.onclick = () => {
        currentMode = btn.dataset.mode;
        document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b === btn));
        render();
      };
    });

    document.getElementById("btn-fetch").onclick = loadAll;
    document.getElementById("btn-copy-prompt").onclick = async () => {
      const prompt = [
        "https://byo-ui.io/finance 의 4번 탭(Sandbox)에 붙여넣을 단일 HTML/CSS/JS 코드를 만들어줘.",
        "사용 가능한 브릿지 API (외부 fetch 금지, connect-src 'none'):",
        "- await window.byoApi('finance.summary', {}) -> { items: [{ fnclDcdNm, bizYear, enpSaleAmt, enpBzopPft, enpCrtmNpf, enpTastAmt, enpTdbtAmt, enpTcptAmt, fnclDebtRto }] }",
        "- await window.byoApi('finance.bs', {}) -> { items: [{ acitNm, crtmAcitAmt, frmtrmAcitAmt }] }",
        "- await window.byoApi('finance.income', {}) -> { items: [{ acitNm, crtmAcitAmt, frmtrmAcitAmt }] }",
        "요구사항: 내 기준에 맞춰 매출/영업이익률/부채비율을 한눈에 보는 대시보드를 만들어줘.",
      ].join("\\n");
      await navigator.clipboard.writeText(prompt);
      statusEl.textContent = "AI 프롬프트가 클립보드에 복사되었습니다!";
    };

    loadAll();
  </script>
</body>
</html>`;
}
