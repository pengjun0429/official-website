import assert from "node:assert/strict";
import test from "node:test";
import { maintenanceEndAt, maintenanceStatus, maintenanceUpdateSchema } from "../src/maintenanceSettings.ts";

test("maintenance can be enabled for an integer duration from 1 hour to 30 days", () => {
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationHours: 1 }).success, true);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationHours: 720 }).success, true);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationHours: 0 }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true, durationHours: 721 }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: true }).success, false);
  assert.equal(maintenanceUpdateSchema.safeParse({ enabled: false }).success, true);
});

test("enabled maintenance automatically becomes inactive when its end time passes", () => {
  const end = "2026-12-12T12:00:00.000Z";
  assert.deepEqual(maintenanceStatus({ is_enabled: 1, ends_at: end, updated_at: null }, Date.parse("2026-12-12T11:59:59.000Z")), {
    enabled: true,
    endsAt: end,
    updatedAt: null,
  });
  assert.deepEqual(maintenanceStatus({ is_enabled: 1, ends_at: end, updated_at: null }, Date.parse(end)), {
    enabled: false,
    endsAt: null,
    updatedAt: null,
  });
  assert.equal(maintenanceStatus({ is_enabled: 0, ends_at: end, updated_at: null }).enabled, false);
  assert.equal(maintenanceStatus({ is_enabled: 1, ends_at: "invalid", updated_at: null }).enabled, false);
  assert.equal(maintenanceStatus(null).enabled, false);
});

test("maintenance end time is stored as an explicit UTC instant", () => {
  assert.equal(maintenanceEndAt(Date.parse("2026-12-12T10:00:00.000Z"), 2), "2026-12-12T12:00:00.000Z");
});
