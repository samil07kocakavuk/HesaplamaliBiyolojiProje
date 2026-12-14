"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronDown,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from "lucide-react";

import {
  avatarColorClasses,
  useAuth,
  userInitials,
} from "@/components/mediapulse/auth-provider";
import { CountryFlag } from "@/components/mediapulse/brand-icons";
import { MediaPulseLogo } from "@/components/mediapulse/logo";
import { Button } from "@/components/ui/button";
import { fetchWithRetry } from "@/lib/api";
import { AUTH_I18N } from "@/lib/auth-i18n";
import { LANGUAGE_OPTIONS, UI_TEXT } from "@/lib/i18n";
import type {
  Category,
  Media,
  SuggestPerson,
  SuggestResponse,
  SupportedLanguage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function TopBar({
  category,
  query,
  loading,
  hasActiveQuery,
  activeFilterCount,
  language,
  theme,
  mobileFiltersOpen,
  onToggleMobileFilters,
  onQueryChange,
  onSearchSubmit,
  onClearSearch,
  onSelectSuggestedMedia,
  onSelectSuggestedPerson,
  onSelectSuggestedStudio,
  onLanguageChange,
  onToggleTheme,
  onResetAll,
}: {
  category: Category;
  query: string;
  loading: "search" | "analyze" | null;
  hasActiveQuery: boolean;
  activeFilterCount: number;
  language: SupportedLanguage;
  theme: "dark" | "light";
  mobileFiltersOpen: boolean;
  onToggleMobileFilters: () => void;
  onQueryChange: (value: string) => void;
  onSearchSubmit: (event: React.FormEvent) => void;
  onClearSearch: () => void;
  onSelectSuggestedMedia: (item: Media) => void;
  onSelectSuggestedPerson: (person: SuggestPerson) => void;
  onSelectSuggestedStudio: (studio: string) => void;
  onLanguageChange: (next: SupportedLanguage) => void;
  onToggleTheme: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onResetAll: () => void;
}) {
  const t = UI_TEXT[language];
  const authCopy = AUTH_I18N[language];
  const router = useRouter();
  const { user, episodeBadgeCount, logout } = useAuth();
  const isDark = theme === "dark";
  const inputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLFormElement>(null);
  const langWrapRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [langOpen, setLangOpen] = useState(false);
  const [langMounted, setLangMounted] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestResponse | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const currentLang =
    LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    if (langOpen) {
      setLangMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setLangMounted(false), 240);
    return () => window.clearTimeout(timer);
  }, [langOpen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (event.target as HTMLElement | null)?.tagName ?? "",
        )
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      } else if (event.key === "Escape") {
        setSuggestOpen(false);
        setLangOpen(false);
        setUserMenuOpen(false);
      }
    }
    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSuggestOpen(false);
      }
      if (langWrapRef.current && !langWrapRef.current.contains(target)) {
        setLangOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, []);

  // Multi-entity live autocomplete
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions(null);
      setSuggestLoading(false);
      return;
    }
    let cancelled = false;
    let controller: AbortController | null = null;
    setSuggestLoading(true);
    const timer = window.setTimeout(async () => {
      controller = new AbortController();
      try {
        const params = new URLSearchParams({
          q: trimmed,
          category,
          language,
        });
        const res = await fetchWithRetry(
          `${API_URL}/api/suggest?${params}`,
          { signal: controller.signal },
          { attempts: 2, baseDelayMs: 200 },
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as SuggestResponse;
        if (!cancelled) {
          setSuggestions(data);
        }
      } catch {
        // Ignore aborted and transient network requests during typing
      } finally {
        if (!cancelled) setSuggestLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      controller?.abort();
      window.clearTimeout(timer);
    };
  }, [query, category, language]);

  const hasAnySuggestions = Boolean(
    suggestions &&
      (suggestions.media.length > 0 ||
        suggestions.people.length > 0 ||
        suggestions.studios.length > 0),
  );

  return (
    <header className="relative z-30 shrink-0 border-b border-border bg-card shadow-soft dark:shadow-none">
      <div className="grid min-h-14 grid-cols-2 items-center gap-3 px-4 py-2 md:grid-cols-[1fr_minmax(320px,540px)_1fr]">
        {/* Left: Mobile Filter Toggle + Brand Logo */}
        <div className="flex items-center gap-2.5 justify-self-start">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleMobileFilters}
            aria-expanded={mobileFiltersOpen}
            aria-label={t.filters}
            className="min-h-9 px-2.5 lg:hidden"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            <span className="text-xs">{t.filters}</span>
            {activeFilterCount > 0 && (
              <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>

          <MediaPulseLogo onClick={onResetAll} />
        </div>

        {/* Center: Mathematically Centered Multi-Entity Search Bar */}
        <form
          ref={searchWrapRef}
          onSubmit={(e) => {
            setSuggestOpen(false);
            onSearchSubmit(e);
          }}
          className="relative col-span-2 order-3 flex w-full items-center gap-2 md:col-span-1 md:order-2"
        >
          <div className="relative flex flex-1 items-center">
            <label htmlFor="media-search" className="sr-only">
              {t.searchPlaceholder[category]}
            </label>
            <Search
              className="pointer-events-none absolute left-3 size-4 -translate-y-[0.5px] text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="media-search"
              type="text"
              value={query}
              onFocus={() => setSuggestOpen(true)}
              onChange={(event) => {
                onQueryChange(event.target.value);
                setSuggestOpen(true);
              }}
              placeholder={t.searchPlaceholder[category]}
              autoComplete="off"
              className="h-10 w-full rounded-lg border border-border bg-background pr-14 pl-9 text-sm text-foreground placeholder:text-muted-foreground/75 transition-colors focus-visible:border-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
            {suggestLoading && (
              <Loader2
                className="pointer-events-none absolute right-9 size-3.5 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            )}
            {query || hasActiveQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSuggestions(null);
                  onClearSearch();
                }}
                aria-label={t.close}
                className="absolute right-1.5 grid size-7 place-items-center rounded-md text-muted-foreground transition-colors cursor-pointer hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 hidden rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block"
              >
                /
              </kbd>
            )}
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={loading !== null || !query.trim()}
            className="min-h-10 shrink-0 px-4 text-xs font-semibold"
          >
            {loading === "search" ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                <span>{t.searching}</span>
              </>
            ) : (
              <span>{t.searchButton}</span>
            )}
          </Button>

          {/* Snappy (180ms scale 0.95) Multi-Entity Suggestions Dropdown with Staggered Rows */}
          {suggestOpen && hasAnySuggestions && suggestions && (
            <div className="popover-snappy-in pane-scroll shadow-popover absolute top-[calc(100%+6px)] right-0 left-0 z-50 max-h-[420px] origin-top overflow-y-auto rounded-xl border border-border bg-popover p-2">
              {suggestions.people.length > 0 && (
                <div className="mb-2">
                  <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {t.suggestionsPeople}
                  </div>
                  {suggestions.people.map((person, idx) => (
                    <button
                      key={person.id}
                      type="button"
                      style={{ "--stagger-i": idx } as CSSProperties}
                      onClick={() => {
                        setSuggestOpen(false);
                        onSelectSuggestedPerson(person);
                      }}
                      className="stagger-row flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer hover:bg-secondary"
                    >
                      {person.profile_url ? (
                        <img
                          src={person.profile_url}
                          alt=""
                          className="size-8 shrink-0 rounded-full border border-border object-cover"
                        />
                      ) : (
                        <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-secondary text-muted-foreground">
                          <User className="size-4" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-xs font-semibold text-foreground">
                          {person.name}
                        </strong>
                        {person.known_for && (
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {person.known_for}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {suggestions.studios.length > 0 && (
                <div className="mb-2">
                  <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {t.suggestionsStudios}
                  </div>
                  {suggestions.studios.map((st, idx) => (
                    <button
                      key={st}
                      type="button"
                      style={{ "--stagger-i": idx } as CSSProperties}
                      onClick={() => {
                        setSuggestOpen(false);
                        onSelectSuggestedStudio(st);
                      }}
                      className="stagger-row flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors cursor-pointer hover:bg-secondary"
                    >
                      <Building2 className="size-4 text-muted-foreground" />
                      <span>{st}</span>
                    </button>
                  ))}
                </div>
              )}

              {suggestions.media.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {t.suggestionsTitles}
                  </div>
                  {suggestions.media.map((item, idx) => (
                    <button
                      key={`${item.category}:${item.external_id}`}
                      type="button"
                      style={{ "--stagger-i": idx } as CSSProperties}
                      onClick={() => {
                        setSuggestOpen(false);
                        onSelectSuggestedMedia(item);
                      }}
                      className="stagger-row flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer hover:bg-secondary"
                    >
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt=""
                          className={cn(
                            "shrink-0 rounded border border-border object-cover",
                            item.category === "game"
                              ? "w-14 aspect-[460/215]"
                              : "w-7 aspect-[2/3]",
                          )}
                        />
                      ) : (
                        <span className="grid size-7 shrink-0 place-items-center rounded border border-border bg-secondary text-[10px] font-semibold">
                          {item.title.slice(0, 2)}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-xs font-medium text-foreground">
                          {item.title}
                        </strong>
                        {item.release_date && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {item.release_date.slice(0, 4)}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>

        {/* Right: Equal-Width Backgroundless Theme Box (Blur Icon Swap: Moon+Dark Mode <-> Sun+Light Mode) + Flag Dropdown */}
        <div className="order-2 flex items-center gap-2 justify-self-end md:order-3">
          <button
            type="button"
            onClick={(e) => onToggleTheme(e)}
            aria-label={isDark ? t.themeLight : t.themeDark}
            title={isDark ? t.themeLight : t.themeDark}
            className="inline-flex h-9 min-w-[124px] shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-transparent px-2.5 text-xs font-medium text-foreground transition-colors duration-200 ease-in-out cursor-pointer hover:border-foreground/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* Blur-effect icon swap slot */}
            <span
              aria-hidden="true"
              className="relative grid size-4 shrink-0 place-items-center"
            >
              <Moon
                className={cn(
                  "col-start-1 row-start-1 size-3.5 -translate-y-[0.5px] transition-all duration-300 ease-in-out",
                  isDark
                    ? "scale-100 rotate-0 opacity-100 blur-none"
                    : "scale-75 -rotate-45 opacity-0 blur-[4px]",
                )}
              />
              <Sun
                className={cn(
                  "col-start-1 row-start-1 size-3.5 -translate-y-[0.5px] transition-all duration-300 ease-in-out",
                  !isDark
                    ? "scale-100 rotate-0 opacity-100 blur-none"
                    : "scale-75 rotate-45 opacity-0 blur-[4px]",
                )}
              />
            </span>

            <span className="min-w-[74px] text-center font-mono text-[11px] font-medium tracking-tight whitespace-nowrap">
              {isDark ? t.themeDarkLabel : t.themeLightLabel}
            </span>
          </button>

          <div
            ref={langWrapRef}
            className="relative"
            onMouseEnter={() => setLangOpen(true)}
            onMouseLeave={() => setLangOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              aria-expanded={langOpen}
              aria-haspopup="listbox"
              aria-label={`Dil: ${currentLang.name}`}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-transparent px-2.5 text-xs font-medium text-foreground transition-colors duration-150 cursor-pointer hover:border-foreground/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CountryFlag code={currentLang.flag} />
              <ChevronDown
                className={cn(
                  "size-3.5 translate-y-[0.5px] text-muted-foreground transition-transform duration-180 ease-in-out",
                  langOpen && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>

            {langMounted && (
              <div className="absolute top-full right-0 z-50 pt-1.5">
                <div
                  role="listbox"
                  aria-label="Dil seçimi"
                  className={cn(
                    "shadow-popover w-40 origin-top-right rounded-xl border border-border bg-popover p-1.5",
                    langOpen ? "popover-snappy-in" : "popover-slow-out pointer-events-none",
                  )}
                >
                  {LANGUAGE_OPTIONS.map((opt, idx) => {
                    const active = opt.code === language;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        style={{ "--stagger-i": idx } as CSSProperties}
                        onClick={() => {
                          onLanguageChange(opt.code);
                          setLangOpen(false);
                        }}
                        className={cn(
                          "stagger-row flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-xs transition-colors cursor-pointer",
                          active
                            ? "bg-primary font-semibold text-primary-foreground"
                            : "text-foreground hover:bg-secondary",
                        )}
                      >
                        <CountryFlag code={opt.flag} />
                        <span className="flex-1 text-right">{opt.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Auth / Personal Profile Action + Episode Notification Badge */}
          {user ? (
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                data-testid="topbar-profile-button"
                onClick={() => setUserMenuOpen((open) => !open)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                className="relative inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-transparent px-2 text-xs font-medium text-foreground transition-colors cursor-pointer hover:border-foreground/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt=""
                    className="size-6 rounded-full object-cover"
                  />
                ) : (
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold tracking-tight",
                      avatarColorClasses(user.avatar_color),
                    )}
                  >
                    {userInitials(user.display_name, user.email)}
                  </span>
                )}
                <span className="hidden max-w-[96px] truncate sm:inline">
                  {user.display_name}
                </span>

                {episodeBadgeCount > 0 && (
                  <span
                    data-testid="episode-notification-badge"
                    title={authCopy.newEpisodesBadge}
                    className="absolute -top-1.5 -right-1.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white shadow-sm"
                  >
                    {episodeBadgeCount}
                  </span>
                )}
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="shadow-popover absolute top-full right-0 z-50 mt-1.5 w-56 rounded-xl border border-border bg-popover p-1.5"
                >
                  <div className="border-b border-border px-2.5 py-2">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {user.display_name}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {user.email}
                    </p>
                  </div>

                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-profile-link"
                      onClick={() => {
                        setUserMenuOpen(false);
                        router.push("/profile");
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <User className="size-3.5 text-muted-foreground" />
                        <span>{authCopy.myProfile}</span>
                      </span>
                      {episodeBadgeCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-500">
                          <Bell className="size-2.5" />
                          {episodeBadgeCount}
                        </span>
                      )}
                    </button>

                    {episodeBadgeCount > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserMenuOpen(false);
                          router.push("/profile?tab=episodes");
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-500 transition-colors hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Bell className="size-3.5" />
                        <span>{authCopy.tabEpisodes}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-logout-button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
                    >
                      <LogOut className="size-3.5" />
                      <span>{authCopy.signOut}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              data-testid="topbar-login-button"
              onClick={() => router.push("/auth?mode=login")}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity cursor-pointer hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogIn className="size-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">{authCopy.signIn}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
