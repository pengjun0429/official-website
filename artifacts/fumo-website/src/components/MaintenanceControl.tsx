import { useState } from "react";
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
  updatedAt: string | null;
}

async function fetchMaintenanceStatus(): Promise<MaintenanceStatus> {
  const response = await apiFetch("/api/maintenance/status");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "無法載入網站維護狀態。");
  return data;
}

async function updateMaintenance(payload: { enabled: boolean; durationHours?: number }): Promise<MaintenanceStatus> {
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
  const [durationHours, setDurationHours] = useState("2");
  const [feedback, setFeedback] = useState<string | null>(null);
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

  if (!isAdmin) return null;

  const hours = Number(durationHours);
  const durationIsValid = Number.isInteger(hours) && hours >= 1 && hours <= 720;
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
          {status?.enabled && status.endsAt && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              <Clock3 className="h-4 w-4" />
              {isEnglish ? "Automatic reopening:" : "預計自動恢復："} {formatEndTime(status.endsAt, isEnglish)} ({isEnglish ? "Taipei time, UTC+8" : "台灣時間 UTC+8"})
            </span>
          )}
        </div>

        <p className="text-sm text-muted-foreground">
          {isEnglish
            ? "Choose a duration to turn the maintenance page on now. It will switch off automatically when the time is up; you can also turn it off at any time."
            : "設定時數後會立即開啟維護頁，到期自動恢復網站；也可以隨時手動關閉。"}
        </p>

        <div className="grid gap-3 md:grid-cols-[minmax(0,20rem)_1fr] md:items-start">
          <div className="w-full max-w-xs">
            <label className="Label" htmlFor="maintenance-duration-hours">
              {isEnglish ? "Duration (hours)" : "維護時間（小時）"}
            </label>
            <Input
              id="maintenance-duration-hours"
              type="number"
              min={1}
              max={720}
              step={1}
              inputMode="numeric"
              value={durationHours}
              onChange={(event) => setDurationHours(event.target.value)}
              aria-describedby="maintenance-duration-hint"
            />
            <p id="maintenance-duration-hint" className="mt-1 text-xs text-muted-foreground">
              {isEnglish ? "Enter 1–720 hours (up to 30 days)." : "可設定 1–720 小時（最多 30 天）。"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 md:pt-6">
            <Button
              type="button"
              onClick={() => {
                setFeedback(null);
                mutation.mutate({ enabled: true, durationHours: hours });
              }}
              disabled={!status || !durationIsValid || mutation.isPending || statusQuery.isLoading}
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
