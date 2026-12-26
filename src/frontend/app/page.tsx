"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import { ArrowLeft, Bell, Calendar, ChevronDown, Loader2, X } from "lucide-react";

import { useAuth } from "@/components/mediapulse/auth-provider";
import { ErrorStateCard } from "@/components/mediapulse/error-state";
import { FilterSidebar } from "@/components/mediapulse/filter-sidebar";
import { MediaCard } from "@/components/mediapulse/media-card";
import { MediaShelf } from "@/components/mediapulse/media-shelf";
import { PreviewPanel } from "@/components/mediapulse/preview-panel";
import { SiteFooter } from "@/components/mediapulse/site-footer";
import { TopBar } from "@/components/mediapulse/top-bar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchWithRetry } from "@/lib/api";
import { AUTH_I18N } from "@/lib/auth-i18n";
import { COUNTRY_CATALOG, UI_TEXT, awardFullLabel, genreLabel } from "@/lib/i18n";
import {
  DEFAULT_FILTERS,
  PROFILE_HANDOFF_KEY,
  PROVIDER_FILTER_ITEMS,
  getProvidersForRegion,
  type AnalysisResponse,
  type CatalogPage,
  type Category,
  type EpisodesTrackerResponse,
  type FilterState,
  type Media,
  type PersonCredit,
  type PreviewResponse,
  type ProfileHandoffPayload,
  type ProfileRecommendationsResponse,
  type RegionCode,
  type SeriesEpisodeAlert,
  type Shelf,
  type ShelvesResponse,
  type SuggestPerson,
  type SupportedLanguage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function HomePage() {
  const router = useRouter();
  const { user, libraryVersion } = useAuth();
  const [category, setCategory] = useState<Category>("movie");
  const [language, setLanguage] = useState<SupportedLanguage>("tr");
  const [region, setRegion] = useState<RegionCode>("TR");
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const [personalShelves, setPersonalShelves] = useState<Shelf[]>([]);
  const [seriesEpisodeAlerts, setSeriesEpisodeAlerts] = useState<
    SeriesEpisodeAlert[]
  >([]);

  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [pageSize, setPageSize] = useState<number>(24);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Curated Shelves
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [shelvesLoading, setShelvesLoading] = useState(true);
  const [shelvesError, setShelvesError] = useState<string | null>(null);

  // Paginated Discover Grid
  const [activeShelfGrid, setActiveShelfGrid] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [gridItems, setGridItems] = useState<Media[]>([]);
  const [gridOffset, setGridOffset] = useState(0);
  const [gridHasMore, setGridHasMore] = useState(false);
  const [gridLoading, setGridLoading] = useState(false);
  const [gridMoreLoading, setGridMoreLoading] = useState(false);
  const [gridError, setGridError] = useState<string | null>(null);

  // Selection, Floating Preview & Auto-Analyzing Leftward Expansion
  const [selected, setSelected] = useState<Media | null>(null);
  const [originShelf, setOriginShelf] = useState<{
    id?: string;
    title: string;
    items: Media[];
  } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [loading, setLoading] = useState<"search" | "analyze" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSpoilers, setShowSpoilers] = useState(false);
  const [analysisFeedback, setAnalysisFeedback] = useState({ up: 0, down: 0 });
  const [analysisVote, setAnalysisVote] = useState<"up" | "down" | null>(null);

  // Rubber-band overscroll state ONLY on posters container (Footer stays rock-solid!)
  const centerScrollRef = useRef<HTMLDivElement>(null);
  const [overscrollStretch, setOverscrollStretch] = useState(0);
  const stretchResetTimer = useRef<number | null>(null);

  const discoverReqId = useRef(0);
  const shelvesReqId = useRef(0);
  const previewReqId = useRef(0);
  const analysisReqId = useRef(0);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const [shelvesReloadTick, setShelvesReloadTick] = useState(0);
  const [previewReloadTick, setPreviewReloadTick] = useState(0);
  const [stageExiting, setStageExiting] = useState(false);
  const stageTimerRef = useRef<number | null>(null);

  const t = UI_TEXT[language];
  const authCopy = AUTH_I18N[language];

  function handleLanguageChange(next: SupportedLanguage) {
    setLanguage(next);
    localStorage.setItem("mediapulse_lang", next);
  }

  // Sync theme class on <html>, persisted language/region & profile handoff
  useEffect(() => {
    const saved = localStorage.getItem("mediapulse_theme");
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
      document.documentElement.classList.toggle("dark", saved === "dark");
    }
    const savedLang = localStorage.getItem("mediapulse_lang");
    if (
      savedLang &&
      ["tr", "en", "zh", "hi", "es", "ar"].includes(savedLang)
    ) {
      setLanguage(savedLang as SupportedLanguage);
    }
    const savedRegion = localStorage.getItem("mediapulse_region");
    if (
      savedRegion &&
      COUNTRY_CATALOG.some((item) => item.code === savedRegion)
    ) {
      setRegion(savedRegion as RegionCode);
    }

    try {
      const rawHandoff = sessionStorage.getItem(PROFILE_HANDOFF_KEY);
      if (rawHandoff) {
        sessionStorage.removeItem(PROFILE_HANDOFF_KEY);
        const handoff = JSON.parse(rawHandoff) as ProfileHandoffPayload;
        if (handoff.kind === "media" && handoff.media) {
          setCategory(handoff.media.category);
          setSelected(handoff.media);
        } else if (handoff.kind === "search" && handoff.query) {
          setCategory(handoff.category);
          setQuery(handoff.query);
          setSubmittedQuery(handoff.query);
        }
      }
    } catch {
      // Ignore invalid handoff state
    }
  }, []);

  function handleRegionChange(next: RegionCode) {
    setRegion(next);
    localStorage.setItem("mediapulse_region", next);
    if (filters.provider) {
      const validIds = new Set(getProvidersForRegion(next).map((p) => p.id));
      if (!validIds.has(filters.provider)) {
        setFilters((prev) => ({ ...prev, provider: "" }));
      }
    }
  }

  function toggleTheme(event?: React.MouseEvent<HTMLButtonElement>) {
    const next = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;

    const applySwitch = () => {
      flushSync(() => {
        setTheme(next);
      });
      localStorage.setItem("mediapulse_theme", next);
      root.classList.toggle("dark", next === "dark");
    };

    const isMobileOrCoarse =
      window.innerWidth < 1024 ||
      window.matchMedia("(pointer: coarse)").matches;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (isMobileOrCoarse || prefersReduced) {
      applySwitch();
      return;
    }

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (docWithVT.startViewTransition && event) {
      const rect = event.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      const transition = docWithVT.startViewTransition(applySwitch);
      transition.ready
        .then(() => {
          root.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 500,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => {});
    } else {
      root.classList.add("theme-transitioning");
      window.setTimeout(() => {
        root.classList.remove("theme-transitioning");
      }, 480);
      applySwitch();
    }
  }

  // Sync <html lang> and dir (Arabic supports natural reading while preserving 3-pane geometry)
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Rubber-band overscroll physics on posters container when wheel pushes past bottom
  useEffect(() => {
    const scroller = centerScrollRef.current;
    if (!scroller) return;

    function onWheel(event: WheelEvent) {
      if (!scroller) return;
      const atBottom =
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      if (atBottom && event.deltaY > 0) {
        setOverscrollStretch((prev) =>
          Math.min(28, prev + event.deltaY * 0.14),
        );
        if (stretchResetTimer.current) {
          window.clearTimeout(stretchResetTimer.current);
        }
        stretchResetTimer.current = window.setTimeout(() => {
          setOverscrollStretch(0);
        }, 160);
      } else if (overscrollStretch !== 0 && event.deltaY < 0) {
        setOverscrollStretch(0);
      }
    }

    scroller.addEventListener("wheel", onWheel, { passive: true });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, [overscrollStretch]);

  // Lock background document scroll when mobile preview/analysis overlay is open
  useEffect(() => {
    if (!selected || typeof window === "undefined") return;
    if (window.innerWidth >= 1024) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selected]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.genre) count += filters.genre.split(",").filter(Boolean).length;
    if (filters.award) count += 1;
    if (filters.personId) count += 1;
    if (filters.studio) count += 1;
    if (filters.yearFrom || filters.yearTo) count += 1;
    if (filters.sortBy) count += 1;
    if (filters.provider) count += 1;
    if (filters.minRating) count += 1;
    return count;
  }, [filters]);

  const isGridMode =
    Boolean(submittedQuery) || activeFilterCount > 0 || Boolean(activeShelfGrid);

  const viewKey = selected
    ? isExpanded
      ? `expanded:${selected.category}:${selected.external_id}`
      : `preview:${selected.category}:${selected.external_id}`
    : isGridMode
      ? "grid"
      : "home";
  const prevViewKeyRef = useRef<string | null>(null);
  const isPoppingHistoryRef = useRef(false);

  useEffect(() => {
    if (prevViewKeyRef.current === null) {
      window.history.replaceState({ mpView: viewKey }, "");
      prevViewKeyRef.current = viewKey;
      return;
    }
    if (viewKey === prevViewKeyRef.current) return;
    prevViewKeyRef.current = viewKey;

    if (isPoppingHistoryRef.current) {
      isPoppingHistoryRef.current = false;
      return;
    }
    if (viewKey !== "home") {
      window.history.pushState(
        {
          mpView: viewKey,
          category,
          selected,
          isExpanded,
          filters,
          submittedQuery,
          activeShelfGrid,
        },
        "",
      );
    }
  }, [
    viewKey,
    category,
    selected,
    isExpanded,
    filters,
    submittedQuery,
    activeShelfGrid,
  ]);

  useEffect(() => {
    function handlePopState(event: PopStateEvent) {
      const st = event.state as {
        mpView?: string;
        category?: Category;
        selected?: Media | null;
        isExpanded?: boolean;
        filters?: FilterState;
        submittedQuery?: string;
        activeShelfGrid?: { id: string; title: string } | null;
      } | null;

      isPoppingHistoryRef.current = true;

      if (!st || !st.mpView || st.mpView === "home") {
        cancelAnalysis();
        setIsExpanded(false);
        setSelected(null);
        setQuery("");
        setSubmittedQuery("");
        setFilters(DEFAULT_FILTERS);
        setActiveShelfGrid(null);
        return;
      }

      if (st.category) {
        setCategory(st.category);
      }

      if (st.mpView.startsWith("expanded:") && st.selected) {
        setSelected(st.selected);
        setIsExpanded(true);
      } else if (st.mpView.startsWith("preview:") && st.selected) {
        setIsExpanded(false);
        setSelected(st.selected);
      } else if (st.mpView === "grid") {
        cancelAnalysis();
        setIsExpanded(false);
        setSelected(null);
        setFilters(st.filters ?? DEFAULT_FILTERS);
        setSubmittedQuery(st.submittedQuery ?? "");
        setQuery(st.submittedQuery ?? "");
        setActiveShelfGrid(st.activeShelfGrid ?? null);
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Load Curated Region- & Language-Aware Shelves
  useEffect(() => {
    if (isGridMode) return;
    const reqId = ++shelvesReqId.current;
    setShelvesLoading(true);
    setShelvesError(null);

    void (async () => {
      try {
        const params = new URLSearchParams({
          category,
          language,
          region,
        });
        const res = await fetchWithRetry(`${API_URL}/api/shelves?${params}`);
        const data = (await res.json()) as ShelvesResponse & { detail?: string };
        if (!res.ok) {
          throw new Error(data.detail ?? "Raflar yüklenemedi.");
        }
        if (reqId !== shelvesReqId.current) return;
        setShelves(data.shelves ?? []);
      } catch (err) {
        if (reqId === shelvesReqId.current) {
          setShelvesError(
            err instanceof Error ? err.message : "Raflar yüklenemedi.",
          );
        }
      } finally {
        if (reqId === shelvesReqId.current) {
          setShelvesLoading(false);
        }
      }
    })();
  }, [category, language, region, isGridMode, shelvesReloadTick]);

  // Load Personalized "For You" Shelves & Series Episode Alerts when logged in
  useEffect(() => {
    if (!user || isGridMode) {
      setPersonalShelves([]);
      setSeriesEpisodeAlerts([]);
      return;
    }
    let cancelled = false;

    void (async () => {
      try {
        const params = new URLSearchParams({
          language,
          limit_per_shelf: "12",
        });
        const res = await fetchWithRetry(
          `${API_URL}/api/profile/recommendations?${params}`,
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as ProfileRecommendationsResponse;
        if (!cancelled) {
          setPersonalShelves(data.shelves ?? []);
        }
      } catch {
        if (!cancelled) setPersonalShelves([]);
      }
    })();

    if (category === "series") {
      void (async () => {
        try {
          const res = await fetchWithRetry(
            `${API_URL}/api/profile/episodes?language=${language}`,
          );
          if (!res.ok || cancelled) return;
          const data = (await res.json()) as EpisodesTrackerResponse;
          if (!cancelled) {
            setSeriesEpisodeAlerts([
              ...(data.recent_episodes ?? []),
              ...(data.upcoming_episodes ?? []),
            ]);
          }
        } catch {
          if (!cancelled) setSeriesEpisodeAlerts([]);
        }
      })();
    } else {
      setSeriesEpisodeAlerts([]);
    }

    return () => {
      cancelled = true;
    };
  }, [category, isGridMode, language, libraryVersion, user]);

  async function fetchDiscoverPage(offset: number, append: boolean) {
    const reqId = ++discoverReqId.current;
    if (append) setGridMoreLoading(true);
    else setGridLoading(true);
    setGridError(null);

    try {
      const params = new URLSearchParams({
        category,
        language,
        region,
        offset: String(offset),
        limit: String(pageSize),
        sort_by: filters.sortBy || "popularity",
      });
      if (submittedQuery) params.set("q", submittedQuery);
      if (activeShelfGrid?.id) params.set("shelf", activeShelfGrid.id);
      if (filters.genre) params.set("genre", filters.genre);
      if (filters.award) params.set("award", filters.award);
      if (filters.personId) params.set("person_id", filters.personId);
      if (filters.studio) params.set("studio", filters.studio);
      if (filters.yearFrom) params.set("year_from", filters.yearFrom);
      if (filters.yearTo) params.set("year_to", filters.yearTo);
      if (filters.provider && category !== "game") {
        params.set("provider", filters.provider);
      }
      if (filters.minRating) params.set("min_rating", filters.minRating);

      const res = await fetchWithRetry(`${API_URL}/api/discover?${params}`);
      const data = (await res.json()) as CatalogPage & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "Sonuçlar yüklenemedi.");
      }
      if (reqId !== discoverReqId.current) return;
      setGridItems((prev) => (append ? [...prev, ...data.items] : data.items));
      setGridOffset(data.next_offset);
      setGridHasMore(data.has_more);
    } catch (err) {
      if (reqId === discoverReqId.current) {
        setGridError(
          err instanceof Error ? err.message : "Sonuçlar yüklenemedi.",
        );
      }
    } finally {
      if (reqId === discoverReqId.current) {
        if (append) setGridMoreLoading(false);
        else setGridLoading(false);
        setLoading((cur) => (cur === "search" ? null : cur));
      }
    }
  }

  useEffect(() => {
    if (!isGridMode) return;
    setGridItems([]);
    setGridOffset(0);
    setGridHasMore(false);
    void fetchDiscoverPage(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isGridMode,
    category,
    language,
    region,
    submittedQuery,
    activeShelfGrid?.id,
    filters.genre,
    filters.award,
    filters.personId,
    filters.studio,
    filters.yearFrom,
    filters.yearTo,
    filters.sortBy,
    filters.provider,
    filters.minRating,
    pageSize,
  ]);

  // Load Rich Option-A Preview whenever selected item, language, or region changes
  useEffect(() => {
    if (!selected) return;
    const reqId = ++previewReqId.current;
    setPreviewLoading(true);

    void (async () => {
      try {
        const params = new URLSearchParams({ language, region });
        const res = await fetchWithRetry(
          `${API_URL}/api/preview/${selected.category}/${selected.external_id}?${params}`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as PreviewResponse;
        if (reqId !== previewReqId.current) return;
        setPreview(data);
        if (data.cached_analysis) {
          setAnalysis(data.cached_analysis);
          void loadAnalysisFeedback(data.cached_analysis.analysis_id);
        }
      } catch {
        // Preview enrichment is optional
      } finally {
        if (reqId === previewReqId.current) {
          setPreviewLoading(false);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selected?.category,
    selected?.external_id,
    language,
    region,
    previewReloadTick,
  ]);

  function cancelAnalysis() {
    analysisReqId.current += 1;
    if (analysisAbortRef.current) {
      analysisAbortRef.current.abort();
      analysisAbortRef.current = null;
    }
    setLoading((cur) => (cur === "analyze" ? null : cur));
  }

  async function runAnalysis(target: Media | null = selected) {
    if (!target) return;
    cancelAnalysis();
    const reqId = ++analysisReqId.current;
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    setLoading("analyze");
    setError(null);
    setShowSpoilers(false);
    setAnalysisFeedback({ up: 0, down: 0 });
    setAnalysisVote(null);

    try {
      const response = await fetchWithRetry(
        `${API_URL}/api/analyses`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            category: target.category,
            external_id: target.external_id,
            language,
            region,
          }),
        },
        { attempts: 2, baseDelayMs: 700 },
      );
      const data = await response.json();
      if (reqId !== analysisReqId.current) return;
      if (!response.ok) {
        const detail = data.detail;
        if (typeof detail === "string") throw new Error(detail);
        if (detail?.message) {
          throw new Error(
            `${detail.message} (${detail.comment_count ?? 0} yorum bulundu)`,
          );
        }
        throw new Error("Analiz başarısız oldu.");
      }
      setAnalysis(data as AnalysisResponse);
      await loadAnalysisFeedback(data.analysis_id);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (reqId === analysisReqId.current) {
        setError(err instanceof Error ? err.message : "Analiz başarısız oldu.");
      }
    } finally {
      if (reqId === analysisReqId.current) {
        analysisAbortRef.current = null;
        setLoading((cur) => (cur === "analyze" ? null : cur));
      }
    }
  }

  const prevAnalysisLangRef = useRef<SupportedLanguage>(language);

  useEffect(() => {
    if (prevAnalysisLangRef.current === language) return;
    prevAnalysisLangRef.current = language;
    if (selected && analysis) {
      void runAnalysis(selected);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  useEffect(() => {
    if (!originShelf?.id) return;
    const matched = shelves.find((sh) => sh.id === originShelf.id);
    if (matched) {
      setOriginShelf({
        id: matched.id,
        title: matched.title,
        items: matched.items,
      });
    }
  }, [shelves, originShelf?.id]);

  function handleToggleExpand() {
    setIsExpanded((prev) => {
      const next = !prev;
      if (next && selected && !analysis && loading !== "analyze") {
        void runAnalysis(selected);
      }
      return next;
    });
  }

  function selectMediaItem(
    item: Media,
    sourceShelf?: { id?: string; title: string; items: Media[] },
  ) {
    if (sourceShelf && sourceShelf.items.length > 0) {
      setOriginShelf(sourceShelf);
    }
    // Clicking the already-selected card keeps its preview & analysis intact!
    if (
      selected &&
      selected.category === item.category &&
      selected.external_id === item.external_id
    ) {
      if (!preview && !previewLoading) {
        setPreviewReloadTick((v) => v + 1);
      }
      return;
    }

    cancelAnalysis();
    setSelected({ ...item });
    setPreview(null);
    setAnalysis(null);
    setError(null);
    setShowSpoilers(false);
    setAnalysisFeedback({ up: 0, down: 0 });
    setAnalysisVote(null);
    if (isExpanded) {
      void runAnalysis(item);
    }
  }

  function changeCategory(next: Category) {
    if (next === category) return;
    cancelAnalysis();
    setCategory(next);
    setQuery("");
    setSubmittedQuery("");
    setFilters(DEFAULT_FILTERS);
    setActiveShelfGrid(null);
    setSelected(null);
    setOriginShelf(null);
    setIsExpanded(false);
    setPreview(null);
    setAnalysis(null);
    setError(null);
  }

  function runStageTransition(apply: () => void) {
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
    }
    setStageExiting(true);
    stageTimerRef.current = window.setTimeout(() => {
      apply();
      setStageExiting(false);
      stageTimerRef.current = null;
    }, 220);
  }

  function updateFilters(patch: Partial<FilterState>) {
    runStageTransition(() => {
      setFilters((prev) => ({ ...prev, ...patch }));
    });
  }

  function resetFilters() {
    runStageTransition(() => {
      setFilters(DEFAULT_FILTERS);
      setActiveShelfGrid(null);
    });
  }

  function resetAll() {
    cancelAnalysis();
    runStageTransition(() => {
      setQuery("");
      setSubmittedQuery("");
      setFilters(DEFAULT_FILTERS);
      setActiveShelfGrid(null);
      setSelected(null);
      setOriginShelf(null);
      setIsExpanded(false);
      setPreview(null);
      setAnalysis(null);
      setError(null);
    });
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setLoading("search");
    setActiveShelfGrid(null);
    setIsExpanded(false);
    setSelected(null);
    setFilters((prev) => ({
      ...prev,
      personId: "",
      personName: "",
      studio: "",
    }));
    setSubmittedQuery(trimmed);
  }

  function clearSearch() {
    setQuery("");
    setSubmittedQuery("");
  }

  function handleSelectPerson(person: SuggestPerson | PersonCredit) {
    setQuery("");
    setSubmittedQuery("");
    setActiveShelfGrid(null);
    setIsExpanded(false);
    setSelected(null);
    setFilters((prev) => ({
      ...prev,
      personId: person.id,
      personName: person.name,
      studio: "",
    }));
  }

  function handleSelectStudio(studio: string) {
    setQuery("");
    setSubmittedQuery("");
    setActiveShelfGrid(null);
    setIsExpanded(false);
    setSelected(null);
    setCategory("game");
    setFilters((prev) => ({
      ...prev,
      studio,
      personId: "",
      personName: "",
    }));
  }

  function closePreview() {
    cancelAnalysis();
    setSelected(null);
    setIsExpanded(false);
    setPreview(null);
    setAnalysis(null);
    setError(null);
    setShowSpoilers(false);
  }

  useEffect(() => {
    if (!selected) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[aria-modal="true"], [role="dialog"]')) {
        return;
      }
      if (isExpanded) {
        setIsExpanded(false);
      } else {
        closePreview();
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, isExpanded]);

  async function loadAnalysisFeedback(analysisId: string) {
    try {
      const response = await fetchWithRetry(
        `${API_URL}/api/analysis-feedback/${analysisId}`,
        {},
        { attempts: 2 },
      );
      if (!response.ok) return;
      const data: { up: number; down: number } = await response.json();
      setAnalysisFeedback(data);
    } catch {
      // Optional
    }
  }

  function ensureVisitorId(): string {
    const key = "mediapulse_visitor_id";
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(key, created);
    return created;
  }

  async function voteAnalysis(value: "up" | "down") {
    if (!analysis) return;
    try {
      const response = await fetch(`${API_URL}/api/analysis-feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis_id: analysis.analysis_id,
          visitor_id: ensureVisitorId(),
          vote: value,
        }),
      });
      if (!response.ok) return;
      const data: { up: number; down: number } = await response.json();
      setAnalysisFeedback(data);
      setAnalysisVote(value);
    } catch {
      // Optional
    }
  }

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (submittedQuery) {
      chips.push({
        key: "q",
        label: `“${submittedQuery}”`,
        onRemove: clearSearch,
      });
    }
    if (activeShelfGrid) {
      chips.push({
        key: "shelf",
        label: activeShelfGrid.title,
        onRemove: () => setActiveShelfGrid(null),
      });
    }
    if (filters.personId && filters.personName) {
      chips.push({
        key: "person",
        label: filters.personName,
        onRemove: () => updateFilters({ personId: "", personName: "" }),
      });
    }
    if (filters.studio) {
      chips.push({
        key: "studio",
        label: filters.studio,
        onRemove: () => updateFilters({ studio: "" }),
      });
    }
    if (filters.sortBy) {
      chips.push({
        key: "sort",
        label: t.sortOptions[filters.sortBy],
        onRemove: () => updateFilters({ sortBy: "" }),
      });
    }
    if (filters.award) {
      chips.push({
        key: "award",
        label: awardFullLabel(category, filters.award, language),
        onRemove: () => updateFilters({ award: "" }),
      });
    }
    if (filters.genre) {
      const ids = filters.genre.split(",").filter(Boolean);
      for (const id of ids) {
        chips.push({
          key: `genre-${id}`,
          label: genreLabel(id, language),
          onRemove: () =>
            updateFilters({
              genre: ids.filter((x) => x !== id).join(","),
            }),
        });
      }
    }
    if (filters.yearFrom || filters.yearTo) {
      chips.push({
        key: "year",
        label: `${filters.yearFrom || "…"}–${filters.yearTo || "…"}`,
        onRemove: () => updateFilters({ yearFrom: "", yearTo: "" }),
      });
    }
    if (filters.minRating) {
      chips.push({
        key: "rating",
        label: `★ ${filters.minRating}+`,
        onRemove: () => updateFilters({ minRating: "" }),
      });
    }
    if (filters.provider) {
      const prov = PROVIDER_FILTER_ITEMS.find((p) => p.id === filters.provider);
      chips.push({
        key: "provider",
        label: prov?.name ?? "Platform",
        onRemove: () => updateFilters({ provider: "" }),
      });
    }
    return chips;
  }, [submittedQuery, activeShelfGrid, filters, category, language]);

  const personalShelf = useMemo<Shelf | null>(() => {
    if (personalShelves.length === 0) return null;
    const seen = new Set<string>();
    const items = personalShelves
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
      title: authCopy.personalSectionTitle,
      subtitle: "",
      items,
    };
  }, [personalShelves, authCopy.personalSectionTitle]);

  const verticalRailItems =
    originShelf?.items && originShelf.items.length > 0
      ? originShelf.items
      : isGridMode
        ? gridItems
        : (shelves[0]?.items ?? []);

  const verticalRailTitle =
    originShelf?.title ??
    activeShelfGrid?.title ??
    filters.personName ??
    (submittedQuery ? `“${submittedQuery}”` : t.categories[category]);

  return (
    <div className="flex min-h-dvh w-full max-w-full flex-col bg-background lg:h-dvh lg:overflow-hidden">
      <TopBar
        category={category}
        query={query}
        loading={loading === "search" ? "search" : null}
        hasActiveQuery={Boolean(submittedQuery)}
        activeFilterCount={activeFilterCount}
        language={language}
        theme={theme}
        mobileFiltersOpen={mobileFiltersOpen}
        onToggleMobileFilters={() => setMobileFiltersOpen((v) => !v)}
        onQueryChange={setQuery}
        onSearchSubmit={handleSearchSubmit}
        onClearSearch={clearSearch}
        onSelectSuggestedMedia={(item) => selectMediaItem(item)}
        onSelectSuggestedPerson={handleSelectPerson}
        onSelectSuggestedStudio={handleSelectStudio}
        onLanguageChange={handleLanguageChange}
        onToggleTheme={toggleTheme}
        onResetAll={resetAll}
      />

      {mobileFiltersOpen && (
        <div className="pane-scroll max-h-[70dvh] overflow-y-auto overscroll-contain border-b border-border bg-[var(--sidebar)] lg:hidden">
          <FilterSidebar
            category={category}
            language={language}
            region={region}
            filters={filters}
            pageSize={pageSize}
            activeFilterCount={activeFilterCount}
            disabled={false}
            onCategoryChange={changeCategory}
            onFiltersChange={updateFilters}
            onPageSizeChange={setPageSize}
            onResetFilters={resetFilters}
          />
        </div>
      )}

      {/* 3-Pane Workspace */}
      <main
        id="main-content"
        className="relative flex w-full max-w-full flex-1 flex-col gap-4 p-3 sm:p-4 lg:min-h-0 lg:flex-row"
      >
        {/* PANE 1: Left Filter Box */}
        <aside
          aria-label={t.filters}
          className={cn(
            "hidden shrink-0 overflow-hidden transition-[width,opacity,margin] duration-320 ease-in-out lg:block",
            selected && isExpanded
              ? "-mr-4 w-0 opacity-0 pointer-events-none"
              : "w-[258px] opacity-100",
          )}
        >
          <div className="pane-scroll shadow-soft h-full w-[258px] overflow-y-auto overscroll-y-auto rounded-2xl border border-border bg-[var(--sidebar)]">
            <FilterSidebar
              category={category}
              language={language}
              region={region}
              filters={filters}
              pageSize={pageSize}
              activeFilterCount={activeFilterCount}
              disabled={false}
              onCategoryChange={changeCategory}
              onFiltersChange={updateFilters}
              onPageSizeChange={setPageSize}
              onResetFilters={resetFilters}
            />
          </div>
        </aside>

        {/* PANE 2: Center Stage */}
        <section
          aria-label="Medya vitrini"
          className={cn(
            "catalog flex min-w-0 flex-col transition-[width,flex] duration-320 ease-in-out lg:overflow-hidden",
            selected && isExpanded
              ? "hidden w-[240px] shrink-0 lg:flex xl:w-[260px]"
              : "flex-1",
          )}
        >
          {selected && isExpanded ? (
            <div className="pane-scroll flex-1 space-y-3 overflow-y-auto overscroll-y-auto pr-1 pb-4">
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-background/95 py-2 backdrop-blur-xs">
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] text-muted-foreground">
                    {t.selectedShelf}
                  </span>
                  <h2 className="truncate font-display text-sm font-semibold text-foreground">
                    {verticalRailTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="shrink-0 rounded-md border border-border bg-card px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {t.shelvesBtn}
                </button>
              </div>

              <div role="list" className="flex flex-col gap-1.5">
                {verticalRailItems.map((item, idx) => (
                  <div
                    key={`${item.category}:${item.external_id}`}
                    style={{ "--stagger-i": Math.min(idx, 10) } as CSSProperties}
                    className="stagger-row"
                  >
                    <MediaCard
                      item={item}
                      compact
                      selected={
                        selected.category === item.category &&
                        selected.external_id === item.external_id
                      }
                      disabled={false}
                      onSelect={(picked) => selectMediaItem(picked)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Scrollable Stage: Native document scroll on mobile; internal pane scroll on desktop lg+ */
            <div
              ref={centerScrollRef}
              className="pane-scroll flex min-w-0 w-full flex-1 flex-col justify-between pb-2 lg:overflow-y-auto lg:overscroll-none lg:pr-1"
            >
              <div
                style={{
                  transform:
                    overscrollStretch > 0
                      ? `translate3d(0, -${overscrollStretch}px, 0)`
                      : undefined,
                }}
                className={cn(
                  "min-w-0 w-full transition-all duration-220 ease-in-out will-change-transform",
                  stageExiting
                    ? "opacity-0 translate-y-2.5"
                    : "opacity-100 translate-y-0",
                )}
              >
                {isGridMode ? (
                    <div key="grid-mode" className="animate-smooth-enter space-y-4">
                      <div className="catalog-head flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={resetAll}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                            >
                              <ArrowLeft
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>{t.backToShelves}</span>
                            </button>
                            <h1 className="font-display text-lg font-semibold text-foreground">
                              {activeShelfGrid?.title ??
                                filters.personName ??
                                filters.studio ??
                                (submittedQuery
                                  ? `“${submittedQuery}”`
                                  : t.categories[category])}
                            </h1>
                          </div>
                          <p
                            aria-live="polite"
                            className="catalog-subtitle font-mono text-xs text-muted-foreground"
                          >
                            {gridLoading
                              ? t.loading
                              : `${gridItems.length}${gridHasMore ? "+" : ""} · ${pageSize}`}
                          </p>
                        </div>
                      </div>

                      {activeChips.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {activeChips.map((chip) => (
                            <button
                              key={chip.key}
                              type="button"
                              onClick={chip.onRemove}
                              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-foreground transition-colors hover:border-foreground/50 cursor-pointer"
                            >
                              <span>{chip.label}</span>
                              <X
                                className="size-3 text-muted-foreground"
                                aria-hidden="true"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      {gridLoading && (
                        <div
                          role="status"
                          aria-live="polite"
                          className={cn(
                            "animate-smooth-enter grid gap-4 pt-1",
                            category === "game"
                              ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                              : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
                          )}
                        >
                          {Array.from({ length: pageSize }, (_, idx) => (
                            <div key={idx} className="space-y-2">
                              <Skeleton
                                className={
                                  category === "game"
                                    ? "aspect-[460/215]"
                                    : "aspect-[2/3]"
                                }
                              />
                              <Skeleton className="h-3.5 w-3/4" />
                            </div>
                          ))}
                        </div>
                      )}

                      {gridError && !gridLoading && (
                        <ErrorStateCard
                          message={gridError}
                          language={language}
                          onRetry={() => void fetchDiscoverPage(0, false)}
                          className="catalog-error"
                        />
                      )}

                      {!gridLoading && gridItems.length > 0 && (
                        <div
                          key={`${category}:${submittedQuery}:${JSON.stringify(filters)}`}
                          role="list"
                          className={cn(
                            `catalog-grid ${category}`,
                            "animate-smooth-enter grid gap-x-4 gap-y-6 pt-1",
                            category === "game"
                              ? selected
                                ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
                                : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
                              : selected
                                ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
                                : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
                          )}
                        >
                          {gridItems.map((item) => (
                            <MediaCard
                              key={`${item.category}:${item.external_id}`}
                              item={item}
                              selected={
                                selected?.category === item.category &&
                                selected?.external_id === item.external_id
                              }
                              disabled={false}
                              onSelect={(picked) =>
                                selectMediaItem(picked, {
                                  title:
                                    activeShelfGrid?.title ??
                                    t.categories[category],
                                  items: gridItems,
                                })
                              }
                            />
                          ))}
                        </div>
                      )}

                      {!gridLoading && !gridError && gridItems.length === 0 && (
                        <div className="flex min-h-[54vh] flex-col items-center justify-center px-6 py-12 text-center">
                          <svg
                            viewBox="0 0 96 96"
                            fill="none"
                            aria-hidden="true"
                            className="mb-5 size-20 text-muted-foreground/55"
                          >
                            <circle
                              cx="48"
                              cy="48"
                              r="36"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeDasharray="4 4"
                            />
                            <rect
                              x="26"
                              y="32"
                              width="44"
                              height="32"
                              rx="6"
                              stroke="currentColor"
                              strokeWidth="2"
                            />
                            <circle
                              cx="48"
                              cy="48"
                              r="8"
                              stroke="currentColor"
                              strokeWidth="2"
                            />
                            <path
                              d="M33 25h30M33 71h30"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                            />
                          </svg>

                          <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
                            {submittedQuery
                              ? language === "tr"
                                ? `“${submittedQuery}” için eşleşen bir yapım bulamadık`
                                : `Nothing matched “${submittedQuery}”`
                              : language === "tr"
                                ? "Bu filtre kombinasyonuna uyan bir yapım henüz yok"
                                : t.noResults}
                          </h2>

                          <p className="mt-2 max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            {language === "tr"
                              ? "Seçtiğin yıl aralığını, minimum puanı veya platform tercihlerini biraz esneterek çok daha geniş bir seçkiye göz atabilirsin."
                              : "Try relaxing the rating slider, year range, or platform selection to explore more titles."}
                          </p>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={resetAll}
                            className="mt-6 rounded-full px-5"
                          >
                            {t.resetFilters}
                          </Button>
                        </div>
                      )}

                      {!gridLoading && gridHasMore && (
                        <div className="space-y-4 pt-3">
                          {gridMoreLoading && (
                            <div
                              role="status"
                              className={cn(
                                "grid gap-4",
                                category === "game"
                                  ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
                                  : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5",
                              )}
                            >
                              {Array.from({ length: 5 }, (_, idx) => (
                                <Skeleton
                                  key={idx}
                                  className={
                                    category === "game"
                                      ? "aspect-[460/215]"
                                      : "aspect-[2/3]"
                                  }
                                />
                              ))}
                            </div>
                          )}
                          <div className="flex justify-center">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() =>
                                void fetchDiscoverPage(gridOffset, true)
                              }
                              disabled={gridMoreLoading}
                              className="load-more-button min-w-52"
                            >
                              {gridMoreLoading ? (
                                <>
                                  <Loader2
                                    className="size-4 animate-spin"
                                    aria-hidden="true"
                                  />
                                  <span>{t.loading}</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown
                                    className="size-4"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {t.loadMore} (+{pageSize})
                                  </span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div key="shelves-mode" className="animate-smooth-enter space-y-7">
                      <h1 className="sr-only">
                        MediaPulse {t.categories[category]}
                      </h1>

                      {shelvesLoading && (
                        <div
                          role="status"
                          aria-live="polite"
                          className="space-y-7"
                        >
                          {Array.from({ length: 4 }, (_, shelfIdx) => (
                            <div key={shelfIdx} className="space-y-3">
                              <Skeleton className="h-6 w-52" />
                              <div className="flex gap-4 overflow-hidden">
                                {Array.from({ length: 6 }, (__, cardIdx) => (
                                  <div
                                    key={cardIdx}
                                    className={cn(
                                      "shrink-0 space-y-2",
                                      category === "game"
                                        ? "w-[250px]"
                                        : "w-[160px]",
                                    )}
                                  >
                                    <Skeleton
                                      className={
                                        category === "game"
                                          ? "aspect-[460/215]"
                                          : "aspect-[2/3]"
                                      }
                                    />
                                    <Skeleton className="h-3.5 w-3/4" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {shelvesError && !shelvesLoading && (
                        <ErrorStateCard
                          message={shelvesError}
                          language={language}
                          onRetry={() => setShelvesReloadTick((v) => v + 1)}
                          className="catalog-error"
                        />
                      )}

                      {!shelvesLoading &&
                        category === "series" &&
                        seriesEpisodeAlerts.length > 0 && (
                          <section
                            data-testid="home-series-episode-alerts"
                            className="rounded-2xl border border-border bg-card/85 p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Bell className="size-4 text-rose-500" />
                                <h2 className="font-display text-sm font-semibold text-foreground sm:text-base">
                                  {authCopy.tabEpisodes}
                                </h2>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  router.push("/profile?tab=episodes")
                                }
                                className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                              >
                                {t.showAll} →
                              </button>
                            </div>
                            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                              {seriesEpisodeAlerts.slice(0, 6).map((alert) => (
                                <button
                                  key={`${alert.alert_kind}:${alert.external_id}:${alert.episode.season_number}:${alert.episode.episode_number}`}
                                  type="button"
                                  onClick={() =>
                                    selectMediaItem({
                                      category: "series",
                                      source: "tmdb",
                                      external_id: alert.external_id,
                                      title: alert.series_title,
                                      release_date: alert.episode.air_date,
                                      image_url: alert.poster_url,
                                    })
                                  }
                                  className="flex min-w-[235px] max-w-[270px] shrink-0 items-center gap-3 rounded-xl border border-border bg-background p-2.5 text-left transition-colors hover:border-foreground/35 cursor-pointer"
                                >
                                  {alert.poster_url ? (
                                    <img
                                      src={alert.poster_url}
                                      alt=""
                                      className="h-14 w-10 shrink-0 rounded border border-border object-cover"
                                    />
                                  ) : null}
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-500">
                                      <Calendar className="size-2.5" />
                                      {alert.alert_kind === "recent"
                                        ? alert.days_delta === 0
                                          ? authCopy.airedToday
                                          : authCopy.airedDaysAgo(
                                              Math.abs(alert.days_delta),
                                            )
                                        : authCopy.airsInDays(alert.days_delta)}
                                    </span>
                                    <p className="truncate text-xs font-semibold text-foreground">
                                      {alert.series_title}
                                    </p>
                                    <p className="truncate font-mono text-[10px] text-muted-foreground">
                                      S
                                      {String(
                                        alert.episode.season_number,
                                      ).padStart(2, "0")}
                                      E
                                      {String(
                                        alert.episode.episode_number,
                                      ).padStart(2, "0")}{" "}
                                      {alert.episode.name
                                        ? `· ${alert.episode.name}`
                                        : ""}
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </section>
                        )}

                      {!shelvesLoading && personalShelf && (
                        <div
                          data-testid="home-personal-shelves"
                          className="rounded-2xl border border-primary/20 bg-card/45 p-4 sm:p-5"
                        >
                          <MediaShelf
                            shelf={personalShelf}
                            language={language}
                            selected={selected}
                            disabled={false}
                            onSelectMedia={(item, sh) =>
                              selectMediaItem(item, {
                                id: sh.id,
                                title: sh.title,
                                items: sh.items,
                              })
                            }
                            onShowAll={() => router.push("/profile")}
                          />
                        </div>
                      )}

                      {!shelvesLoading &&
                        shelves.map((shelf) => (
                          <MediaShelf
                            key={shelf.id}
                            shelf={shelf}
                            language={language}
                            selected={selected}
                            disabled={false}
                            onSelectMedia={(item, sh) =>
                              selectMediaItem(item, {
                                id: sh.id,
                                title: sh.title,
                                items: sh.items,
                              })
                            }
                            onShowAll={(sh) =>
                              setActiveShelfGrid({ id: sh.id, title: sh.title })
                            }
                          />
                        ))}
                    </div>
                  )}
              </div>

              <SiteFooter
                language={language}
                region={region}
                onRegionChange={handleRegionChange}
              />
            </div>
          )}
        </section>

        {selected && (
          <div
            onClick={closePreview}
            aria-hidden="true"
            className="fixed inset-0 z-30 bg-black/55 backdrop-blur-[2px] lg:hidden"
          />
        )}

        {/* PANE 3: Floating Upper-Layer Preview / Auto-Analyzing Expanded Report */}
        <aside
          aria-label={t.preview}
          className={cn(
            "z-20 transition-[width,flex,opacity,transform] duration-320 ease-in-out",
            !selected
              ? "-ml-4 hidden w-0 shrink-0 translate-x-4 overflow-hidden opacity-0 pointer-events-none lg:block"
              : isExpanded
                ? "fixed inset-2 z-40 flex-1 translate-x-0 opacity-100 sm:inset-3 lg:static lg:inset-auto lg:z-20 lg:min-w-0"
                : "fixed inset-2 z-40 translate-x-0 opacity-100 sm:inset-3 lg:static lg:inset-auto lg:z-20 lg:w-[392px] lg:shrink-0 xl:w-[424px]",
          )}
        >
          {selected && (
            <PreviewPanel
              selected={selected}
              preview={preview}
              previewLoading={previewLoading}
              analysis={analysis}
              language={language}
              loading={loading}
              error={error}
              isExpanded={isExpanded}
              showSpoilers={showSpoilers}
              analysisFeedback={analysisFeedback}
              analysisVote={analysisVote}
              onToggleExpand={handleToggleExpand}
              onClose={closePreview}
              onAnalyze={() => void runAnalysis()}
              onCancelAnalyze={cancelAnalysis}
              onToggleSpoilers={setShowSpoilers}
              onVote={voteAnalysis}
              onSelectSimilar={(sim) => selectMediaItem(sim)}
              onSelectPerson={handleSelectPerson}
            />
          )}
        </aside>
      </main>
    </div>
  );
}
