export const MAINTENANCE_HOST = "www.micronationfumo.org";
export const MAINTENANCE_STATUS_URL = "https://fumo-api.micronationfumo.workers.dev/api/maintenance/status";

const REASON_LABELS = {
  routine_maintenance: "例行維護 / Routine maintenance",
  system_update: "系統更新 / System update",
  security_update: "安全性更新 / Security update",
  service_adjustment: "服務調整 / Service improvement",
  troubleshooting: "故障排除 / Troubleshooting",
};

export function isMaintenanceActive(status, now = Date.now()) {
  if (status?.enabled !== true || typeof status.endsAt !== "string") return false;
  const endsAt = Date.parse(status.endsAt);
  return Number.isFinite(endsAt) && endsAt > now;
}

function parseMaintenanceTimestamp(value) {
  if (typeof value !== "string") return Number.NaN;
  const sqliteUtcTimestamp = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/;
  const normalized = sqliteUtcTimestamp.test(value) ? `${value.replace(" ", "T")}Z` : value;
  return Date.parse(normalized);
}

export function maintenanceProgress(startsAt, endsAt, now = Date.now()) {
  const start = parseMaintenanceTimestamp(startsAt);
  const end = parseMaintenanceTimestamp(endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.min(100, Math.max(0, Math.floor(((now - start) / (end - start)) * 100)));
}

export function formatMaintenanceEnd(endsAt) {
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(endsAt));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export function maintenancePageHtml(endsAt, reasonCode = null, customReason = null, startsAt = null, now = Date.now()) {
  const expectedEnd = formatMaintenanceEnd(endsAt);
  const progress = maintenanceProgress(startsAt, endsAt, now);
  const reason = reasonCode === "custom" && typeof customReason === "string" && customReason.trim()
    ? escapeHtml(customReason.trim())
    : REASON_LABELS[reasonCode] ?? "網站維護 / Website maintenance";
  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#00334D">
  <title>網站維護中｜聯合微國家組織 FUMO</title>
  <style>
    :root { color-scheme: light; --blue: #00334D; --ink: #1d1d1f; --muted: #6e6e73; --line: #d2d2d7; }
    * { box-sizing: border-box; }
    body { min-height: 100vh; margin: 0; display: grid; place-items: center; padding: 28px; background: #fff; color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif; -webkit-font-smoothing: antialiased; }
    main { width: min(100%, 680px); padding: clamp(28px, 7vw, 68px); border: 1px solid var(--line); }
    .brand { margin: 0 0 34px; color: var(--blue); font-size: 14px; font-weight: 700; letter-spacing: .03em; }
    .eyebrow { margin: 0 0 14px; color: var(--muted); font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
    h1 { margin: 0; font-size: clamp(32px, 6vw, 52px); font-weight: 600; letter-spacing: -.055em; line-height: 1.15; }
    .message { margin: 20px 0 0; color: #515154; font-size: 16px; line-height: 1.8; }
    .rule { width: 32px; height: 2px; margin-top: 28px; background: var(--blue); }
    .details { display: grid; grid-template-columns: 1fr; margin-top: 28px; border-top: 1px solid var(--line); }
    .detail { display: grid; grid-template-columns: minmax(108px, .42fr) 1fr; gap: 18px; align-items: baseline; padding: 16px 0; border-bottom: 1px solid var(--line); }
    .label { color: var(--muted); font-size: 12px; letter-spacing: .04em; }
    .value { margin: 0; color: var(--ink); font-size: 15px; line-height: 1.6; }
    .progress-heading { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
    .progress-value { color: var(--blue); font-variant-numeric: tabular-nums; font-weight: 600; }
    .progress-track { height: 8px; margin-top: 11px; overflow: hidden; background: #e5e5e7; }
    .progress-fill { display: block; height: 100%; background: var(--blue); transition: width .3s ease; }
    .english { margin: 18px 0 0; color: var(--muted); font-size: 13px; line-height: 1.7; }
    @media (max-width: 480px) {
      body { padding: 18px; }
      main { padding: 28px 22px; }
      .brand { margin-bottom: 28px; }
      .detail { grid-template-columns: 1fr; gap: 5px; }
    }
  </style>
</head>
<body>
  <main>
    <p class="brand">FUMO · 聯合微國家組織</p>
    <p class="eyebrow">Federation of United Micronations Organisation</p>
    <h1>網站維護中</h1>
    <p class="message">我們正在更新官方網站，請稍後再訪。</p>
    <div class="rule" aria-hidden="true"></div>
    <section class="details" aria-label="維護資訊">
      <div class="detail">
        <div class="label">維護原因 <span lang="en">/ REASON</span></div>
        <p class="value">${reason}</p>
      </div>
      <div class="detail">
        <div class="label">預計恢復時間 <span lang="en">/ EXPECTED RETURN</span></div>
        <p class="value">${expectedEnd}（台灣時間 UTC+8）</p>
      </div>
      <div class="detail">
        <div class="progress-heading">
          <span class="label">修改進度 <span lang="en">/ PROGRESS</span></span>
          <span class="progress-value">${progress}%</span>
        </div>
        <div class="progress-track" role="progressbar" aria-label="修改進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" data-started-at="${escapeHtml(startsAt ?? "")}" data-ends-at="${escapeHtml(endsAt)}">
          <span class="progress-fill" aria-hidden="true" style="width: ${progress}%"></span>
        </div>
      </div>
    </section>
    <p class="english">The official website is being updated. Please check back later.</p>
  </main>
  <script>
    (() => {
      const bar = document.querySelector(".progress-track");
      const label = document.querySelector(".progress-value");
      const fill = document.querySelector(".progress-fill");
      const parseTimestamp = value => {
        const sqliteUtcTimestamp = /^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?$/;
        return Date.parse(sqliteUtcTimestamp.test(value) ? value.replace(" ", "T") + "Z" : value);
      };
      const start = parseTimestamp(bar.dataset.startedAt);
      const end = parseTimestamp(bar.dataset.endsAt);
      const updateProgress = () => {
        const progress = Number.isFinite(start) && Number.isFinite(end) && end > start
          ? Math.min(100, Math.max(0, Math.floor(((Date.now() - start) / (end - start)) * 100)))
          : 0;
        label.textContent = progress + "%";
        bar.setAttribute("aria-valuenow", String(progress));
        fill.style.width = progress + "%";
      };
      updateProgress();
      window.setInterval(updateProgress, 1000);
    })();
  </script>
</body>
</html>`;
}
