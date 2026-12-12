import assert from "node:assert/strict";
import test from "node:test";
import { maintenanceEndAt, maintenanceStatus, maintenanceUpdateSchema } from "../src/maintenanceSettings.ts";

test("maintenance accepts minute-based durations from 1 minute to 30 days", () => {
  const valid = { enabled: true, reasonCode: "routine_maintenance" };
  assert.equal(maintenanceUpdateSchema.safeParse({ ...valid, durationMinutes: 1 }).success, true);
  assert.equal(maintenanceUpdateSchema.safeParse({ ...valid, durationMinutes: 43_200 }).success, true);
  assert.equal(maintenanceUpdateSchema.safeParse({ ...valid, durationMinutes: 0 }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ ...valid, durationMinutes: 43_201 }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationMinutes: 10 }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ ...valid }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ ...valid, durationMinutes: 10, reasonCode: "unknown" }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationMinutes: 10, reasonCode: "custom" }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationMinutes: 10, reasonCode: "custom", customReason: "整理資料" }).success, true);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationMinutes: 10, reasonCode: "custom", customReason: "   " }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationHours: 1 }).success, true);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationHours: 720 }).success, true);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationHours: 721 }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: false }).success, true);
});

test("enabled maintenance automatically becomes inactive when its end time passes", () => {
  const end = "2026-12-12T12:00:00.000Z";
  const row = {
    is_enabled: 1,
    ends_at: end,
    reason_code: "system_update",
    custom_reason: null,
    updated_at: null,
  };
  assert.deepEqual(maintenanceStatus(row, Date.parse("2026-12-12T11:59:59.000Z")), {
    enabled: true,
    endsAt: end,
    reasonCode: "system_update",
    customReason: null,
    updatedAt: null,
  });
  assert.deepEqual(maintenanceStatus(row, Date.parse(end)), {
    enabled: false,
    endsAt: null,
    reasonCode: null,
    customReason: null,
    updatedAt: null,
  });
  assert.equal(maintenanceStatus({ ...row, is_enabled: 0 }).enabled, false);
  assert.equal(maintenanceStatus({ ...row, ends_at: "invalid" }).enabled, false);
  assert.equal(maintenanceStatus(null).enabled, false);
});

test("maintenance end time is stored as an explicit UTC instant at minute precision", () => {
  assert.equal(maintenanceEndAt(Date.parse("2026-12-12T10:00:00.000Z"), 1), "2026-12-12T10:01:00.000Z");
  assert.equal(maintenanceEndAt(Date.parse("2026-12-12T10:00:00.000Z"), 120), "2026-12-12T12:00:00.000Z");
});
