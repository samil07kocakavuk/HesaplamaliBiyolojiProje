"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Award,
  Building2,
  Clock,
  Cpu,
  DollarSign,
  Globe2,
  Layers,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  User,
  X,
} from "lucide-react";

import {
  AnalysisBento,
  BentoSkeleton,
  ExpandedMediaHero,
} from "@/components/mediapulse/analysis-bento";
import {
  CountryFlag,
  ProviderLogoPill,
} from "@/components/mediapulse/brand-icons";
import {
  AnalysisStoryLoader,
  CastPortraitGallery,
  useAnalysisStoryPhrase,
} from "@/components/mediapulse/cast-rail";
import { ErrorStateCard } from "@/components/mediapulse/error-state";
import { HlsVideo } from "@/components/mediapulse/hls-video";
import { MediaLibraryActions } from "@/components/mediapulse/library-actions";
import { CommunityVerdictCard } from "@/components/mediapulse/verdict-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  COUNTRY_CATALOG,
  DETAIL_LABELS,
  UI_TEXT,
  formatDuration,
  formatFullDate,
  formatHours,
  formatMoneyUSD,
  getRegionLabel,
} from "@/lib/i18n";
import type {
  AnalysisResponse,
  Media,
  PersonCredit,
  PreviewResponse,
  RegionCode,
  SupportedLanguage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export function PreviewPanel({
  selected,
  preview,
  previewLoading,
  analysis,
  language,
  loading,
  error,
  isExpanded,
  showSpoilers,
  analysisFeedback,
  analysisVote,
  onToggleExpand,
  onClose,
  onAnalyze,
  onCancelAnalyze,
  onToggleSpoilers,
  onVote,
  onSelectSimilar,
  onSelectPerson,
}: {
  selected: Media;
  preview: PreviewResponse | null;
  previewLoading: boolean;
  analysis: AnalysisResponse | null;
  language: SupportedLanguage;
  loading: "search" | "analyze" | null;
  error: string | null;
  isExpanded: boolean;
  showSpoilers: boolean;
  analysisFeedback: { up: number; down: number };
  analysisVote: "up" | "down" | null;
  onToggleExpand: () => void;
  onClose: () => void;
  onAnalyze: () => void;
  onCancelAnalyze: () => void;
  onToggleSpoilers: (open: boolean) => void;
  onVote: (value: "up" | "down") => void;
  onSelectSimilar: (item: Media) => void;
  onSelectPerson: (person: PersonCredit) => void;
}) {
  const t = UI_TEXT[language];
  const dl = DETAIL_LABELS[language];
  const [logoFailed, setLogoFailed] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const isAnalyzing = loading === "analyze";
  const { phrase: liveStoryPhrase } = useAnalysisStoryPhrase(
    isAnalyzing,
    selected.category,
    language,
  );

  useEffect(() => {
    setLogoFailed(false);
    setTrailerOpen(false);
  }, [selected.external_id, language]);

  const facts = preview?.facts ?? analysis?.result.facts;
  const fullDate = formatFullDate(
    preview?.media.release_date || selected.release_date,
    language,
  );
  const heroArt = preview?.backdrop_url || selected.image_url || "";
  const showClearLogo = Boolean(preview?.logo_url) && !logoFailed;
  const hasTrailer = Boolean(
    preview?.trailer_youtube_key || preview?.trailer_mp4_url,
  );
  const originIso = preview?.origin_countries?.[0] ?? "";
  const crewHighlights = preview?.crew_highlights ?? [];
  const screenshots = preview?.screenshots ?? [];

  return (
    <div className="shadow-soft flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card/96 backdrop-blur-xl">
      {/* Boxless 3-column centered header: |<- on left, strictly centered title, X on right */}
      <div className="grid shrink-0 grid-cols-3 items-center px-3.5 py-2.5">
        <div className="justify-self-start">
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? t.collapseRight : t.expandLeft}
            title={isExpanded ? t.collapseRight : t.expandLeft}
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors cursor-pointer hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isExpanded ? (
              <ArrowRightToLine className="size-4" aria-hidden="true" />
            ) : (
              <ArrowLeftToLine className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <span className="justify-self-center truncate text-center text-xs font-medium tracking-wide text-muted-foreground">
          {isExpanded ? dl.detailPageTitle : t.preview}
        </span>

        <div className="flex items-center gap-1 justify-self-end">
          {isExpanded && analysis && (
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isAnalyzing}
              title="Yenile"
              aria-label="Yenile"
              className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors cursor-pointer hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <RefreshCw
                className={cn("size-3.5", isAnalyzing && "animate-spin")}
                aria-hidden="true"
              />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            title={t.close}
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors cursor-pointer hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Body with Natural Scroll Bounce & Follow-Through Content Settle */}
      <div className="pane-scroll min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-auto px-3 pb-5 sm:px-4">
        {isExpanded ? (
          <div className="follow-through-settle space-y-4">
            <ExpandedMediaHero
              key={selected.external_id}
              selected={selected}
              preview={preview}
              previewLoading={previewLoading}
              language={language}
              onSelectPerson={onSelectPerson}
            />
            {isAnalyzing && !analysis ? (
              <div className="space-y-4">
                <AnalysisStoryLoader
                  category={selected.category}
                  language={language}
                  onCancel={onCancelAnalyze}
                />
                <BentoSkeleton />
              </div>
            ) : analysis ? (
              <AnalysisBento
                analysis={analysis}
                selected={selected}
                preview={preview}
                language={language}
                loading={loading}
                showSpoilers={showSpoilers}
                onToggleSpoilers={onToggleSpoilers}
                analysisFeedback={analysisFeedback}
                analysisVote={analysisVote}
                onVote={onVote}
                onSelectSimilar={onSelectSimilar}
                onSelectPerson={onSelectPerson}
              />
            ) : (
              <div className="space-y-4">
                {error ? (
                  <ErrorStateCard
                    id="error-card"
                    message={error}
                    language={language}
                    onRetry={onAnalyze}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background p-5">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-foreground">
                        {dl.communityIntelligence}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {dl.communityPendingHint}
                      </p>
                    </div>
                    <Button type="button" size="sm" onClick={onAnalyze}>
                      {t.analyzeComments}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Compact Preview Layout (Movies, Series & Games!) */
          <div
            key={selected.external_id}
            className="follow-through-settle space-y-3.5"
          >
            {/* 16:9 Scene / Game Backdrop + Official Clearlogo + Native Trailer (#121212 off-black well) */}
            {previewLoading && !preview ? (
              <Skeleton className="aspect-video w-full rounded-xl" />
            ) : (
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-[#121212]">
                {trailerOpen && preview?.trailer_youtube_key ? (
                  <iframe
                    title={`${selected.title} trailer`}
                    src={`https://www.youtube.com/embed/${preview.trailer_youtube_key}?autoplay=1&playsinline=1&rel=0&modestbranding=1`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                ) : trailerOpen && preview?.trailer_mp4_url ? (
                  <HlsVideo
                    src={preview.trailer_mp4_url}
                    poster={heroArt}
                    autoPlay
                    muted={false}
                  />
                ) : (
                  <>
                    {heroArt && (
                      <img
                        src={heroArt}
                        alt=""
                        className="h-full w-full object-cover object-center"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#121212]/94 via-[#121212]/35 to-transparent"
                    />
                    <div className="absolute inset-x-3.5 bottom-3 space-y-1.5">
                      {showClearLogo ? (
                        <img
                          src={preview!.logo_url}
                          alt={preview?.media.title || selected.title}
                          onError={() => setLogoFailed(true)}
                          className="max-h-12 w-auto max-w-[230px] object-contain drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)]"
                        />
                      ) : (
                        <h2 className="font-display text-xl font-extrabold tracking-tight text-[#ededeb] drop-shadow-md">
                          {preview?.media.title || selected.title}
                        </h2>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-300">
                        <span>{t.categories[selected.category]}</span>
                        {fullDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{fullDate}</span>
                          </>
                        )}
                        {preview?.score !== null &&
                          preview?.score !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-semibold text-[#ededeb] tabular-nums">
                                ★ {preview.score} ({selected.source === "steam" ? "Steam" : "TMDB"})
                              </span>
                            </>
                          )}
                        {preview?.metacritic_score ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="rounded bg-positive/25 px-1.5 py-0.2 font-mono text-[10px] font-bold text-emerald-300">
                              MC {preview.metacritic_score}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    {hasTrailer && (
                      <button
                        type="button"
                        onClick={() => setTrailerOpen(true)}
                        className="absolute top-2.5 right-2.5 inline-flex h-7 items-center gap-1 rounded-full border border-white/20 bg-[#121212]/78 px-2.5 text-[11px] font-semibold text-[#ededeb] backdrop-blur-md transition-colors cursor-pointer hover:bg-[#121212]/95"
                      >
                        <Play
                          className="size-3 translate-x-[0.8px] fill-current"
                          aria-hidden="true"
                        />
                        <span>{t.watchTrailer}</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Personal Library Actions: Favorite + Watchlist + Completed */}
            <MediaLibraryActions media={selected} language={language} />

            {/* Skeleton while fetching rich preview */}
            {previewLoading && !preview && (
              <div className="space-y-3" role="status">
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-16 rounded-md" />
                  <Skeleton className="h-5 w-20 rounded-md" />
                  <Skeleton className="h-5 w-14 rounded-md" />
                </div>
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            )}

            {/* Tagline */}
            {preview?.tagline && (
              <p className="font-display text-xs italic text-foreground/85">
                “{preview.tagline}”
              </p>
            )}

            {/* Genre & Origin Country Tags */}
            {((facts && facts.genres.length > 0) || originIso) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {originIso && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-0.5 text-[11px] font-medium text-foreground">
                    <CountryFlag code={originIso} className="h-3 w-4" />
                    <span>
                      {COUNTRY_CATALOG.some((c) => c.code === originIso)
                        ? getRegionLabel(originIso as RegionCode, language)
                        : originIso}
                    </span>
                  </span>
                )}
                {facts?.genres.map((g) => (
                  <Badge
                    key={g}
                    variant="secondary"
                    className="px-2 py-0.5 text-[11px]"
                  >
                    {g}
                  </Badge>
                ))}
              </div>
            )}

            {/* Horizontal Brand Logo Pills with Direct Watch/Store Links */}
            {preview?.watch_providers && preview.watch_providers.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t.watchNow}
                  </span>
                  {preview.price_formatted && (
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground">
                      {preview.price_formatted}
                      {preview.discount_percent ? (
                        <span className="rounded bg-positive/15 px-1.5 py-0.5 text-[10px] font-bold text-positive">
                          -{preview.discount_percent}%
                        </span>
                      ) : null}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {preview.watch_providers.map((wp) => (
                    <ProviderLogoPill
                      key={wp.slug + wp.name}
                      slug={wp.slug}
                      name={wp.name}
                      logoUrl={wp.logo_url}
                      href={wp.url}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Overview / Synopsis */}
            {preview?.overview && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {preview.overview}
              </p>
            )}

            {/* Structured Key Facts (Movies, Series & Full Game Metadata!) */}
            {preview && (
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border bg-background p-3 text-xs">
                {facts?.runtime_minutes && (
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3" aria-hidden="true" />
                      {selected.category === "series"
                        ? t.episodeRuntime
                        : t.runtime}
                    </span>
                    <strong className="block font-mono font-medium tabular-nums text-foreground">
                      {formatDuration(facts.runtime_minutes, language)}
                    </strong>
                  </div>
                )}

                {selected.category === "series" &&
                  (facts?.seasons || facts?.episodes) && (
                    <div className="space-y-0.5">
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Layers className="size-3" aria-hidden="true" />
                        {t.structure}
                      </span>
                      <strong className="block font-mono font-medium tabular-nums text-foreground">
                        {facts.seasons ? `${facts.seasons}S` : ""}
                        {facts.seasons && facts.episodes ? " · " : ""}
                        {facts.episodes ? `${facts.episodes}B` : ""}
                      </strong>
                    </div>
                  )}

                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <ShieldAlert className="size-3" aria-hidden="true" />
                    {t.ageRating}
                  </span>
                  <strong className="block font-mono font-medium text-foreground">
                    {facts?.age_rating ||
                      (language === "tr" ? "Belirtilmemiş" : "Not specified")}
                  </strong>
                </div>

                {preview.revenue ? (
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <DollarSign className="size-3" aria-hidden="true" />
                      {t.boxOffice}
                    </span>
                    <strong className="block font-mono font-medium tabular-nums text-foreground">
                      {formatMoneyUSD(preview.revenue)}
                    </strong>
                  </div>
                ) : null}

                {preview.budget ? (
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {t.budget}
                    </span>
                    <strong className="block font-mono font-medium tabular-nums text-foreground">
                      {formatMoneyUSD(preview.budget)}
                    </strong>
                  </div>
                ) : null}

                {preview.developers.length > 0 && (
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {t.developer}
                    </span>
                    <strong className="block font-medium leading-snug text-foreground">
                      {preview.developers.join(", ")}
                    </strong>
                  </div>
                )}

                {preview.publishers.length > 0 && (
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {t.publisher}
                    </span>
                    <strong className="block font-medium leading-snug text-foreground">
                      {preview.publishers.join(", ")}
                    </strong>
                  </div>
                )}

                {preview.game_engine && (
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Cpu className="size-3" aria-hidden="true" />
                      {language === "tr" ? "Oyun Motoru" : "Engine"}
                    </span>
                    <strong className="block font-medium text-foreground">
                      {preview.game_engine}
                    </strong>
                  </div>
                )}

                {preview.platforms.length > 0 && (
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {dl.platforms}
                    </span>
                    <strong className="block font-medium text-foreground">
                      {preview.platforms.join(" · ")}
                    </strong>
                  </div>
                )}

                {preview.achievements_count ? (
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Award className="size-3" aria-hidden="true" />
                      {language === "tr" ? "Başarımlar" : "Achievements"}
                    </span>
                    <strong className="block font-mono font-medium tabular-nums text-foreground">
                      {preview.achievements_count}
                    </strong>
                  </div>
                ) : null}

                {preview.vote_count && selected.category === "game" ? (
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {language === "tr" ? "Oyuncu İncelemesi" : "Reviews"}
                    </span>
                    <strong className="block font-mono font-medium tabular-nums text-foreground">
                      {preview.vote_count.toLocaleString()}
                    </strong>
                  </div>
                ) : null}

                {selected.category !== "game" &&
                  preview.production_companies &&
                  preview.production_companies.length > 0 && (
                    <div className="col-span-2 space-y-0.5 border-t border-border/70 pt-2">
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Building2 className="size-3" aria-hidden="true" />
                        {dl.studios}
                      </span>
                      <strong className="block font-medium text-foreground">
                        {preview.production_companies.slice(0, 2).join(" · ")}
                      </strong>
                    </div>
                  )}

                {preview.spoken_languages &&
                  preview.spoken_languages.length > 0 &&
                  selected.category === "game" && (
                    <div className="col-span-2 space-y-0.5 border-t border-border/70 pt-2">
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Globe2 className="size-3" aria-hidden="true" />
                        {language === "tr"
                          ? "Desteklenen Diller"
                          : "Languages"}
                      </span>
                      <strong className="block font-medium text-foreground">
                        {preview.spoken_languages.join(", ")}
                      </strong>
                    </div>
                  )}

                {facts?.hltb_main_hours && (
                  <div className="col-span-2 space-y-0.5 border-t border-border pt-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Trophy className="size-3" aria-hidden="true" />
                      {t.hltbTitle}
                    </span>
                    <strong className="block font-mono text-[11px] tabular-nums text-foreground">
                      Ana {formatHours(facts.hltb_main_hours, language)}
                      {facts.hltb_extra_hours
                        ? ` · +Yan ${formatHours(facts.hltb_extra_hours, language)}`
                        : ""}
                      {facts.hltb_completionist_hours
                        ? ` · %100 ${formatHours(facts.hltb_completionist_hours, language)}`
                        : ""}
                    </strong>
                  </div>
                )}
              </div>
            )}

            {/* Director & Key Crew Chips (Movies, Series & Games!) */}
            {preview &&
              (preview.directors.length > 0 || crewHighlights.length > 0) && (
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-muted-foreground">
                    {selected.category === "game"
                      ? language === "tr"
                        ? "Yönetmen, Senaryo ve Müzik"
                        : "Key Creative Team"
                      : t.director}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {preview.directors.map((dir) => (
                      <button
                        key={`pdir-${dir.id}`}
                        type="button"
                        onClick={() => onSelectPerson(dir)}
                        className="inline-flex items-center gap-2 rounded-full border border-border bg-background py-1 pr-3 pl-1.5 text-left transition-colors cursor-pointer hover:border-foreground/45"
                      >
                        {dir.profile_url ? (
                          <img
                            src={dir.profile_url}
                            alt=""
                            className="size-6 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary">
                            <User className="size-3.5" />
                          </span>
                        )}
                        <strong className="text-xs font-semibold text-foreground">
                          {dir.name}
                        </strong>
                      </button>
                    ))}

                    {selected.category === "game" &&
                      crewHighlights.slice(0, 3).map((cr) => (
                        <span
                          key={`pcrew-${cr.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background px-2.5 py-1 text-xs"
                        >
                          <strong className="font-medium text-foreground">
                            {cr.name}
                          </strong>
                          <span className="text-[10px] text-muted-foreground">
                            ·{" "}
                            {cr.role === "Composer"
                              ? dl.composer
                              : dl.writers}
                          </span>
                        </span>
                      ))}
                  </div>
                </div>
              )}

            {/* Horizontal Portrait Cast / Voice Actor Gallery with "Tamamını göster" */}
            {preview && preview.cast.length > 0 && (
              <CastPortraitGallery
                cast={preview.cast}
                language={language}
                compact
                titleOverride={
                  selected.category === "game"
                    ? language === "tr"
                      ? "Seslendirme Kadrosu"
                      : "Voice Cast"
                    : undefined
                }
                onSelectPerson={onSelectPerson}
              />
            )}

            {/* Game Feature Tags & Mini Screenshots in Compact Preview */}
            {selected.category === "game" &&
              preview?.keywords &&
              preview.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {preview.keywords.slice(0, 6).map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-border/75 bg-secondary/40 px-2 py-0.5 text-[10.5px] text-muted-foreground"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              )}

            {selected.category === "game" && screenshots.length > 1 && (
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-muted-foreground">
                  {language === "tr" ? "Oyun İçi Görseller" : "Screenshots"}
                </span>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {screenshots.slice(1, 5).map((scUrl, idx) => (
                    <img
                      key={scUrl}
                      src={scUrl}
                      alt={`${selected.title} ${idx + 1}`}
                      loading="lazy"
                      className="aspect-video w-36 shrink-0 rounded-lg border border-border object-cover"
                    />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <ErrorStateCard
                id="error-card"
                message={error}
                language={language}
                compact
                onRetry={onAnalyze}
              />
            )}

            {/* Executive Compact Verdict Card when analysis is ready (Single sticky bottom progress bar handles loading!) */}
            {analysis && (
              <div className="result space-y-3">
                <CommunityVerdictCard
                  analysis={analysis}
                  category={selected.category}
                  language={language}
                  overallScore={preview?.score}
                  compact
                />

                <div className="analysis-vote space-y-2 rounded-xl border border-border bg-background p-3.5">
                  <h3 className="text-xs font-semibold text-foreground">
                    {t.helpfulQuestion}
                  </h3>
                  <div className="analysis-vote-actions flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={analysisVote === "up" ? "default" : "outline"}
                      onClick={() => onVote("up")}
                      aria-pressed={analysisVote === "up"}
                      className="min-h-8 flex-1 text-xs"
                    >
                      <ThumbsUp className="size-3.5" aria-hidden="true" />
                      <span>{t.helpfulYes}</span>
                      <b className="font-mono">{analysisFeedback.up}</b>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        analysisVote === "down" ? "destructive" : "outline"
                      }
                      onClick={() => onVote("down")}
                      aria-pressed={analysisVote === "down"}
                      className="min-h-8 flex-1 text-xs"
                    >
                      <ThumbsDown className="size-3.5" aria-hidden="true" />
                      <span>{t.helpfulNo}</span>
                      <b className="font-mono">{analysisFeedback.down}</b>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pinned Sticky Bottom Action Bar — Non-blocking & Cancelable during Analysis! */}
      {!isExpanded && (
        <div className="shrink-0 border-t border-border/70 bg-card/95 p-3.5 backdrop-blur-md">
          {analysis ? (
            <Button
              type="button"
              onClick={onToggleExpand}
              className="w-full font-semibold"
            >
              <ArrowLeftToLine className="size-4" aria-hidden="true" />
              <span>{dl.detailPageTitle}</span>
            </Button>
          ) : isAnalyzing ? (
            <div className="flex items-center gap-2">
              <div className="flex min-h-10 flex-1 items-center gap-2.5 rounded-lg border border-border bg-secondary/70 px-3 py-2 text-xs font-medium text-foreground">
                <Sparkles
                  className="size-4 shrink-0 animate-pulse text-primary"
                  aria-hidden="true"
                />
                <span
                  key={liveStoryPhrase}
                  className="animate-phrase-reveal leading-snug"
                >
                  {liveStoryPhrase}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCancelAnalyze}
                className="min-h-10 shrink-0 px-3 text-xs"
              >
                {language === "tr" ? "Vazgeç" : "Cancel"}
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              onClick={onAnalyze}
              className="min-h-10 w-full font-semibold"
            >
              <span>{t.analyzeComments}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
