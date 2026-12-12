import { z } from "zod";

export const maintenanceReasonCodes = [
  "routine_maintenance",
  "system_update",
  "security_update",
  "service_adjustment",
  "troubleshooting",
  "custom",
] as const;

export const maintenanceReasonCodeSchema = z.enum(maintenanceReasonCodes);
export type MaintenanceReasonCode = z.infer<typeof maintenanceReasonCodeSchema>;

export const maintenanceUpdateSchema = z.object({
  enabled: z.boolean(),
  durationMinutes: z.number().int().min(1).max(43_200).optional(),
  durationHours: z.number().int().min(1).max(720).optional(),
  reasonCode: maintenanceReasonCodeSchema.optional(),
  customReason: z.string().trim().min(1).max(120).optional(),
}).superRefine((value, context) => {
  if (!value.enabled) return;
  if (value.durationMinutes === undefined && value.durationHours === undefined) {
    context.addIssue({ code: "custom", path: ["durationMinutes"], message: "啟用維護模式時必須設定分鐘數。" });
  }
  if (value.reasonCode === undefined && value.durationHours === undefined) {
    context.addIssue({ code: "custom", path: ["reasonCode"], message: "啟用維護模式時必須選擇維護原因。" });
  }
  if (value.reasonCode === "custom" && !value.customReason?.trim()) {
    context.addIssue({ code: "custom", path: ["customReason"], message: "請輸入自訂維護原因。" });
  }
});

export interface MaintenanceSettingsRow {
  is_enabled: number;
  ends_at: string | null;
  reason_code: string | null;
  custom_reason: string | null;
  updated_at: string | null;
}

export function maintenanceStatus(row: MaintenanceSettingsRow | null, now = Date.now()) {
  const parsedEnd = row?.ends_at ? Date.parse(row.ends_at) : Number.NaN;
  const enabled = Boolean(row && Number(row.is_enabled) === 1 && Number.isFinite(parsedEnd) && parsedEnd > now);
  return {
    enabled,
    endsAt: enabled ? row?.ends_at ?? null : null,
    reasonCode: enabled ? row?.reason_code ?? null : null,
    customReason: enabled ? row?.custom_reason ?? null : null,
    updatedAt: row?.updated_at ?? null,
  };
}

export function maintenanceEndAt(now: number, durationMinutes: number) {
  return new Date(now + durationMinutes * 60_000).toISOString();
}
