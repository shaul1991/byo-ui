(() => {
  const root = document.getElementById("byo-ui-root");
  if (!root || root.shadowRoot) return;

  const lease = root.dataset.lease || "";
  const user = root.dataset.user || "unknown";
  const shadow = root.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>
      .wrap { font-family: system-ui, sans-serif; }
      .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
      input { padding: 6px 10px; border: 1px solid #b9cbc3; border-radius: 6px; }
      button { padding: 6px 12px; border: 0; border-radius: 6px; background: #0b6b52; color: #fff; cursor: pointer; font-weight: 600; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; }
      th, td { border-bottom: 1px solid #d4dfda; padding: 8px; text-align: left; }
      .delayed { color: #9a2b2b; font-weight: 700; }
      .meta { color: #4b5f5a; font-size: 0.9rem; }
    </style>
    <div class="wrap">
      <div class="toolbar">
        <strong>BYO-UI Custom Panel</strong>
        <span class="meta">User: ${user}</span>
        <input id="filter" placeholder="Filter customer or status..." />
        <button id="reload" type="button">Reload Orders</button>
      </div>
      <div id="status" class="meta">Loading...</div>
      <table>
        <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Stock</th><th>Note</th><th>Action</th></tr></thead>
        <tbody id="rows"></tbody>
      </table>
    </div>
  `;

  let cachedOrders = [];

  async function api(path, options = {}) {
    const res = await fetch(path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-Page-Lease": lease,
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function render() {
    const q = shadow.getElementById("filter").value.trim().toLowerCase();
    const tbody = shadow.getElementById("rows");
    tbody.innerHTML = "";
    const filtered = cachedOrders.filter((o) =>
      !q || o.customer.toLowerCase().includes(q) || o.status.toLowerCase().includes(q) || o.id.toLowerCase().includes(q)
    );
    for (const o of filtered) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${o.id}</td>
        <td>${o.customer}</td>
        <td class="${o.status === "delayed" ? "delayed" : ""}">${o.status}</td>
        <td>${o.stock}</td>
        <td>${o.note || "-"}</td>
        <td><button type="button" data-id="${o.id}">Add Note</button></td>
      `;
      tr.querySelector("button").addEventListener("click", async () => {
        const note = prompt(`Note for ${o.id}:`, o.note || "");
        if (note === null) return;
        try {
          await api(`/my-page/api/orders/${encodeURIComponent(o.id)}/note`, {
            method: "POST",
            body: JSON.stringify({ note }),
          });
          await loadOrders();
        } catch (err) {
          shadow.getElementById("status").textContent = `Error: ${err.message}`;
        }
      });
      tbody.appendChild(tr);
    }
  }

  async function loadOrders() {
    const status = shadow.getElementById("status");
    status.textContent = "Fetching via /my-page/api/orders ...";
    try {
      const data = await api("/my-page/api/orders");
      cachedOrders = data.orders;
      status.textContent = `Loaded ${cachedOrders.length} orders (audit log entries: ${data.auditCount})`;
      render();
    } catch (err) {
      status.textContent = `Blocked: ${err.message}`;
    }
  }

  shadow.getElementById("filter").addEventListener("input", render);
  shadow.getElementById("reload").addEventListener("click", loadOrders);
  loadOrders();
})();
