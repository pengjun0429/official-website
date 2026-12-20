import { MessageCircle, UserPlus } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { discordOAuthStartUrl } from "@/lib/api";
import './css/styles.css'

export default function Register() {
  const { isEnglish } = useLanguage();
  const startDiscordRegistration = () => window.location.assign(discordOAuthStartUrl("login"));

  return (
    <div className="min-h-screen bg-muted/20 py-16">
      <div className="container mx-auto px-4 max-w-md">
        <Card className="border-border/60 bg-white shadow-sm">
          <CardHeader className="text-center">
            <h1 className="text-2xl font-bold text-primary flex items-center justify-center gap-2 text-center">
              <UserPlus className="w-6 h-6" />{isEnglish ? "Create a FUMO account" : "註冊 FUMO 帳戶"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {isEnglish ? "Create or access your account with Discord. Your Discord ID must already appear in FUMO's official registration sheet." : "僅使用 Discord 建立或登入帳戶；你的 Discord ID 必須已列於 FUMO 官方註冊名單。"}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button type="button" variant="outline" onClick={startDiscordRegistration} className="w-full min-h-11 gap-2 Button-solid justify-center">
              <MessageCircle className="w-4 h-4" />{isEnglish ? "Continue with Discord" : "使用 Discord 註冊／登入"}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {isEnglish ? "The website checks your Discord ID against the existing registration list. Signing in does not change that list." : "網站會以 Discord ID 核對既有註冊名單；登入流程不會修改名單。"}
            </p>
            <p className="text-center text-sm text-muted-foreground">
              {isEnglish ? "Already have an account?" : "已經有帳戶？"}{" "}
              <Link href="/login" className="text-primary font-medium hover:underline">{isEnglish ? "Sign in with Discord" : "使用 Discord 登入"}</Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
