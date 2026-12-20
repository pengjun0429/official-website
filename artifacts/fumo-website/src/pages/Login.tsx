import { apiFetch, discordOAuthStartUrl } from "@/lib/api";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle, KeyRound, MessageCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import './css/styles.css'

const DISCORD_MESSAGES: Record<string, { zh: string; en: string }> = {
  connected: { zh: "Discord 帳戶已連結至目前的 FUMO 帳戶。", en: "Discord account connected to your FUMO account." },
  login: { zh: "已使用 Discord 登入。", en: "Signed in with Discord." },
  id_not_registered: { zh: "此 Discord ID 不在 FUMO 註冊名單中，請先聯絡管理員加入。", en: "This Discord ID is not in the FUMO registration list. Ask an administrator to add it first." },
  discord_id_mismatch: { zh: "此 Discord 帳戶與目前 FUMO 帳戶的註冊 ID 不一致。", en: "This Discord account does not match the registration ID for the current FUMO account." },
  discord_already_linked: { zh: "此 Discord 帳戶已連結至另一個 FUMO 帳戶。", en: "This Discord account is already linked to another FUMO account." },
  account_already_linked: { zh: "目前 FUMO 帳戶已連結其他 Discord 帳戶。", en: "This FUMO account is already linked to a different Discord account." },
  session_changed: { zh: "連結期間登入狀態已變更，請重新登入後再試。", en: "Your sign-in changed during linking. Sign in again and try once more." },
  sign_in_first: { zh: "請先登入 FUMO 帳戶，再連結 Discord。", en: "Sign in to your FUMO account before linking Discord." },
  not_configured: { zh: "Discord 登入尚未設定完成，請聯絡管理員。", en: "Discord sign-in is not configured yet. Contact an administrator." },
  denied: { zh: "你已取消 Discord 授權。", en: "Discord authorization was cancelled." },
  invalid_state: { zh: "Discord 授權已逾時或驗證狀態無效，請重新開始。", en: "Discord authorization expired or its state was invalid. Please try again." },
};

export default function Login() {
  const { isEnglish } = useLanguage();
  const { login, user, loading: authLoading } = useAuth();
  const [location] = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [passwordLoginId, setPasswordLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const query = new URLSearchParams(location.split("?")[1] || "");
  const requestedNext = query.get("next");
  const returnTo = requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")
    ? (() => {
        try {
          const target = new URL(requestedNext, window.location.origin);
          return target.origin === window.location.origin ? `${target.pathname}${target.search}${target.hash}` : "/votes";
        } catch {
          return "/votes";
        }
      })()
    : "/votes";
  const discordResult = query.get("discord");
  const discordMessage = discordResult
    ? (DISCORD_MESSAGES[discordResult] ?? { zh: "Discord 登入或連結失敗，請稍後再試。", en: "Discord sign-in or linking failed. Please try again." })
    : null;

  useEffect(() => {
    if (authLoading || discordResult !== "login") return;
    if (user) {
      window.location.assign(returnTo);
      return;
    }
    let active = true;
    apiFetch("/api/auth/me").then(async response => {
      if (!active) return;
      if (!response.ok) {
        setError(isEnglish ? "Discord authorization succeeded, but the website session was not created. Please try again." : "Discord 授權成功，但網站 session 尚未建立，請再試一次。");
        return;
      }
      const data = await response.json();
      login({ voterId: data.voterId, voterName: data.voterName, countryName: data.countryName, adminLevel: data.adminLevel ?? 0 });
      window.location.assign(returnTo);
    }).catch(() => {
      if (active) setError(isEnglish ? "Could not confirm the Discord session." : "無法確認 Discord 登入狀態。");
    });
    return () => { active = false; };
  }, [authLoading, discordResult, isEnglish, login, returnTo, user]);

  const startDiscord = () => window.location.assign(discordOAuthStartUrl(user ? "link" : "login"));
  const submitPasswordLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setPasswordSubmitting(true);
    try {
      const response = await apiFetch("/api/auth/password/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voterId: passwordLoginId.trim(), password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.user?.voterId) {
        setError(response.status === 401
          ? (isEnglish ? "The administrator ID or password is incorrect, or this account is not allowed to use password sign-in." : "管理員 ID 或密碼錯誤，或此帳號未獲准使用密碼登入。")
          : (isEnglish ? "Could not sign in. Check the ID and try again." : "無法登入，請檢查 ID 後再試。"));
        return;
      }
      login({ voterId: data.user.voterId, voterName: data.user.voterName, countryName: data.user.countryName, adminLevel: data.user.adminLevel ?? 0 });
      window.location.assign(returnTo);
    } catch {
      setError(isEnglish ? "Could not reach the sign-in service. Please try again." : "目前無法連線至登入服務，請稍後再試。");
    } finally {
      setPasswordSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/20 py-16">
      <div className="container mx-auto px-4 max-w-md">
        <Card className="border-border/60 bg-white shadow-sm">
          <CardHeader className="text-center">
            <h1 className="text-2xl font-bold text-primary flex items-center justify-center gap-2 text-center">
              <KeyRound className="w-6 h-6" />{isEnglish ? "Sign in to FUMO" : "登入 FUMO 帳戶"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {isEnglish ? "Sign in with Discord, or use password sign-in if you are one of the two designated administrators." : "可使用 Discord 登入；僅指定的兩個管理員帳號另可使用密碼登入。"}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {discordMessage && <div className={`flex items-start gap-2 rounded-md p-3 ${discordResult === "login" || discordResult === "connected" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`} role={discordResult === "login" || discordResult === "connected" ? "status" : "alert"}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span className="text-sm">{isEnglish ? discordMessage.en : discordMessage.zh}</span></div>}
            <Button type="button" variant="outline" onClick={startDiscord} className="Button-solid w-full justify-center">
              <MessageCircle className="w-4 h-4" />{user ? (isEnglish ? "Connect Discord account" : "連結 Discord 帳戶") : (isEnglish ? "Continue with Discord" : "使用 Discord 登入")}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {isEnglish ? "Discord ID is checked against the existing FUMO registration list. The list itself is not changed by sign-in." : "登入時會核對既有 FUMO 註冊名單，不會修改名單內容。"}
            </p>
            {!user && <>
              <p className="text-center text-xs text-muted-foreground">{isEnglish ? "— Or administrator-only password sign-in —" : "— 或使用管理員專用密碼登入 —"}</p>
              <section className="rounded-md border border-border/70 bg-muted/20 p-4" aria-labelledby="admin-password-login-title">
                <h2 id="admin-password-login-title" className="text-sm font-semibold text-primary">{isEnglish ? "Administrator-only password sign-in" : "管理員專用密碼登入"}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {isEnglish ? "Only these two administrator Discord IDs are allowed. All other accounts must use Discord." : "僅限以下兩個管理員 Discord ID；其他帳號請使用 Discord 登入。"}
                  <br /><span className="font-mono">1454233406438248559</span>
                  <br /><span className="font-mono">962257272518635522</span>
                </p>
                <form className="mt-4 space-y-3" onSubmit={submitPasswordLogin}>
                  <label className="block text-sm font-medium" htmlFor="admin-password-login-id">{isEnglish ? "Administrator Discord ID" : "管理員 Discord ID"}
                    <input id="admin-password-login-id" name="username" type="text" inputMode="numeric" autoComplete="username" pattern="[0-9]{17,20}" maxLength={20} required value={passwordLoginId} onChange={event => setPasswordLoginId(event.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" />
                  </label>
                  <label className="block text-sm font-medium" htmlFor="admin-password-login-password">{isEnglish ? "Password" : "密碼"}
                    <input id="admin-password-login-password" name="password" type="password" autoComplete="current-password" maxLength={256} required value={password} onChange={event => setPassword(event.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" />
                  </label>
                  <Button type="submit" className="w-full justify-center" disabled={passwordSubmitting}>
                    {passwordSubmitting ? (isEnglish ? "Signing in…" : "登入中…") : (isEnglish ? "Sign in with password (administrators only)" : "使用密碼登入（僅限管理員）")}
                  </Button>
                </form>
              </section>
            </>}
            {error && <div className="flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-md" role="alert"><AlertTriangle className="w-4 h-4 shrink-0" /><span className="text-sm">{error}</span></div>}
            <p className="text-center text-sm text-muted-foreground">
              {isEnglish ? "New to FUMO?" : "尚未使用 Discord 註冊？"}{" "}
              <Link href="/register" className="text-primary font-medium hover:underline">{isEnglish ? "Create an account with Discord" : "使用 Discord 建立帳戶"}</Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
