"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Film,
  Gamepad2,
  Heart,
  History,
  Loader2,
  LogOut,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Tv,
} from "lucide-react";

import {
  avatarColorClasses,
  useAuth,
  userInitials,
} from "@/components/mediapulse/auth-provider";
import { CountryFlag } from "@/components/mediapulse/brand-icons";
import { MediaPulseLogo } from "@/components/mediapulse/logo";
import { MediaCard } from "@/components/mediapulse/media-card";
import { MediaShelf } from "@/components/mediapulse/media-shelf";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchWithRetry } from "@/lib/api";
import { AUTH_I18N } from "@/lib/auth-i18n";
import { LANGUAGE_OPTIONS, UI_TEXT } from "@/lib/i18n";
import {
  PROFILE_HANDOFF_KEY,
  type AvatarColor,
  type Category,
  type EpisodesTrackerResponse,
  type HistoryEntry,
  type LibraryEntry,
  type ListStatus,
  type Media,
  type ProfileHandoffPayload,
  type ProfileRecommendationsResponse,
  type Shelf,
  type SeriesEpisodeAlert,
  type SupportedLanguage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type ProfileTab = "overview" | "episodes" | "library" | "history" | "settings";
type LibraryFilter = "all" | "favorites" | "watchlist" | "completed";
type CategoryFilter = "all" | Category;

const AVATAR_COLORS: AvatarColor[] = [
  "indigo",
  "emerald",
  "amber",
  "rose",
  "cyan",
  "violet",
];

function formatEpCode(season: number, episode: number): string {
  const s = String(Math.max(0, season)).padStart(2, "0");
  const e = String(Math.max(0, episode)).padStart(2, "0");
  return `S${s}E${e}`;
}

export default function ProfilePage() {
  const router = useRouter();
  const {
    user,
    authLoading,
    libraryMap,
    libraryVersion,
    episodeBadgeCount,
    logout,
    updateProfile,
    changePassword,
    updateListStatus,
    refreshEpisodesBadge,
  } = useAuth();

  const [tab, setTab] = useState<ProfileTab>("overview");
  const [language, setLanguage] = useState<SupportedLanguage>("tr");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [langOpen, setLangOpen] = useState(false);

  // Library filters
  const [libFilter, setLibFilter] = useState<LibraryFilter>("all");
  const [catFilter, setCatFilter] = useState<CategoryFilter>("all");

  // Remote personalized data
  const [recs, setRecs] = useState<ProfileRecommendationsResponse | null>(null);
  const [recsLoading, setRecsLoading] = useState(true);
  const [episodes, setEpisodes] = useState<EpisodesTrackerResponse | null>(
    null,
  );
  const [episodesLoading, setEpisodesLoading] = useState(true);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  // Settings form state
  const [displayName, setDisplayName] = useState("");
  const [avatarColor, setAvatarColor] = useState<AvatarColor>("indigo");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const langMenuRef = useRef<HTMLDivElement>(null);
  const copy = AUTH_I18N[language];

  const personalShelf = useMemo<Shelf | null>(() => {
    if (!recs || recs.shelves.length === 0) return null;
    const seen = new Set<string>();
    const items = recs.shelves
      .flatMap((shelf) => shelf.items)
      .filter((item) => {
        const key = `${item.category}:${item.external_id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    if (items.length === 0) return null;
    return {
      id: "personal",
      title: copy.personalSectionTitle,
      subtitle: "",
      items,
    };
  }, [recs, copy.personalSectionTitle]);
  const ui = UI_TEXT[language];
  const currentLang =
    LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];

  // Hydrate query tab, language, and theme
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reqTab = params.get("tab") as ProfileTab | null;
    if (
      reqTab &&
      ["overview", "episodes", "library", "history", "settings"].includes(
        reqTab,
      )
    ) {
      setTab(reqTab);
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

  // Redirect unauthenticated visitors to /auth
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?mode=login&next=/profile");
    }
  }, [authLoading, router, user]);

  // Sync settings inputs with user profile
  useEffect(() => {
    if (!user) return;
    setDisplayName(user.display_name);
    setAvatarColor(user.avatar_color || "indigo");
  }, [user]);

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

  const loadPersonalData = useCallback(async () => {
    if (!user) return;
    setRecsLoading(true);
    setEpisodesLoading(true);
    setHistoryLoading(true);

    void (async () => {
      try {
        const res = await fetchWithRetry(
          `${API_URL}/api/profile/recommendations?language=${language}`,
        );
        if (res.ok) {
          setRecs((await res.json()) as ProfileRecommendationsResponse);
        }
      } catch {
        // Ignore transient failure
      } finally {
        setRecsLoading(false);
      }
    })();

    void (async () => {
      try {
        const res = await fetchWithRetry(
          `${API_URL}/api/profile/episodes?language=${language}`,
        );
        if (res.ok) {
          setEpisodes((await res.json()) as EpisodesTrackerResponse);
        }
      } catch {
        // Ignore transient failure
      } finally {
        setEpisodesLoading(false);
      }
    })();

    void (async () => {
      try {
        const res = await fetchWithRetry(
          `${API_URL}/api/profile/history?limit=60`,
        );
        if (res.ok) {
          setHistory((await res.json()) as HistoryEntry[]);
        }
      } catch {
        // Ignore transient failure
      } finally {
        setHistoryLoading(false);
      }
    })();
  }, [language, user]);

  useEffect(() => {
    if (!user) return;
    void loadPersonalData();
  }, [libraryVersion, loadPersonalData, user]);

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

  function openMediaOnHome(item: Media) {
    const payload: ProfileHandoffPayload = { kind: "media", media: item };
    window.sessionStorage.setItem(
      PROFILE_HANDOFF_KEY,
      JSON.stringify(payload),
    );
    router.push("/");
  }

  function openSearchOnHome(category: Category, query: string) {
    const payload: ProfileHandoffPayload = {
      kind: "search",
      category,
      query,
    };
    window.sessionStorage.setItem(
      PROFILE_HANDOFF_KEY,
      JSON.stringify(payload),
    );
    router.push("/");
  }

  const libraryEntries = useMemo(() => {
    return Object.values(libraryMap).sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at),
    );
  }, [libraryMap]);

  const counts = useMemo(() => {
    let favorites = 0;
    let watchlist = 0;
    let completed = 0;
    for (const item of libraryEntries) {
      if (item.is_favorite) favorites += 1;
      if (item.list_status === "watchlist") watchlist += 1;
      if (item.list_status === "completed") completed += 1;
    }
    return { favorites, watchlist, completed, total: libraryEntries.length };
  }, [libraryEntries]);

  const filteredLibrary = useMemo(() => {
    return libraryEntries.filter((entry) => {
      if (catFilter !== "all" && entry.category !== catFilter) return false;
      if (libFilter === "favorites") return entry.is_favorite;
      if (libFilter === "watchlist") return entry.list_status === "watchlist";
      if (libFilter === "completed") return entry.list_status === "completed";
      return true;
    });
  }, [catFilter, libFilter, libraryEntries]);

  async function handleDeleteHistoryItem(entryId: string) {
    try {
      const res = await fetchWithRetry(
        `${API_URL}/api/profile/history/${entryId}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== entryId));
      }
    } catch {
      // Ignore error
    }
  }

  async function handleClearAllHistory() {
    try {
      const res = await fetchWithRetry(`${API_URL}/api/profile/history`, {
        method: "DELETE",
      });
      if (res.ok) {
        setHistory([]);
      }
    } catch {
      // Ignore error
    }
  }

  async function handleToggleHistoryPrivacy() {
    if (!user) return;
    try {
      await updateProfile({ history_enabled: !user.history_enabled });
    } catch {
      // Ignore error
    }
  }

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setProfileNotice(null);
    setProfileError(null);
    setSavingProfile(true);
    try {
      await updateProfile({
        display_name: displayName.trim(),
        avatar_color: avatarColor,
        preferred_language: language,
      });
      setProfileNotice(copy.profileSaved);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Profil güncellenemedi.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPasswordNotice(null);
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError(copy.passwordLengthError);
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setPasswordNotice(copy.passwordUpdated);
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Şifre güncellenemedi.",
      );
    } finally {
      setSavingPassword(false);
    }
  }

  function renderEpisodeAlertCard(alert: SeriesEpisodeAlert) {
    const label =
      alert.alert_kind === "recent"
        ? alert.days_delta === 0
          ? copy.airedToday
          : copy.airedDaysAgo(Math.abs(alert.days_delta))
        : copy.airsInDays(alert.days_delta);

    return (
      <button
        key={`${alert.alert_kind}:${alert.external_id}:${alert.episode.season_number}:${alert.episode.episode_number}`}
        type="button"
        data-testid={`episode-alert-${alert.external_id}`}
        onClick={() =>
          openMediaOnHome({
            category: "series",
            source: "tmdb",
            external_id: alert.external_id,
            title: alert.series_title,
            release_date: alert.episode.air_date,
            image_url: alert.poster_url,
          })
        }
        className="group flex items-start gap-3.5 rounded-xl border border-border bg-card p-3.5 text-left transition-all hover:border-foreground/35 hover:shadow-sm cursor-pointer"
      >
        {alert.poster_url ? (
          <img
            src={alert.poster_url}
            alt=""
            className="h-20 w-14 shrink-0 rounded-lg border border-border object-cover"
          />
        ) : (
          <span className="grid h-20 w-14 shrink-0 place-items-center rounded-lg border border-border bg-secondary">
            <Tv className="size-5 text-muted-foreground" />
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                alert.alert_kind === "recent"
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
              )}
            >
              <Calendar className="size-2.5" />
              {label}
            </span>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
              {formatEpCode(
                alert.episode.season_number,
                alert.episode.episode_number,
              )}
            </span>
          </div>

          <h3 className="truncate font-display text-sm font-semibold text-foreground group-hover:underline">
            {alert.series_title}
          </h3>
          {alert.episode.name && (
            <p className="truncate text-xs font-medium text-foreground/85">
              {alert.episode.name}
            </p>
          )}
          {alert.episode.air_date && (
            <p className="font-mono text-[11px] text-muted-foreground">
              {alert.episode.air_date}
            </p>
          )}
        </div>
      </button>
    );
  }

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const combinedAlerts = [
    ...(episodes?.recent_episodes ?? []),
    ...(episodes?.upcoming_episodes ?? []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <MediaPulseLogo onClick={() => router.push("/")} />
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => router.push("/")}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <ArrowLeft className="size-3.5" />
              <span>{copy.backToDiscover}</span>
            </Button>

            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((o) => !o)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer"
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

            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="profile-logout-button"
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="h-8 gap-1.5 text-xs cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">{copy.signOut}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        dir={language === "ar" ? "rtl" : "ltr"}
        className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-7 sm:px-6"
      >
        {/* Profile Hero Card */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt=""
                  className="size-16 rounded-2xl border border-border object-cover shadow-sm"
                />
              ) : (
                <span
                  className={cn(
                    "grid size-16 shrink-0 place-items-center rounded-2xl font-display text-xl font-bold shadow-sm",
                    avatarColorClasses(user.avatar_color),
                  )}
                >
                  {userInitials(user.display_name, user.email)}
                </span>
              )}
              <div className="min-w-0">
                <h1
                  data-testid="profile-display-name"
                  className="truncate font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl"
                >
                  {user.display_name}
                </h1>
                <p className="truncate text-xs text-muted-foreground">
                  {user.email}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {copy.profileSubtitle}
                </p>
              </div>
            </div>

            {/* Stat Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setTab("library");
                  setLibFilter("favorites");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium transition-colors hover:border-foreground/30 cursor-pointer"
              >
                <Heart className="size-3.5 text-rose-500 fill-rose-500" />
                <span className="font-mono font-bold">{counts.favorites}</span>
                <span className="text-muted-foreground">
                  {copy.filterFavorites}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTab("library");
                  setLibFilter("watchlist");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium transition-colors hover:border-foreground/30 cursor-pointer"
              >
                <Bookmark className="size-3.5 text-amber-500" />
                <span className="font-mono font-bold">{counts.watchlist}</span>
                <span className="text-muted-foreground">
                  {copy.filterWatchlist}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTab("library");
                  setLibFilter("completed");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium transition-colors hover:border-foreground/30 cursor-pointer"
              >
                <CheckCircle2 className="size-3.5 text-emerald-500" />
                <span className="font-mono font-bold">{counts.completed}</span>
                <span className="text-muted-foreground">
                  {copy.filterCompleted}
                </span>
              </button>

              {episodeBadgeCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTab("episodes")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500 cursor-pointer"
                >
                  <Bell className="size-3.5" />
                  <span className="font-mono">{episodeBadgeCount}</span>
                  <span>{copy.tabEpisodes}</span>
                </button>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div
            role="tablist"
            className="mt-6 flex flex-wrap gap-1.5 border-t border-border pt-4"
          >
            {(
              [
                { id: "overview", label: copy.tabOverview, icon: Sparkles },
                {
                  id: "episodes",
                  label: copy.tabEpisodes,
                  icon: Tv,
                  badge: episodeBadgeCount,
                },
                {
                  id: "library",
                  label: copy.tabLibrary,
                  icon: Heart,
                  badge: counts.total,
                },
                { id: "history", label: copy.tabHistory, icon: History },
                { id: "settings", label: copy.tabSettings, icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`profile-tab-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{item.label}</span>
                  {"badge" in item &&
                    item.badge !== undefined &&
                    item.badge > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.2 font-mono text-[10px]",
                          active
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-secondary text-foreground",
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                </button>
              );
            })}
          </div>
        </section>

        {/* TAB 1: OVERVIEW (SANA ÖZEL + YENİ BÖLÜM ÖZETİ) */}
        {tab === "overview" && (
          <div className="space-y-7" data-testid="profile-panel-overview">
            {combinedAlerts.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    {copy.tabEpisodes}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab("episodes")}
                    className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {ui.showAll} →
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {combinedAlerts.slice(0, 3).map(renderEpisodeAlertCard)}
                </div>
              </section>
            )}

            {recsLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-6 w-56" />
                <div className="flex gap-4 overflow-hidden">
                  {Array.from({ length: 5 }, (__, cIdx) => (
                    <Skeleton
                      key={cIdx}
                      className="h-56 w-40 shrink-0 rounded-lg"
                    />
                  ))}
                </div>
              </div>
            ) : personalShelf ? (
              <div className="space-y-3">
                <MediaShelf
                  shelf={personalShelf}
                  language={language}
                  selected={null}
                  onSelectMedia={(item) => openMediaOnHome(item)}
                  onShowAll={() => setTab("library")}
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
                <Sparkles className="mx-auto mb-3 size-8 text-muted-foreground" />
                <p className="mx-auto max-w-md text-sm text-muted-foreground">
                  {copy.emptyRecommendations}
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => router.push("/")}
                  className="mt-4 cursor-pointer"
                >
                  {copy.backToDiscover}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: EPISODES TRACKER */}
        {tab === "episodes" && (
          <div className="space-y-6" data-testid="profile-panel-episodes">
            {episodesLoading ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }, (_, idx) => (
                  <Skeleton key={idx} className="h-28 rounded-xl" />
                ))}
              </div>
            ) : !episodes || episodes.tracked_series.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
                <Tv className="mx-auto mb-3 size-8 text-muted-foreground" />
                <p className="mx-auto max-w-md text-sm text-muted-foreground">
                  {copy.emptyEpisodes}
                </p>
              </div>
            ) : (
              <>
                {episodes.recent_episodes.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="font-display text-base font-semibold text-foreground">
                      {copy.recentEpisodesTitle}
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {episodes.recent_episodes.map(renderEpisodeAlertCard)}
                    </div>
                  </section>
                )}

                {episodes.upcoming_episodes.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="font-display text-base font-semibold text-foreground">
                      {copy.upcomingEpisodesTitle}
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {episodes.upcoming_episodes.map(renderEpisodeAlertCard)}
                    </div>
                  </section>
                )}

                <section className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-foreground">
                    {copy.trackedSeriesTitle}
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {episodes.tracked_series.map((sr) => (
                      <button
                        key={sr.external_id}
                        type="button"
                        onClick={() =>
                          openMediaOnHome({
                            category: "series",
                            source: "tmdb",
                            external_id: sr.external_id,
                            title: sr.series_title,
                            release_date: sr.last_episode?.air_date ?? "",
                            image_url: sr.poster_url,
                          })
                        }
                        className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 text-left transition-colors hover:border-foreground/35 cursor-pointer"
                      >
                        {sr.poster_url ? (
                          <img
                            src={sr.poster_url}
                            alt=""
                            className="h-16 w-11 shrink-0 rounded-md border border-border object-cover"
                          />
                        ) : (
                          <span className="grid h-16 w-11 shrink-0 place-items-center rounded-md border border-border bg-secondary">
                            <Tv className="size-4 text-muted-foreground" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <strong className="truncate text-sm font-semibold text-foreground">
                              {sr.series_title}
                            </strong>
                            {sr.has_new_alert && (
                              <span className="size-2 shrink-0 rounded-full bg-rose-500" />
                            )}
                          </div>
                          {sr.status && (
                            <p className="text-[11px] text-muted-foreground">
                              {sr.status}
                              {sr.number_of_seasons
                                ? ` · ${sr.number_of_seasons} Sezon`
                                : ""}
                            </p>
                          )}
                          {sr.next_episode?.air_date ? (
                            <p className="truncate font-mono text-[11px] text-amber-600 dark:text-amber-400">
                              {formatEpCode(
                                sr.next_episode.season_number,
                                sr.next_episode.episode_number,
                              )}{" "}
                              · {sr.next_episode.air_date}
                            </p>
                          ) : sr.last_episode?.air_date ? (
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                              {formatEpCode(
                                sr.last_episode.season_number,
                                sr.last_episode.episode_number,
                              )}{" "}
                              · {sr.last_episode.air_date}
                            </p>
                          ) : null}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* TAB 3: LIBRARY & FAVORITES */}
        {tab === "library" && (
          <div className="space-y-5" data-testid="profile-panel-library">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Status filter */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: copy.filterAll },
                    { id: "favorites", label: copy.filterFavorites },
                    { id: "watchlist", label: copy.filterWatchlist },
                    { id: "completed", label: copy.filterCompleted },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLibFilter(f.id)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      libFilter === f.id
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Category filter */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: copy.filterAll, icon: null },
                    {
                      id: "movie",
                      label: ui.categories.movie,
                      icon: Film,
                    },
                    {
                      id: "series",
                      label: ui.categories.series,
                      icon: Tv,
                    },
                    {
                      id: "game",
                      label: ui.categories.game,
                      icon: Gamepad2,
                    },
                  ] as const
                ).map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCatFilter(c.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        catFilter === c.id
                          ? "border-primary bg-secondary font-semibold text-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {Icon && <Icon className="size-3.5" />}
                      <span>{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredLibrary.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
                <Heart className="mx-auto mb-3 size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {copy.emptyLibrary}
                </p>
              </div>
            ) : (
              <div
                role="list"
                className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
              >
                {filteredLibrary.map((entry: LibraryEntry) => {
                  const mediaItem: Media = {
                    category: entry.category,
                    source: entry.source,
                    external_id: entry.external_id,
                    title: entry.title,
                    release_date: entry.release_date,
                    image_url:
                      entry.category === "game"
                        ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${entry.external_id}/library_600x900.jpg`
                        : entry.image_url,
                  };
                  return (
                    <div
                      key={`${entry.category}:${entry.external_id}`}
                      className="flex flex-col gap-2"
                    >
                      <MediaCard
                        item={mediaItem}
                        uniformPoster
                        onSelect={(picked) => openMediaOnHome(picked)}
                      />
                      <div className="flex items-center gap-1">
                        {(["watchlist", "completed"] as const).map((st) => {
                          const active = entry.list_status === st;
                          const next: ListStatus = active ? "none" : st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                void updateListStatus(mediaItem, next).then(
                                  () => {
                                    if (mediaItem.category === "series") {
                                      void refreshEpisodesBadge();
                                    }
                                  },
                                )
                              }
                              className={cn(
                                "flex-1 truncate rounded-md border px-1.5 py-1 text-[10px] font-medium transition-colors cursor-pointer",
                                active
                                  ? st === "completed"
                                    ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 font-semibold"
                                    : "border-amber-500/50 bg-amber-500/12 text-amber-600 dark:text-amber-400 font-semibold"
                                  : "border-border bg-card text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {st === "watchlist"
                                ? copy.filterWatchlist
                                : copy.filterCompleted}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SEARCH & VIEW HISTORY */}
        {tab === "history" && (
          <div className="space-y-4" data-testid="profile-panel-history">
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">
                  {copy.historyEnabledLabel}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {copy.historyEnabledDesc}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={user.history_enabled}
                  data-testid="history-privacy-switch"
                  onClick={handleToggleHistoryPrivacy}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer",
                    user.history_enabled
                      ? "border-emerald-500 bg-emerald-500"
                      : "border-border bg-secondary",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block size-4 rounded-full bg-white shadow transition-transform",
                      user.history_enabled ? "translate-x-5" : "translate-x-1",
                    )}
                  />
                </button>

                {history.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="clear-all-history-button"
                    onClick={handleClearAllHistory}
                    className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    <span>{copy.clearAllHistory}</span>
                  </Button>
                )}
              </div>
            </div>

            {historyLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }, (_, idx) => (
                  <Skeleton key={idx} className="h-14 rounded-xl" />
                ))}
              </div>
            ) : history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
                <Clock className="mx-auto mb-3 size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {copy.emptyHistory}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`history-row-${item.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (item.event_type === "search") {
                          openSearchOnHome(item.category, item.query_text);
                        } else {
                          openMediaOnHome({
                            category: item.category,
                            source:
                              item.source === "steam" ? "steam" : "tmdb",
                            external_id: item.external_id,
                            title: item.title,
                            release_date: item.release_date,
                            image_url: item.image_url,
                          });
                        }
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer hover:opacity-85"
                    >
                      {item.event_type === "search" ? (
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                          <Search className="size-4" />
                        </span>
                      ) : item.image_url ? (
                        <img
                          src={item.image_url}
                          alt=""
                          className="h-11 w-8 shrink-0 rounded border border-border object-cover"
                        />
                      ) : (
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                          <Sparkles className="size-4" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="text-[10px]">
                            {item.event_type === "search"
                              ? copy.historySearchTag
                              : copy.historyAnalyzeTag}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">
                            {ui.categories[item.category]}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                          {item.event_type === "search"
                            ? `“${item.query_text}”`
                            : item.title}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label="Sil"
                      onClick={() => handleDeleteHistoryItem(item.id)}
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: SETTINGS */}
        {tab === "settings" && (
          <div
            className="grid gap-6 md:grid-cols-2"
            data-testid="profile-panel-settings"
          >
            {/* Display Name & Avatar Color */}
            <form
              onSubmit={handleSaveProfile}
              className="space-y-4 rounded-2xl border border-border bg-card p-5"
            >
              <h2 className="font-display text-base font-semibold text-foreground">
                {copy.tabSettings}
              </h2>

              {profileNotice && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
                  <Check className="size-3.5" />
                  <span>{profileNotice}</span>
                </div>
              )}
              {profileError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertCircle className="size-3.5" />
                  <span>{profileError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="profile-name-input"
                  className="mb-1 block text-xs font-medium text-foreground"
                >
                  {copy.displayNameLabel}
                </label>
                <input
                  id="profile-name-input"
                  data-testid="settings-display-name-input"
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-foreground">
                  {copy.avatarColorLabel}
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      aria-label={col}
                      onClick={() => setAvatarColor(col)}
                      className={cn(
                        "grid size-9 place-items-center rounded-full transition-transform cursor-pointer",
                        avatarColorClasses(col),
                        avatarColor === col &&
                          "ring-2 ring-foreground ring-offset-2 ring-offset-card scale-105",
                      )}
                    >
                      {avatarColor === col && <Check className="size-4" />}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                data-testid="settings-save-profile-button"
                disabled={savingProfile}
                className="gap-2 text-xs cursor-pointer"
              >
                {savingProfile && <Loader2 className="size-3.5 animate-spin" />}
                <span>{copy.saveProfile}</span>
              </Button>
            </form>

            {/* Change Password */}
            <form
              onSubmit={handlePasswordSubmit}
              className="space-y-4 rounded-2xl border border-border bg-card p-5"
            >
              <h2 className="font-display text-base font-semibold text-foreground">
                {copy.changePasswordTitle}
              </h2>

              {passwordNotice && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
                  <Check className="size-3.5" />
                  <span>{passwordNotice}</span>
                </div>
              )}
              {passwordError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertCircle className="size-3.5" />
                  <span>{passwordError}</span>
                </div>
              )}

              {user.has_password && (
                <div>
                  <label
                    htmlFor="current-pw-input"
                    className="mb-1 block text-xs font-medium text-foreground"
                  >
                    {copy.currentPasswordLabel}
                  </label>
                  <input
                    id="current-pw-input"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="new-pw-input"
                  className="mb-1 block text-xs font-medium text-foreground"
                >
                  {copy.newPasswordLabel}
                </label>
                <input
                  id="new-pw-input"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={copy.passwordPlaceholder}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                variant="outline"
                disabled={savingPassword}
                className="gap-2 text-xs cursor-pointer"
              >
                {savingPassword && (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
                <span>{copy.updatePasswordBtn}</span>
              </Button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
