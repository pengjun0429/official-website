import { z } from "zod";

export const maintenanceUpdateSchema = z.object({
  enabled: z.boolean(),
  durationHours: z.number().int().min(1).max(720).optional(),
}).superRefine((value, context) => {
  if (value.enabled && value.durationHours === undefined) {
    context.addIssue({ code: "custom", path: ["durationHours"], message: "啟用維護模式時必須設定時數。" });
  }
});

export interface MaintenanceSettingsRow {
  is_enabled: number;
  ends_at: string | null;
  updated_at: string | null;
}

export function maintenanceStatus(row: MaintenanceSettingsRow | null, now = Date.now()) {
  const parsedEnd = row?.ends_at ? Date.parse(row.ends_at) : Number.NaN;
  const enabled = Boolean(row && Number(row.is_enabled) === 1 && Number.isFinite(parsedEnd) && parsedEnd > now);
  return {
    enabled,
    endsAt: enabled ? row?.ends_at ?? null : null,
    updatedAt: row?.updated_at ?? null,
  };
}

export function maintenanceEndAt(now: number, durationHours: number) {
  return new Date(now + durationHours * 60 * 60 * 1000).toISOString();
}
