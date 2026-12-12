import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const helperUrl = new URL("./maintenancePage.mjs", import.meta.url).href;
const middlewareSource = (await readFile(new URL("./_middleware.js", import.meta.url), "utf8"))
  .replace('from "./maintenancePage.mjs";', `from "${helperUrl}";`);

async function freshMiddleware() {
  const source = Buffer.from(middlewareSource).toString("base64");
  return import(`data:text/javascript;base64,${source}#${Math.random()}`);
}

function enabledResponse() {
  return new Response(JSON.stringify({ enabled: true, endsAt: "2099-12-31T12:00:00.000Z", updatedAt: "2099-12-31T11:00:00.000Z" }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

test("enabled maintenance returns a 503 maintenance page for the public site", async () => {
  const originalFetch = globalThis.fetch;
  let nextCalls = 0;
  try {
    globalThis.fetch = async () => enabledResponse();
    const { onRequest } = await freshMiddleware();
    const response = await onRequest({
      request: new Request("https://www.micronationfumo.org/"),
      next: async () => { nextCalls += 1; return new Response("site"); },
    });
    assert.equal(response.status, 503);
    const html = await response.text();
    assert.match(html, /網站維護中/);
    assert.match(html, /data-started-at="2099-12-31T11:00:00.000Z"/);
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
    assert.equal(nextCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("HEAD receives 503 without a response body while maintenance is enabled", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => enabledResponse();
    const { onRequest } = await freshMiddleware();
    const response = await onRequest({
      request: new Request("https://www.micronationfumo.org/", { method: "HEAD" }),
      next: async () => new Response("site"),
    });
    assert.equal(response.status, 503);
    assert.equal(await response.text(), "");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("API and other host requests bypass the maintenance status service", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  try {
    globalThis.fetch = async () => { fetchCalls += 1; return enabledResponse(); };
    const { onRequest } = await freshMiddleware();
    for (const url of [
      "https://www.micronationfumo.org/api/healthz",
      "https://micronationfumo.org/",
    ]) {
      const response = await onRequest({ request: new Request(url), next: async () => new Response("site") });
      assert.equal(response.status, 200);
    }
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("website remains available when the maintenance status service fails", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error("status API offline"); };
    const { onRequest } = await freshMiddleware();
    const response = await onRequest({
      request: new Request("https://www.micronationfumo.org/"),
      next: async () => new Response("site", { status: 200 }),
    });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "site");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
