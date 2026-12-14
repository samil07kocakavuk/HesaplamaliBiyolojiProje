"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";

import { useAuth } from "@/components/mediapulse/auth-provider";
import { CountryFlag } from "@/components/mediapulse/brand-icons";
import { MediaPulseLogo } from "@/components/mediapulse/logo";
import { Button } from "@/components/ui/button";
import { AUTH_I18N } from "@/lib/auth-i18n";
import { LANGUAGE_OPTIONS } from "@/lib/i18n";
import type { SupportedLanguage } from "@/lib/types";
import { cn } from "@/lib/utils";

type GoogleOAuthTokenClient = {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
};

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { message?: string; type?: string }) => void;
          }) => GoogleOAuthTokenClient;
        };
      };
    };
  }
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.55 5.55 0 0 1-2.4 3.65v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.91Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.02c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.11A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27a7.18 7.18 0 0 1 0-4.54V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.29 6.62l3.99 3.11c.95-2.85 3.6-4.98 6.72-4.98Z"
      />
    </svg>
  );
}

export default function AuthPage() {
  const router = useRouter();
  const {
    user,
    authLoading,
    googleEnabled,
    googleClientId,
    pendingAction,
    login,
    register,
    loginWithGoogle,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [nextPath, setNextPath] = useState<string>("/");
  const [language, setLanguage] = useState<SupportedLanguage>("tr");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [langOpen, setLangOpen] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleScriptReady, setGoogleScriptReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const langMenuRef = useRef<HTMLDivElement>(null);
  const t = AUTH_I18N[language];
  const currentLang =
    LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];

  // Hydrate query params, saved language, and theme
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reqMode = params.get("mode");
    if (reqMode === "register" || reqMode === "login") {
      setMode(reqMode);
    }
    const reqNext = params.get("next");
    if (reqNext && reqNext.startsWith("/")) {
      setNextPath(reqNext);
    }

    const savedLang = window.localStorage.getItem("mediapulse_lang");
    if (
      savedLang &&
      ["tr", "en", "zh", "hi", "es", "ar"].includes(savedLang)
    ) {
      setLanguage(savedLang as SupportedLanguage);
      document.documentElement.lang = savedLang;
    }

    const savedTheme = window.localStorage.getItem("mediapulse_theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
  }, []);

  // Redirect already logged-in users smoothly
  useEffect(() => {
    if (!authLoading && user) {
      router.replace(nextPath || "/");
    }
  }, [authLoading, nextPath, router, user]);

  // Dynamically load Google Identity Services when GOOGLE_CLIENT_ID is present
  useEffect(() => {
    if (!googleEnabled || !googleClientId) return;
    if (window.google?.accounts?.oauth2) {
      setGoogleScriptReady(true);
      return;
    }

    const existing = document.getElementById("google-gsi-script");
    if (existing) {
      existing.addEventListener("load", () => setGoogleScriptReady(true));
      return;
    }

    const script = document.createElement("script");
    script.id = "google-gsi-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => setGoogleScriptReady(true);
    document.head.appendChild(script);
  }, [googleClientId, googleEnabled]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        langMenuRef.current &&
        !langMenuRef.current.contains(event.target as Node)
      ) {
        setLangOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function switchLanguage(next: SupportedLanguage) {
    setLanguage(next);
    setLangOpen(false);
    window.localStorage.setItem("mediapulse_lang", next);
    document.documentElement.lang = next;
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("mediapulse_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (mode === "register") {
      if (password.length < 8) {
        setError(t.passwordLengthError);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.passwordMismatchError);
        return;
      }
    }

    setSubmitting(true);
    try {
      const target =
        mode === "login"
          ? await login(email.trim(), password)
          : await register({
              email: email.trim(),
              password,
              display_name: displayName.trim(),
              preferred_language: language,
            });
      router.push(target !== "/" ? target : nextPath || "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "İşlem başarısız.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleGoogleClick() {
    setError(null);
    if (!googleEnabled || !googleClientId) {
      setError(t.googleNotConfiguredHint);
      return;
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!googleScriptReady || !oauth2) {
      setError("Google servisi yükleniyor, lütfen birkaç saniye sonra tekrar deneyin.");
      return;
    }

    setGoogleLoading(true);
    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "openid email profile",
        callback: (response) => {
          if (response.error || !response.access_token) {
            setGoogleLoading(false);
            if (response.error !== "access_denied") {
              setError(
                response.error_description ||
                  "Google oturumu tamamlanamadı.",
              );
            }
            return;
          }
          void (async () => {
            try {
              const target = await loginWithGoogle({
                access_token: response.access_token,
              });
              router.push(target !== "/" ? target : nextPath || "/");
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : "Google ile giriş başarısız.",
              );
            } finally {
              setGoogleLoading(false);
            }
          })();
        },
        error_callback: () => {
          setGoogleLoading(false);
        },
      });
      tokenClient.requestAccessToken({ prompt: "select_account" });
    } catch {
      setGoogleLoading(false);
      setError("Google giriş penceresi açılamadı.");
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <MediaPulseLogo onClick={() => router.push("/")} />
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => router.push("/")}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              <span>{t.backToDiscover}</span>
            </Button>

            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((o) => !o)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer"
                aria-label="Dil seçimi"
              >
                <CountryFlag code={currentLang.flag} className="h-3 w-4" />
                <span className="uppercase">{currentLang.code}</span>
                <ChevronDown className="size-3 text-muted-foreground" />
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-1.5 w-40 rounded-lg border border-border bg-popover p-1 shadow-lg z-50">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => switchLanguage(opt.code)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors cursor-pointer",
                        opt.code === language
                          ? "bg-secondary font-semibold text-foreground"
                          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                      )}
                    >
                      <CountryFlag code={opt.flag} className="h-3 w-4" />
                      <span>{opt.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Temayı değiştir"
              className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="size-3.5" />
              ) : (
                <Moon className="size-3.5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main
        id="main-content"
        dir={language === "ar" ? "rtl" : "ltr"}
        className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6"
      >
        <div className="w-full max-w-md space-y-5">
          {/* Pending Favorite Banner (Recommendation A) */}
          {pendingAction?.media && (
            <div
              data-testid="pending-favorite-banner"
              className="flex items-center gap-3.5 rounded-xl border border-primary/30 bg-card p-3.5 shadow-sm"
            >
              {pendingAction.media.image_url ? (
                <img
                  src={pendingAction.media.image_url}
                  alt=""
                  className="h-14 w-10 shrink-0 rounded-md border border-border object-cover"
                />
              ) : (
                <span className="grid h-14 w-10 shrink-0 place-items-center rounded-md border border-border bg-secondary">
                  <Heart className="size-4 text-rose-500" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {t.pendingFavoriteBanner}
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                  {pendingAction.media.title}
                  {pendingAction.media.release_date && (
                    <span className="ml-1.5 font-mono text-xs font-normal text-muted-foreground">
                      ({pendingAction.media.release_date.slice(0, 4)})
                    </span>
                  )}
                </p>
              </div>
            </div>
          )}

          <section className="rounded-2xl border border-border bg-card p-6 shadow-md sm:p-7">
            {/* Mode Tabs */}
            <div
              role="tablist"
              className="grid grid-cols-2 rounded-lg border border-border bg-secondary/60 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                data-testid="auth-tab-login"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={cn(
                  "rounded-md py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  mode === "login"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.signIn}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                data-testid="auth-tab-register"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={cn(
                  "rounded-md py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  mode === "register"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.signUp}
              </button>
            </div>

            {/* Heading */}
            <div className="mt-5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                <Sparkles className="size-3 text-primary" />
                <span>MediaPulse ID</span>
              </div>
              <h1 className="mt-2.5 font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {mode === "login" ? t.authHeadingLogin : t.authHeadingRegister}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {mode === "login" ? t.authSubLogin : t.authSubRegister}
              </p>
            </div>

            {/* Google Sign-In Button */}
            <div className="mt-5">
              <button
                type="button"
                data-testid="google-signin-button"
                disabled={submitting || googleLoading}
                onClick={handleGoogleClick}
                className={cn(
                  "flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-60",
                  !googleEnabled && "opacity-85",
                )}
              >
                {googleLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <GoogleMark />
                )}
                <span>{t.continueWithGoogle}</span>
              </button>
            </div>

            {/* Divider */}
            <div className="relative my-5 flex items-center">
              <div className="grow border-t border-border" />
              <span className="mx-3 shrink-0 text-[11px] uppercase tracking-wider text-muted-foreground">
                {t.orDivider}
              </span>
              <div className="grow border-t border-border" />
            </div>

            {/* Error Alert */}
            {error && (
              <div
                role="alert"
                data-testid="auth-error"
                className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Email / Password Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <div>
                  <label
                    htmlFor="auth-display-name"
                    className="mb-1 block text-xs font-medium text-foreground"
                  >
                    {t.displayNameLabel}
                  </label>
                  <input
                    id="auth-display-name"
                    data-testid="auth-input-name"
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t.displayNamePlaceholder}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs font-medium text-foreground"
                >
                  {t.emailLabel}
                </label>
                <input
                  id="auth-email"
                  data-testid="auth-input-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1 block text-xs font-medium text-foreground"
                >
                  {t.passwordLabel}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    data-testid="auth-input-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "register" ? 8 : 1}
                    maxLength={128}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className="h-10 w-full rounded-lg border border-border bg-background pl-3 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    className="absolute inset-y-0 right-0 flex items-center px-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === "register" && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="mb-1 block text-xs font-medium text-foreground"
                  >
                    {t.confirmPasswordLabel}
                  </label>
                  <input
                    id="auth-confirm-password"
                    data-testid="auth-input-confirm-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.confirmPasswordPlaceholder}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
              )}

              <Button
                type="submit"
                data-testid="auth-submit-button"
                disabled={submitting || googleLoading}
                className="mt-2 h-10 w-full gap-2 text-xs font-semibold cursor-pointer"
              >
                {submitting && <Loader2 className="size-4 animate-spin" />}
                <span>
                  {mode === "login" ? t.submitLogin : t.submitRegister}
                </span>
              </Button>
            </form>

            {/* Footer Switch Prompt */}
            <p className="mt-5 text-center text-xs text-muted-foreground">
              {mode === "login" ? t.noAccountPrompt : t.haveAccountPrompt}{" "}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setError(null);
                }}
                className="font-semibold text-foreground underline underline-offset-4 hover:opacity-80 cursor-pointer"
              >
                {mode === "login" ? t.signUp : t.signIn}
              </button>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
