import assert from "node:assert/strict";
import test from "node:test";
import { formatMaintenanceEnd, isMaintenanceActive, maintenancePageHtml } from "./maintenancePage.mjs";

test("maintenance mode is active only when enabled and before a valid end time", () => {
  const status = { enabled: true, endsAt: "2026-12-12T12:00:00.000Z" };
  assert.equal(isMaintenanceActive(status, Date.parse("2026-12-12T11:59:59.000Z")), true);
  assert.equal(isMaintenanceActive(status, Date.parse(status.endsAt)), false);
  assert.equal(isMaintenanceActive({ ...status, enabled: false }, Date.parse("2026-12-12T11:00:00.000Z")), false);
  assert.equal(isMaintenanceActive({ enabled: true, endsAt: "invalid" }), false);
  assert.equal(isMaintenanceActive(null), false);
});

test("maintenance page displays the configured end time in Taipei time", () => {
  const endAt = "2026-12-12T12:00:00.000Z";
  const formatted = formatMaintenanceEnd(endAt);
  assert.match(formatted, /2026/);
  assert.match(formatted, /20:00/);
  assert.ok(maintenancePageHtml(endAt).includes(`${formatted}（台灣時間 UTC+8）`));
  assert.ok(maintenancePageHtml(endAt).includes("預計恢復時間"));
});

test("maintenance page displays the selected standard or custom reason", () => {
  const endAt = "2026-12-12T12:00:00.000Z";
  assert.match(maintenancePageHtml(endAt, "system_update"), /系統更新 \/ System update/);
  assert.match(maintenancePageHtml(endAt, "custom", "資料整理中").toString(), /資料整理中/);
  assert.match(maintenancePageHtml(endAt, "custom", "<script>alert(1)<\/script>"), /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(maintenancePageHtml(endAt, "custom", "<script>alert(1)<\/script>"), /<script>alert/);
});
