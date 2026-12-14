"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  Award,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  DollarSign,
  Eye,
  EyeOff,
  Film,
  Globe2,
  Layers,
  MinusCircle,
  ShieldAlert,
  Sparkles,
  Tag,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  Tv,
} from "lucide-react";

import {
  CountryFlag,
  ProviderLogoPill,
} from "@/components/mediapulse/brand-icons";
import { CastPortraitGallery } from "@/components/mediapulse/cast-rail";
import { HlsVideo } from "@/components/mediapulse/hls-video";
import { MediaLibraryActions } from "@/components/mediapulse/library-actions";
import { MediaCard } from "@/components/mediapulse/media-card";
import { CommunityVerdictCard } from "@/components/mediapulse/verdict-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ANALYSIS_UI_TEXT,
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

export function BentoSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <Skeleton className="h-52 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
      </div>
    </div>
  );
}

/** Professional Editorial Movie / Series / Game Detail Masthead (16:9 Native Trailer + Poster + Official Clearlogo + Full Dossier) */
export function ExpandedMediaHero({
  selected,
  preview,
  previewLoading,
  language,
  onSelectPerson,
}: {
  selected: Media;
  preview: PreviewResponse | null;
  previewLoading: boolean;
  language: SupportedLanguage;
  onSelectPerson: (person: PersonCredit) => void;
}) {
  const t = UI_TEXT[language];
  const dl = DETAIL_LABELS[language];
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [selected.external_id]);

  if (previewLoading && !preview) {
    return (
      <div className="space-y-4">
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  const facts = preview?.facts;
  const heroArt = preview?.backdrop_url || selected.image_url || "";
  const posterArt =
    selected.category === "game"
      ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${selected.external_id}/library_600x900.jpg`
      : preview?.media.image_url || selected.image_url || "";
  const posterFallback = preview?.media.image_url || selected.image_url || "";

  const showClearLogo = Boolean(preview?.logo_url) && !logoFailed;
  const hasTrailer = Boolean(
    preview?.trailer_youtube_key || preview?.trailer_mp4_url,
  );
  const fullDate = formatFullDate(
    preview?.media.release_date || selected.release_date || "",
    language,
  );
  const nextEpDate = preview?.next_episode_air_date
    ? formatFullDate(preview.next_episode_air_date, language)
    : "";

  const displayTitle = preview?.media.title || selected.title;

  const writers = (preview?.crew_highlights ?? []).filter(
    (c) => c.role === "Screenplay" || c.role === "Writer",
  );
  const composers = (preview?.crew_highlights ?? []).filter(
    (c) => c.role === "Composer",
  );
  const cinematographers = (preview?.crew_highlights ?? []).filter(
    (c) => c.role === "Cinematography",
  );

  const originCountries = preview?.origin_countries ?? [];
  const spokenLanguages = preview?.spoken_languages ?? [];
  const studios = preview?.production_companies ?? [];
  const keywords = preview?.keywords ?? [];
  const screenshots = preview?.screenshots ?? [];

  const hasDossierCells = Boolean(
    (preview?.directors && preview.directors.length > 0) ||
      writers.length > 0 ||
      composers.length > 0 ||
      cinematographers.length > 0 ||
      studios.length > 0 ||
      originCountries.length > 0 ||
      spokenLanguages.length > 0 ||
      preview?.budget ||
      preview?.revenue ||
      (preview?.developers && preview.developers.length > 0) ||
      (preview?.publishers && preview.publishers.length > 0) ||
      preview?.game_engine ||
      preview?.achievements_count ||
      preview?.pc_minimum ||
      (preview?.networks && preview.networks.length > 0) ||
      (preview?.platforms && preview.platforms.length > 0) ||
      facts?.hltb_main_hours,
  );

  return (
    <div className="space-y-4">
      {/* 1. True 16:9 Cinema Stage — Native Player Controls Only (#121212 off-black well) */}
      {(heroArt || hasTrailer) && (
        <div className="shadow-soft relative aspect-video w-full overflow-hidden rounded-2xl border border-border bg-[#121212]">
          {preview?.trailer_youtube_key ? (
            <iframe
              title={`${selected.title} trailer`}
              src={`https://www.youtube.com/embed/${preview.trailer_youtube_key}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : preview?.trailer_mp4_url ? (
            <HlsVideo
              src={preview.trailer_mp4_url}
              poster={heroArt}
              autoPlay
              muted
              loop
            />
          ) : (
            heroArt && (
              <img
                src={heroArt}
                alt=""
                className="h-full w-full object-cover object-center"
              />
            )
          )}
        </div>
      )}

      {/* 2. Editorial Masthead Card: Official Poster (Afiş) + Official Clearlogo + Metadata + Overview + Direct Platform Pills */}
      <section
        aria-label={dl.detailPageTitle}
        className="shadow-soft rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          {/* Official Vertical Poster (Afiş) */}
          {(posterArt || posterFallback) && (
            <div className="mx-auto w-40 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary shadow-md aspect-[2/3] sm:mx-0 sm:w-48 md:w-52 lg:w-60">
              <img
                src={posterArt || posterFallback}
                alt={displayTitle}
                onError={(e) => {
                  if (posterFallback && e.currentTarget.src !== posterFallback) {
                    e.currentTarget.src = posterFallback;
                  } else {
                    e.currentTarget.style.display = "none";
                  }
                }}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          {/* Official Logo Title + Badges + Synopsis + Direct Streaming Links */}
          <div className="min-w-0 flex-1 space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="font-semibold">
                {t.categories[selected.category]}
              </Badge>

              {preview?.collection_name && (
                <Badge variant="outline" className="gap-1 text-[11px]">
                  <Film className="size-3" aria-hidden="true" />
                  <span>{preview.collection_name}</span>
                </Badge>
              )}

              {originCountries.map((iso) => {
                const known = COUNTRY_CATALOG.some((c) => c.code === iso);
                return (
                  <span
                    key={iso}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2 py-0.5 text-[11px] font-medium text-foreground"
                  >
                    <CountryFlag code={iso} className="h-3 w-4" />
                    <span>
                      {known
                        ? getRegionLabel(iso as RegionCode, language)
                        : iso}
                    </span>
                  </span>
                );
              })}

              <span className="rounded-md border border-border px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                {facts?.age_rating ||
                  (language === "tr" ? "Yaş belirtilmemiş" : "Age N/A")}
              </span>

              {preview?.metacritic_score && (
                <span className="rounded-md border border-positive/40 bg-positive/12 px-2 py-0.5 font-mono text-[11px] font-bold text-positive">
                  Metacritic {preview.metacritic_score}
                </span>
              )}
            </div>

            <MediaLibraryActions media={selected} language={language} />

            {/* Official Clearlogo Title (Backgroundless with subtle optical drop-shadow) */}
            <div className="space-y-1.5">
              {showClearLogo ? (
                <>
                  <h2 className="sr-only">{displayTitle}</h2>
                  <img
                    src={preview!.logo_url}
                    alt={displayTitle}
                    onError={() => setLogoFailed(true)}
                    className="max-h-16 w-auto max-w-[280px] object-contain brightness-0 opacity-90 dark:brightness-100 dark:opacity-100 dark:drop-shadow-[0_3px_14px_rgba(0,0,0,0.75)] sm:max-h-20 sm:max-w-[340px]"
                  />
                  <p className="text-xs font-medium text-muted-foreground">
                    {displayTitle}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                    {displayTitle}
                  </h2>
                </>
              )}

              {preview?.tagline && (
                <p className="pt-0.5 font-display text-sm italic text-foreground/80">
                  “{preview.tagline}”
                </p>
              )}
            </div>

            {/* Primary Metadata Strip */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
              {fullDate && (
                <span className="font-medium text-foreground/90">
                  {fullDate}
                </span>
              )}

              {facts?.runtime_minutes && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="size-3.5" aria-hidden="true" />
                    {formatDuration(facts.runtime_minutes, language)}
                  </span>
                </>
              )}

              {selected.category === "series" &&
                (facts?.seasons || facts?.episodes) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Layers className="size-3.5" aria-hidden="true" />
                      {facts.seasons ? `${facts.seasons}S` : ""}
                      {facts.seasons && facts.episodes ? " · " : ""}
                      {facts.episodes ? `${facts.episodes}B` : ""}
                    </span>
                  </>
                )}

              {preview?.score !== null && preview?.score !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-foreground tabular-nums">
                    ★ {preview.score}/10 ·{" "}
                    {selected.source === "steam" ? "Steam" : "TMDB"}
                    {preview.vote_count ? (
                      <span className="font-normal text-muted-foreground">
                        ({preview.vote_count.toLocaleString()} {dl.votesCount})
                      </span>
                    ) : null}
                  </span>
                </>
              )}

              {preview?.price_formatted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-foreground">
                    {preview.price_formatted}
                    {preview.discount_percent ? (
                      <span className="rounded bg-positive/15 px-1.5 py-0.5 text-[10px] font-bold text-positive">
                        -{preview.discount_percent}%
                      </span>
                    ) : null}
                  </span>
                </>
              )}
            </div>

            {/* Genre Tags */}
            {facts && facts.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {facts.genres.map((g) => (
                  <Badge
                    key={g}
                    variant="outline"
                    className="bg-secondary/35 px-2.5 py-0.5 text-[11px]"
                  >
                    {g}
                  </Badge>
                ))}
              </div>
            )}

            {/* Synopsis */}
            {preview?.overview && (
              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {preview.overview}
              </p>
            )}

            {/* Official Streaming / Store Brand Pills (Direct Title Links) */}
            {preview?.watch_providers && preview.watch_providers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                  {t.watchNow}:
                </span>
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
            )}
          </div>
        </div>

        {/* 3. Production Credits & Technical Dossier Grid */}
        {hasDossierCells && (
          <div className="mt-5 border-t border-border pt-5">
            <h3 className="mb-3 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {dl.productionDossier}
            </h3>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {preview?.directors && preview.directors.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {t.director}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {preview.directors.map((dir) => (
                      <button
                        key={`ddir-${dir.id}`}
                        type="button"
                        onClick={() => onSelectPerson(dir)}
                        className="text-left text-xs font-semibold text-foreground underline-offset-4 hover:underline cursor-pointer"
                      >
                        {dir.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {writers.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {dl.writers}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                    {writers.map((w) => (
                      <button
                        key={`dwri-${w.id}`}
                        type="button"
                        onClick={() => onSelectPerson(w)}
                        className="text-left text-xs font-semibold text-foreground underline-offset-4 hover:underline cursor-pointer"
                      >
                        {w.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {composers.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {dl.composer}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                    {composers.map((comp) => (
                      <button
                        key={`dcomp-${comp.id}`}
                        type="button"
                        onClick={() => onSelectPerson(comp)}
                        className="text-left text-xs font-semibold text-foreground underline-offset-4 hover:underline cursor-pointer"
                      >
                        {comp.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {cinematographers.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {dl.cinematography}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                    {cinematographers.map((dop) => (
                      <button
                        key={`ddop-${dop.id}`}
                        type="button"
                        onClick={() => onSelectPerson(dop)}
                        className="text-left text-xs font-semibold text-foreground underline-offset-4 hover:underline cursor-pointer"
                      >
                        {dop.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {preview?.developers && preview.developers.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {t.developer}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold text-foreground">
                    {preview.developers.join(" · ")}
                  </strong>
                </div>
              )}

              {preview?.publishers && preview.publishers.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {t.publisher}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold text-foreground">
                    {preview.publishers.join(" · ")}
                  </strong>
                </div>
              )}

              {selected.category !== "game" && studios.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Building2 className="size-3" aria-hidden="true" />
                    {dl.studios}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold leading-snug text-foreground">
                    {studios.slice(0, 3).join(" · ")}
                  </strong>
                </div>
              )}

              {preview?.game_engine && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Cpu className="size-3" aria-hidden="true" />
                    {language === "tr" ? "Oyun Motoru" : "Game Engine"}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold text-foreground">
                    {preview.game_engine}
                  </strong>
                </div>
              )}

              {preview?.revenue ? (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <DollarSign className="size-3" aria-hidden="true" />
                    {t.boxOffice}
                  </span>
                  <strong className="mt-1 block font-mono text-sm font-bold tabular-nums text-foreground">
                    {formatMoneyUSD(preview.revenue)}
                  </strong>
                </div>
              ) : null}

              {preview?.budget ? (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {t.budget}
                  </span>
                  <strong className="mt-1 block font-mono text-sm font-semibold tabular-nums text-foreground">
                    {formatMoneyUSD(preview.budget)}
                  </strong>
                </div>
              ) : null}

              {preview?.achievements_count ? (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Award className="size-3" aria-hidden="true" />
                    {language === "tr" ? "Steam Başarımları" : "Achievements"}
                  </span>
                  <strong className="mt-1 block font-mono text-sm font-semibold tabular-nums text-foreground">
                    {preview.achievements_count}
                  </strong>
                </div>
              ) : null}

              {spokenLanguages.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Globe2 className="size-3" aria-hidden="true" />
                    {selected.category === "game"
                      ? language === "tr"
                        ? "Desteklenen Diller"
                        : "Supported Languages"
                      : dl.spokenLanguages}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold text-foreground">
                    {spokenLanguages.join(", ")}
                  </strong>
                </div>
              )}

              {preview?.networks && preview.networks.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Tv className="size-3" aria-hidden="true" />
                    {dl.network}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold text-foreground">
                    {preview.networks.join(" · ")}
                  </strong>
                </div>
              )}

              {nextEpDate && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {dl.nextEpisode}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold text-foreground">
                    {nextEpDate}
                  </strong>
                </div>
              )}

              {preview?.platforms && preview.platforms.length > 0 && (
                <div className="rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="block text-[11px] text-muted-foreground">
                    {dl.platforms}
                  </span>
                  <strong className="mt-1 block text-xs font-semibold text-foreground">
                    {preview.platforms.join(" · ")}
                  </strong>
                </div>
              )}

              {facts?.hltb_main_hours && (
                <div className="col-span-2 rounded-xl border border-border/80 bg-card/50 p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Trophy className="size-3" aria-hidden="true" />
                    {t.hltbTitle}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-3 font-mono text-xs tabular-nums text-foreground">
                    <span>
                      Ana:{" "}
                      <strong>
                        {formatHours(facts.hltb_main_hours, language)}
                      </strong>
                    </span>
                    {facts.hltb_extra_hours && (
                      <span>
                        +Yan:{" "}
                        <strong>
                          {formatHours(facts.hltb_extra_hours, language)}
                        </strong>
                      </span>
                    )}
                    {facts.hltb_completionist_hours && (
                      <span>
                        %100:{" "}
                        <strong>
                          {formatHours(
                            facts.hltb_completionist_hours,
                            language,
                          )}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {preview?.pc_minimum && (
                <div className="col-span-2 rounded-xl border border-border/80 bg-card/50 p-3 sm:col-span-3 xl:col-span-4">
                  <span className="block text-[11px] text-muted-foreground">
                    {language === "tr"
                      ? "Minimum Sistem Gereksinimleri"
                      : "Minimum System Requirements"}
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                    {preview.pc_minimum}
                  </p>
                </div>
              )}
            </div>

            {keywords.length > 0 && (
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Tag className="size-3" aria-hidden="true" />
                  {selected.category === "game"
                    ? dl.gameFeatures
                    : dl.keywords}
                  :
                </span>
                {keywords.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-md border border-border/70 bg-secondary/40 px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. In-Game Screenshots Strip (for Games) */}
        {screenshots.length > 1 && (
          <div className="mt-5 border-t border-border pt-5">
            <h3 className="mb-2.5 font-display text-sm font-semibold text-foreground">
              {language === "tr" ? "Oyun İçi Görseller" : "Screenshots"}
            </h3>
            <div className="carousel-fade-right no-scrollbar flex gap-3 overflow-x-auto overscroll-x-auto pb-1">
              {screenshots.map((scUrl, idx) => (
                <img
                  key={scUrl}
                  src={scUrl}
                  alt={`${displayTitle} screenshot ${idx + 1}`}
                  loading="lazy"
                  className="aspect-video w-56 shrink-0 rounded-xl border border-border object-cover sm:w-64"
                />
              ))}
            </div>
          </div>
        )}

        {/* 5. Horizontal Portrait Cast / Voice Cast Gallery with "Show All" Toggle */}
        {preview?.cast && preview.cast.length > 0 && (
          <div className="mt-5 border-t border-border pt-5">
            <CastPortraitGallery
              cast={preview.cast}
              language={language}
              titleOverride={
                selected.category === "game"
                  ? language === "tr"
                    ? "Seslendirme ve Oyuncu Kadrosu"
                    : "Voice & Performance Cast"
                  : undefined
              }
              onSelectPerson={onSelectPerson}
            />
          </div>
        )}
      </section>
    </div>
  );
}

export function AnalysisBento({
  analysis,
  selected,
  preview,
  language,
  loading,
  showSpoilers,
  onToggleSpoilers,
  analysisFeedback,
  analysisVote,
  onVote,
  onSelectSimilar,
}: {
  analysis: AnalysisResponse;
  selected: Media | null;
  preview: PreviewResponse | null;
  language: SupportedLanguage;
  loading: "search" | "analyze" | null;
  showSpoilers: boolean;
  onToggleSpoilers: (open: boolean) => void;
  analysisFeedback: { up: number; down: number };
  analysisVote: "up" | "down" | null;
  onVote: (value: "up" | "down") => void;
  onSelectSimilar: (item: Media) => void;
  onSelectPerson: (person: PersonCredit) => void;
}) {
  const t = UI_TEXT[language];
  const dl = DETAIL_LABELS[language];
  const at = ANALYSIS_UI_TEXT[language];

  const { result } = analysis;
  const selectedCategory = selected?.category ?? "movie";

  const tasteLiked = result.taste_guidance?.if_you_liked ?? [];
  const tasteDisliked = result.taste_guidance?.if_you_disliked ?? [];
  const targetSimilarCount = selectedCategory === "game" ? 8 : 10;
  const baseSimilar = result.similar_media ?? [];
  const seenSimilarIds = new Set(baseSimilar.map((item) => item.external_id));
  const extraRecommendations = (preview?.recommendations ?? [])
    .filter((item) => !seenSimilarIds.has(item.external_id))
    .map((item) => ({
      ...item,
      reason: "",
    }));
  const similarMedia = [...baseSimilar, ...extraRecommendations].slice(
    0,
    targetSimilarCount,
  );
  const rewatchDetails = result.rewatch_details ?? [];

  return (
    <div id="analysis-result" className="result space-y-4">
      {/* Editorial Section Header */}
      <div className="flex items-center justify-between gap-3 px-1 pt-1">
        <div>
          <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Sparkles
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span>{dl.communityIntelligence}</span>
          </h3>
          <p className="text-xs text-muted-foreground">
            {dl.communityPendingHint}
          </p>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          {analysis.cached
            ? at.cachedLabel
            : `${(analysis.latency_ms / 1000).toFixed(1)}s`}
        </span>
      </div>

      {/* Row 1: Executive Community Verdict & Consensus Scorecard */}
      <CommunityVerdictCard
        analysis={analysis}
        category={selectedCategory}
        language={language}
        overallScore={preview?.score}
      />

      {/* Row 2: Spoiler-Free Summary + Audience Fit */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="shadow-soft rounded-2xl border border-border bg-card p-5 xl:col-span-5">
          <h3 className="font-display text-sm font-semibold text-foreground">
            {t.spoilerFree}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {result.spoiler_free_summary}
          </p>
        </div>

        <div className="shadow-soft grid grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2 sm:divide-x sm:divide-border xl:col-span-7">
          <div className="space-y-2.5">
            <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-foreground">
              <CheckCircle2
                className="size-4 text-positive"
                aria-hidden="true"
              />
              {selectedCategory === "game"
                ? at.whoShouldPlay
                : at.whoShouldWatch}
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {result.who_should_watch.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5 sm:pl-4">
            <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-foreground">
              <MinusCircle
                className="size-4 text-negative"
                aria-hidden="true"
              />
              {selectedCategory === "game"
                ? at.whoShouldSkipPlay
                : at.whoShouldSkipWatch}
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {result.who_should_skip.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Row 3: Praised vs Criticized */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="shadow-soft rounded-2xl border border-border bg-card p-5">
          <h3 className="font-display text-sm font-semibold text-foreground">
            {at.praisedAspects}
          </h3>
          <div className="mt-3 divide-y divide-border">
            {result.praised_aspects.map((aspect, idx) => (
              <article
                key={aspect.topic}
                style={{ "--stagger-i": idx } as CSSProperties}
                className="stagger-row border-l-2 border-l-positive py-2.5 pl-3 first:pt-1 last:pb-1"
              >
                <h4 className="text-xs font-semibold text-foreground sm:text-sm">
                  {aspect.topic}
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {aspect.summary}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div className="shadow-soft rounded-2xl border border-border bg-card p-5">
          <h3 className="font-display text-sm font-semibold text-foreground">
            {at.criticizedAspects}
          </h3>
          <div className="mt-3 divide-y divide-border">
            {result.criticized_aspects.map((aspect, idx) => (
              <article
                key={aspect.topic}
                style={{ "--stagger-i": idx } as CSSProperties}
                className="stagger-row border-l-2 border-l-negative py-2.5 pl-3 first:pt-1 last:pb-1"
              >
                <h4 className="text-xs font-semibold text-foreground sm:text-sm">
                  {aspect.topic}
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {aspect.summary}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>

      {/* Row 4: Spoiler Vault */}
      <Collapsible open={showSpoilers} onOpenChange={onToggleSpoilers}>
        <div className="shadow-soft rounded-2xl border border-dashed border-border bg-card">
          <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-5">
            <div className="flex items-center gap-2">
              <ShieldAlert
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <h3 className="font-display text-sm font-semibold text-foreground">
                {t.spoilerVault}
              </h3>
            </div>
            <CollapsibleTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="spoiler-toggle min-h-9 w-full sm:w-auto"
              >
                {showSpoilers ? (
                  <EyeOff className="size-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="size-3.5" aria-hidden="true" />
                )}
                <span>{showSpoilers ? t.hideSpoilers : t.showSpoilers}</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform duration-200",
                    showSpoilers && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </Button>
            </CollapsibleTrigger>
          </div>

          <CollapsibleContent>
            <Separator />
            <div className="space-y-4 p-5">
              <div className="rounded-lg border border-negative/30 bg-negative/[0.06] p-4">
                <p className="text-xs leading-relaxed text-foreground/90 sm:text-sm">
                  {result.spoiler_section.summary}
                </p>
                {result.spoiler_section.details.length > 0 && (
                  <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
                    {result.spoiler_section.details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                )}
              </div>

              {rewatchDetails.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="font-display text-sm font-semibold text-foreground">
                    {t.rewatchDetails}
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {rewatchDetails.map((detail) => (
                      <article
                        key={detail.title}
                        className="rounded-lg border border-border bg-secondary/40 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h5 className="text-xs font-semibold text-foreground">
                            {detail.title}
                          </h5>
                          <Badge variant="outline" className="text-[10px]">
                            {detail.basis === "general"
                              ? at.basisGeneral
                              : at.basisComments}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {detail.detail}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CollapsibleContent>
        </div>
      </Collapsible>

      {/* Row 5: Similar Media / Recommendations */}
      {similarMedia.length > 0 && (
        <div className="shadow-soft rounded-2xl border border-border bg-card p-5">
          <h3 className="mb-3 font-display text-sm font-semibold text-foreground">
            {t.similarMedia}
          </h3>
          <div
            role="list"
            className={cn(
              "grid gap-3.5",
              selectedCategory === "game"
                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5",
            )}
          >
            {similarMedia.map((item) => (
              <MediaCard
                key={`${item.category}:${item.external_id}`}
                item={item}
                note={item.reason}
                onSelect={onSelectSimilar}
                disabled={false}
              />
            ))}
          </div>
          {tasteDisliked.length > 0 && (
            <p className="mt-3 border-t border-border pt-2.5 text-xs text-muted-foreground">
              <strong className="font-medium text-foreground">
                {selectedCategory === "game"
                  ? at.ifYouDislikedPlay
                  : at.ifYouDislikedWatch}
              </strong>{" "}
              {tasteDisliked.map((item) => item.title).join(" · ")}
            </p>
          )}
        </div>
      )}

      {similarMedia.length === 0 &&
        (tasteLiked.length > 0 || tasteDisliked.length > 0) && (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-background p-5 sm:grid-cols-2">
            {tasteLiked.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-positive">
                  {selectedCategory === "game"
                    ? at.ifYouLikedPlay
                    : at.ifYouLikedWatch}
                </h4>
                <ul className="divide-y divide-border text-xs">
                  {tasteLiked.map((item) => (
                    <li key={item.title} className="py-1.5">
                      <strong className="block font-medium text-foreground">
                        {item.title}
                      </strong>
                      {item.reason && (
                        <span className="text-muted-foreground">
                          {item.reason}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

      {/* Row 6: Vote Feedback */}
      <div className="shadow-soft rounded-2xl border border-border bg-card p-5">
        <div className="analysis-vote flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h3 className="font-display text-sm font-semibold text-foreground">
            {t.helpfulQuestion}
          </h3>
          <div className="analysis-vote-actions flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={analysisVote === "up" ? "default" : "outline"}
              onClick={() => onVote("up")}
              aria-pressed={analysisVote === "up"}
              className="vote-button min-h-9"
            >
              <ThumbsUp className="size-3.5" aria-hidden="true" />
              <span>{t.helpfulYes}</span>
              <b className="font-mono text-xs tabular-nums">
                {analysisFeedback.up}
              </b>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={analysisVote === "down" ? "destructive" : "outline"}
              onClick={() => onVote("down")}
              aria-pressed={analysisVote === "down"}
              className="vote-button min-h-9"
            >
              <ThumbsDown className="size-3.5" aria-hidden="true" />
              <span>{t.helpfulNo}</span>
              <b className="font-mono text-xs tabular-nums">
                {analysisFeedback.down}
              </b>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
