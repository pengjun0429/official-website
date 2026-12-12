import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock3, Power } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";

interface MaintenanceStatus {
  enabled: boolean;
  endsAt: string | null;
  reasonCode: string | null;
  customReason: string | null;
  updatedAt: string | null;
}

type MaintenanceReasonCode =
  | "routine_maintenance"
  | "system_update"
  | "security_update"
  | "service_adjustment"
  | "troubleshooting"
  | "custom";

const maintenanceReasons: { code: MaintenanceReasonCode; zh: string; en: string }[] = [
  { code: "routine_maintenance", zh: "例行維護", en: "Routine maintenance" },
  { code: "system_update", zh: "系統更新", en: "System update" },
  { code: "security_update", zh: "安全性更新", en: "Security update" },
  { code: "service_adjustment", zh: "服務調整", en: "Service improvement" },
  { code: "troubleshooting", zh: "故障排除", en: "Troubleshooting" },
  { code: "custom", zh: "自訂原因", en: "Custom reason" },
];

function formatReason(status: MaintenanceStatus, isEnglish: boolean) {
  if (status.reasonCode === "custom" && status.customReason) return status.customReason;
  const reason = maintenanceReasons.find(({ code }) => code === status.reasonCode);
  return reason ? (isEnglish ? reason.en : reason.zh) : (isEnglish ? "Website maintenance" : "網站維護");
}

async function fetchMaintenanceStatus(): Promise<MaintenanceStatus> {
  const response = await apiFetch("/api/maintenance/status");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "無法載入網站維護狀態。");
  return data;
}

async function updateMaintenance(payload: {
  enabled: boolean;
  durationMinutes?: number;
  reasonCode?: MaintenanceReasonCode;
  customReason?: string;
}): Promise<MaintenanceStatus> {
  const response = await apiFetch("/api/admin/maintenance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "更新網站維護設定失敗。");
  return data;
}

function formatEndTime(value: string, isEnglish: boolean) {
  return new Intl.DateTimeFormat(isEnglish ? "en-GB" : "zh-TW", {
    timeZone: "Asia/Taipei",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function MaintenanceControl({ isEnglish }: { isEnglish: boolean }) {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [duration, setDuration] = useState("2");
  const [durationUnit, setDurationUnit] = useState<"minutes" | "hours">("hours");
  const [reasonCode, setReasonCode] = useState<MaintenanceReasonCode>("routine_maintenance");
  const [customReason, setCustomReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const didInitializeReason = useRef(false);
  const statusQuery = useQuery({
    queryKey: ["maintenance-status"],
    queryFn: fetchMaintenanceStatus,
    enabled: isAdmin,
    refetchInterval: 30_000,
    staleTime: 5_000,
  });
  const mutation = useMutation({
    mutationFn: updateMaintenance,
    onSuccess: async (status) => {
      setFeedback(status.enabled
        ? (isEnglish ? "Maintenance page enabled." : "維護頁已開啟，時間到後會自動恢復網站。")
        : (isEnglish ? "Maintenance page disabled." : "維護頁已關閉，網站已恢復。"));
      await queryClient.invalidateQueries({ queryKey: ["maintenance-status"] });
    },
    onError: () => setFeedback(null),
  });

  useEffect(() => {
    if (!statusQuery.data || didInitializeReason.current) return;
    didInitializeReason.current = true;
    if (!statusQuery.data.enabled) return;
    const currentReason = maintenanceReasons.find(({ code }) => code === statusQuery.data?.reasonCode);
    if (currentReason) setReasonCode(currentReason.code);
    if (statusQuery.data.customReason) setCustomReason(statusQuery.data.customReason);
  }, [statusQuery.data]);

  if (!isAdmin) return null;

  const durationNumber = Number(duration);
  const minutes = durationNumber * (durationUnit === "hours" ? 60 : 1);
  const durationIsValid = Number.isInteger(durationNumber) && minutes >= 1 && minutes <= 43_200;
  const customReasonIsValid = reasonCode !== "custom" || customReason.trim().length > 0;
  const status = statusQuery.data;
  const error = mutation.error instanceof Error
    ? mutation.error.message
    : statusQuery.error instanceof Error
      ? statusQuery.error.message
      : null;

  return (
    <Card className="mb-8 Div-base">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-primary flex items-center gap-2">
          <Power className="w-5 h-5" />
          {isEnglish ? "Website maintenance" : "網站維護模式"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2" aria-live="polite">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm font-medium ${status?.enabled ? "border-amber-300 bg-amber-50 text-amber-800" : "border-green-200 bg-green-50 text-green-800"}`}>
            <span className={`h-2 w-2 rounded-full ${status?.enabled ? "bg-amber-500" : "bg-green-600"}`} aria-hidden="true" />
            {statusQuery.isLoading
              ? (isEnglish ? "Loading status…" : "正在讀取狀態…")
              : status?.enabled
                ? (isEnglish ? "Maintenance page is on" : "維護頁目前開啟")
                : (isEnglish ? "Website is online" : "網站目前正常開放")}
          </span>
          {status?.enabled && status.reasonCode && (
            <span className="text-sm text-muted-foreground">
              {isEnglish ? "Reason:" : "維護原因："} {formatReason(status, isEnglish)}
            </span>
          )}
          {status?.enabled && status.endsAt && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              <Clock3 className="h-4 w-4" />
              {isEnglish ? "Automatic reopening:" : "預計自動恢復："} {formatEndTime(status.endsAt, isEnglish)} ({isEnglish ? "Taipei time, UTC+8" : "台灣時間 UTC+8"})
            </span>
          )}
        </div>

        <p className="text-sm text-muted-foreground">
          {isEnglish
            ? "Choose a reason and duration to turn the maintenance page on now. It will switch off automatically when the time is up; you can also turn it off at any time."
            : "選擇維護原因與時間後會立即開啟維護頁，到期自動恢復網站；也可以隨時手動關閉。"}
        </p>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="w-full">
            <label className="Label" htmlFor="maintenance-reason">
              {isEnglish ? "Reason" : "維護原因"}
            </label>
            <select
              id="maintenance-reason"
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={reasonCode}
              onChange={(event) => setReasonCode(event.target.value as MaintenanceReasonCode)}
            >
              {maintenanceReasons.map((reason) => (
                <option key={reason.code} value={reason.code}>{isEnglish ? reason.en : reason.zh}</option>
              ))}
            </select>
          </div>
          <div className="w-full">
            <label className="Label" htmlFor="maintenance-duration">
              {isEnglish ? "Duration" : "維護時間"}
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="maintenance-duration"
                type="number"
                min={1}
                max={durationUnit === "hours" ? 720 : 43_200}
                step={1}
                inputMode="numeric"
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                aria-describedby="maintenance-duration-hint"
              />
              <select
                className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
                aria-label={isEnglish ? "Duration unit" : "維護時間單位"}
                value={durationUnit}
                onChange={(event) => setDurationUnit(event.target.value as "minutes" | "hours")}
              >
                <option value="minutes">{isEnglish ? "Minutes" : "分鐘"}</option>
                <option value="hours">{isEnglish ? "Hours" : "小時"}</option>
              </select>
            </div>
            <p id="maintenance-duration-hint" className="mt-1 text-xs text-muted-foreground">
              {isEnglish ? "Set 1 minute to 30 days (720 hours)." : "可設定 1 分鐘至 30 天（720 小時）。"}
            </p>
          </div>
          {reasonCode === "custom" && (
            <div className="w-full md:col-span-2">
              <label className="Label" htmlFor="maintenance-custom-reason">
                {isEnglish ? "Custom reason" : "自訂維護原因"}
              </label>
              <Input
                id="maintenance-custom-reason"
                type="text"
                maxLength={120}
                value={customReason}
                onChange={(event) => setCustomReason(event.target.value)}
                placeholder={isEnglish ? "Enter the reason shown to visitors" : "輸入會顯示給訪客的原因"}
                aria-describedby="maintenance-custom-reason-hint"
              />
              <p id="maintenance-custom-reason-hint" className="mt-1 text-xs text-muted-foreground">
                {isEnglish ? "Up to 120 characters." : "最多 120 個字元。"}
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => {
              setFeedback(null);
              mutation.mutate({
                enabled: true,
                durationMinutes: minutes,
                reasonCode,
                ...(reasonCode === "custom" ? { customReason: customReason.trim() } : {}),
              });
            }}
            disabled={!status || !durationIsValid || !customReasonIsValid || mutation.isPending || statusQuery.isLoading}
          >
            {mutation.isPending
              ? (isEnglish ? "Saving…" : "正在儲存…")
              : status?.enabled
                ? (isEnglish ? "Update end time" : "更新維護期限")
                : (isEnglish ? "Turn maintenance on" : "立即開啟維護頁")}
          </Button>
          {status?.enabled && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFeedback(null);
                mutation.mutate({ enabled: false });
              }}
              disabled={mutation.isPending}
            >
              {isEnglish ? "Turn maintenance off" : "立即關閉維護頁"}
            </Button>
          )}
        </div>

        {(error || feedback) && (
          <div className={`flex items-start gap-2 rounded-md border p-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-700"}`} role={error ? "alert" : "status"}>
            {error ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{error || feedback}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
