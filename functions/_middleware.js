import {
  MAINTENANCE_HOST,
  MAINTENANCE_STATUS_URL,
  isMaintenanceActive,
  maintenancePageHtml,
} from "./maintenancePage.mjs";

const STATUS_CACHE_MS = 5_000;
let cachedStatus = null;
let cachedAt = 0;
let hasCachedStatus = false;

async function readMaintenanceStatus() {
  const now = Date.now();
  if (hasCachedStatus && now - cachedAt < STATUS_CACHE_MS) return cachedStatus;

  try {
    const response = await fetch(MAINTENANCE_STATUS_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) throw new Error(`Maintenance status API returned ${response.status}`);
    cachedStatus = await response.json();
  } catch {
    // Keep the public website available if the status service is temporarily unreachable.
    cachedStatus = null;
  }

  cachedAt = now;
  hasCachedStatus = true;
  return cachedStatus;
}

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  const isApiRequest = url.pathname === "/api" || url.pathname.startsWith("/api/");
  const isCertificateChallenge = url.pathname.startsWith("/.well-known/acme-challenge/");

  if (hostname !== MAINTENANCE_HOST || isApiRequest || isCertificateChallenge) {
    return next();
  }

  const status = await readMaintenanceStatus();
  if (!isMaintenanceActive(status)) return next();

  return new Response(request.method === "HEAD" ? null : maintenancePageHtml(status.endsAt, status.reasonCode, status.customReason, status.updatedAt), {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
