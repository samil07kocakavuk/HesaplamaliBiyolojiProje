"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ChevronDown,
  Film,
  Gamepad2,
  RotateCcw,
  Tv,
} from "lucide-react";

import {
  AwardIcon,
  ProviderLogoPill,
} from "@/components/mediapulse/brand-icons";
import { UI_TEXT, awardFullLabel, genreLabel } from "@/lib/i18n";
import {
  GENRE_IDS_BY_CATEGORY,
  PAGE_SIZE_OPTIONS,
  getAwardsForRegion,
  getProvidersForRegion,
  type Category,
  type FilterState,
  type RegionCode,
  type SortKey,
  type SupportedLanguage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const CATEGORIES: Category[] = ["movie", "series", "game"];

const categoryIcons: Record<Category, typeof Film> = {
  movie: Film,
  series: Tv,
  game: Gamepad2,
};

const INITIAL_VISIBLE_GENRES = 8;
const OLDEST_MEDIA_YEAR = 1888;

function normalizeYearBound(raw: string, currentYear: number): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (!digits) return "";
  const num = Number(digits);
  if (Number.isNaN(num)) return "";
  if (num < OLDEST_MEDIA_YEAR) return String(OLDEST_MEDIA_YEAR);
  if (num > currentYear) return String(currentYear);
  return String(num);
}

export function FilterSidebar({
  category,
  language,
  region,
  filters,
  pageSize,
  activeFilterCount,
  disabled,
  onCategoryChange,
  onFiltersChange,
  onPageSizeChange,
  onResetFilters,
}: {
  category: Category;
  language: SupportedLanguage;
  region: RegionCode;
  filters: FilterState;
  pageSize: number;
  activeFilterCount: number;
  disabled: boolean;
  onCategoryChange: (next: Category) => void;
  onFiltersChange: (patch: Partial<FilterState>) => void;
  onPageSizeChange: (next: number) => void;
  onResetFilters: () => void;
}) {
  const t = UI_TEXT[language];
  const currentYear = new Date().getFullYear();

  const [genresExpanded, setGenresExpanded] = useState(false);
  const [tabGliding, setTabGliding] = useState(false);
  const [ratingMoving, setRatingMoving] = useState(false);
  const [sizeMoving, setSizeMoving] = useState(false);
  const [minDraft, setMinDraft] = useState(filters.yearFrom);
  const [maxDraft, setMaxDraft] = useState(filters.yearTo);

  const glideTimer = useRef<number | null>(null);
  const ratingTimer = useRef<number | null>(null);
  const sizeTimer = useRef<number | null>(null);

  useEffect(() => {
    setMinDraft(filters.yearFrom);
  }, [filters.yearFrom]);

  useEffect(() => {
    setMaxDraft(filters.yearTo);
  }, [filters.yearTo]);

  const activeCatIndex = Math.max(0, CATEGORIES.indexOf(category));

  const selectedGenres = filters.genre
    ? filters.genre.split(",").filter(Boolean)
    : [];

  const allGenres = GENRE_IDS_BY_CATEGORY[category];
  const initialGenres = allGenres.slice(0, INITIAL_VISIBLE_GENRES);
  const extraGenres = allGenres.slice(INITIAL_VISIBLE_GENRES);
  const regionalProviders = getProvidersForRegion(region);

  const ratingNumeric = filters.minRating ? Number(filters.minRating) : 0;
  const ratingPct = Math.min(100, Math.max(0, (ratingNumeric / 9) * 100));

  const pageSizePct = Math.min(
    100,
    Math.max(0, ((pageSize - 12) / (48 - 12)) * 100),
  );

  function handleTabSwitch(next: Category) {
    if (next === category) return;
    setTabGliding(true);
    if (glideTimer.current) window.clearTimeout(glideTimer.current);
    glideTimer.current = window.setTimeout(() => setTabGliding(false), 260);
    onCategoryChange(next);
  }

  function pulseKnob(
    setter: (v: boolean) => void,
    timerRef: React.MutableRefObject<number | null>,
  ) {
    setter(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setter(false), 210);
  }

  function toggleGenre(genreId: string) {
    if (category === "game") {
      onFiltersChange({
        genre: filters.genre === genreId ? "" : genreId,
      });
      return;
    }
    const next = selectedGenres.includes(genreId)
      ? selectedGenres.filter((id) => id !== genreId)
      : [...selectedGenres, genreId];
    onFiltersChange({ genre: next.join(",") });
  }

  function handleMinYearChange(raw: string) {
    const clean = raw.replace(/\D/g, "").slice(0, 4);
    if (clean === "") {
      setMinDraft("");
      if (filters.yearFrom !== "") onFiltersChange({ yearFrom: "" });
      return;
    }
    if (clean.length === 4) {
      const clamped = normalizeYearBound(clean, currentYear);
      setMinDraft(clamped);
      onFiltersChange({ yearFrom: clamped });
    } else {
      setMinDraft(clean);
    }
  }

  function handleMaxYearChange(raw: string) {
    const clean = raw.replace(/\D/g, "").slice(0, 4);
    if (clean === "") {
      setMaxDraft("");
      if (filters.yearTo !== "") onFiltersChange({ yearTo: "" });
      return;
    }
    if (clean.length === 4) {
      const clamped = normalizeYearBound(clean, currentYear);
      setMaxDraft(clamped);
      onFiltersChange({ yearTo: clamped });
    } else {
      setMaxDraft(clean);
    }
  }

  function commitMinYearOnBlur() {
    if (!minDraft) {
      if (filters.yearFrom !== "") onFiltersChange({ yearFrom: "" });
      return;
    }
    const clamped = normalizeYearBound(minDraft, currentYear);
    setMinDraft(clamped);
    if (clamped !== filters.yearFrom) {
      onFiltersChange({ yearFrom: clamped });
    }
  }

  function commitMaxYearOnBlur() {
    if (!maxDraft) {
      if (filters.yearTo !== "") onFiltersChange({ yearTo: "" });
      return;
    }
    const clamped = normalizeYearBound(maxDraft, currentYear);
    setMaxDraft(clamped);
    if (clamped !== filters.yearTo) {
      onFiltersChange({ yearTo: clamped });
    }
  }

  return (
    /* Proximity architecture: gap-5 (20px) between unrelated sections; space-y-1.5 (6px) inside related controls */
    <div className="flex flex-col gap-5 p-4">
      {/* 1. Category Switcher — Concentric Radius (outer 12px - pad 4px = inner 8px) + Sliding Glider Pill */}
      <div
        role="tablist"
        aria-label="Kategori seç"
        style={{ "--r-outer": "12px", "--p-shell": "4px" } as CSSProperties}
        className="category-switch concentric-shell relative grid grid-cols-3 border border-border bg-background"
      >
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${activeCatIndex * 100}%, 0, 0) ${
              tabGliding ? "scaleX(1.06) scaleY(0.93)" : "scale(1)"
            }`,
          }}
          className="concentric-child pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] bg-primary shadow-soft transition-transform duration-260 ease-in-out"
        />

        {CATEGORIES.map((item) => {
          const Icon = categoryIcons[item];
          const active = category === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={disabled}
              onClick={() => handleTabSwitch(item)}
              className={cn(
                "concentric-child relative z-10 flex min-h-9 flex-col items-center justify-center gap-0.5 px-2 py-1.5 text-xs font-medium transition-[color,transform] duration-200 ease-in-out cursor-pointer active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "font-semibold text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && item === "game" ? (
                <svg
                  viewBox="0 0 24 24"
                  className="size-3.5 -translate-y-[0.5px]"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.687 6.531A3.5 3.5 0 0 0 5.5 19a3.5 3.5 0 0 0 2.75-1.337l1.2-1.52A1.5 1.5 0 0 1 10.63 15.5h2.74a1.5 1.5 0 0 1 1.18.643l1.2 1.52A3.5 3.5 0 0 0 18.5 19a3.5 3.5 0 0 0 3.485-3.879l-.687-6.531A4 4 0 0 0 17.32 5Z"
                  />
                  <path
                    fill="var(--primary)"
                    d="M7.5 8.5h1.5V10h1.5v1.5H9V13H7.5v-1.5H6V10h1.5V8.5Z"
                  />
                  <circle cx="15.25" cy="11.5" r="1" fill="var(--primary)" />
                  <circle cx="17.5" cy="9.75" r="1" fill="var(--primary)" />
                </svg>
              ) : (
                <Icon
                  className={cn(
                    "size-3.5 -translate-y-[0.5px]",
                    active && "fill-current",
                  )}
                  stroke={active ? "var(--primary)" : "currentColor"}
                  aria-hidden="true"
                />
              )}
              <span>{t.categories[item]}</span>
            </button>
          );
        })}
      </div>

      {/* 2. Sort By — Unselected by default, at the very top of filter controls */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wide text-muted-foreground">
            {t.sortBy}
          </span>

          <button
            type="button"
            disabled={activeFilterCount === 0}
            onClick={onResetFilters}
            title={t.resetFilters}
            aria-label={t.resetFilters}
            className={cn(
              "grid size-6.5 place-items-center rounded-md bg-transparent transition-colors duration-150 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              activeFilterCount > 0
                ? "text-foreground cursor-pointer hover:opacity-75"
                : "text-muted-foreground/30 cursor-not-allowed",
            )}
          >
            <RotateCcw
              className="size-3.5 -translate-x-[0.3px]"
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(["popularity", "rating", "newest", "votes"] as SortKey[]).map(
            (val) => {
              const active = filters.sortBy === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onFiltersChange({ sortBy: active ? "" : val })
                  }
                  className={cn(
                    "rounded-lg border px-2.5 py-2 text-left text-[11px] leading-tight transition-colors duration-150 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary font-semibold text-primary-foreground shadow-soft"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {t.sortOptions[val]}
                </button>
              );
            },
          )}
        </div>
      </div>

      {/* 3. Genres — Uniform 6px (gap-1.5 / pt-1.5) spacing across initial & expanded rows + Centered "Daha fazla" */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold tracking-wide text-muted-foreground">
          {t.genres}
        </span>

        <div>
          <div className="flex flex-wrap gap-1.5">
            {initialGenres.map((gid) => {
              const isSelected = selectedGenres.includes(gid);
              return (
                <button
                  key={gid}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleGenre(gid)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs transition-colors duration-150 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary bg-primary font-medium text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {genreLabel(gid, language)}
                </button>
              );
            })}
          </div>

          {extraGenres.length > 0 && (
            <>
              <div
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-260 ease-in-out",
                  genresExpanded
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  {/* Exact pt-1.5 (6px) matches gap-1.5 (6px) with zero extra gap! */}
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {extraGenres.map((gid) => {
                      const isSelected = selectedGenres.includes(gid);
                      return (
                        <button
                          key={gid}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleGenre(gid)}
                          className={cn(
                            "rounded-md border px-2.5 py-1 text-xs transition-colors duration-150 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isSelected
                              ? "border-primary bg-primary font-medium text-primary-foreground"
                              : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                          )}
                        >
                          {genreLabel(gid, language)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                aria-expanded={genresExpanded}
                onClick={() => setGenresExpanded((v) => !v)}
                className="mx-auto mt-2 flex items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors duration-150 cursor-pointer hover:text-foreground focus-visible:outline-none"
              >
                <span>{genresExpanded ? t.showLess : t.showMore}</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 translate-y-[0.5px] transition-transform duration-200 ease-in-out",
                    genresExpanded && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4. Major Awards Filter — Staggered Rows (~50ms apart) + Textless Emblems in Pills */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold tracking-wide text-muted-foreground">
          {t.awards}
        </span>
        <div key={`${category}:${region}`} className="grid grid-cols-1 gap-1.5">
          {getAwardsForRegion(category, region).map((aw, idx) => {
            const active = filters.award === aw.id;
            const fullTitle = awardFullLabel(category, aw.id, language);
            return (
              <button
                key={aw.id}
                type="button"
                aria-pressed={active}
                style={{ "--stagger-i": idx } as CSSProperties}
                onClick={() =>
                  onFiltersChange({ award: active ? "" : aw.id })
                }
                className={cn(
                  "stagger-row flex min-h-9 items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-left text-xs transition-all duration-150 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-mixed/65 bg-mixed/15 font-semibold text-mixed ring-1 ring-mixed/30"
                    : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                )}
              >
                <AwardIcon slug={aw.slug} className="-translate-y-[0.5px]" />
                <span className="truncate leading-snug">{fullTitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Streaming Platforms (No region badge label next to title) */}
      {category !== "game" && regionalProviders.length > 0 && (
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold tracking-wide text-muted-foreground">
            {t.streaming}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {regionalProviders.map((prov) => {
              const active = filters.provider === prov.id;
              return (
                <ProviderLogoPill
                  key={prov.id}
                  slug={prov.slug}
                  name={prov.name}
                  active={active}
                  onClick={() =>
                    onFiltersChange({ provider: active ? "" : prov.id })
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {/* 6. Release Year — No presets; static bounds [1888 .. currentYear], standalone Min/Max */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold tracking-wide text-muted-foreground">
          {t.releaseYear}
        </span>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            placeholder={t.minYear}
            aria-label={t.minYear}
            value={minDraft}
            onChange={(e) => handleMinYearChange(e.target.value)}
            onBlur={commitMinYearOnBlur}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitMinYearOnBlur();
              }
            }}
            className="h-8.5 rounded-lg border border-border bg-background px-2.5 font-mono text-xs tabular-nums text-foreground placeholder:text-muted-foreground/65 transition-colors focus-visible:border-foreground/50 focus-visible:outline-none"
          />
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            placeholder={t.maxYear}
            aria-label={t.maxYear}
            value={maxDraft}
            onChange={(e) => handleMaxYearChange(e.target.value)}
            onBlur={commitMaxYearOnBlur}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitMaxYearOnBlur();
              }
            }}
            className="h-8.5 rounded-lg border border-border bg-background px-2.5 font-mono text-xs tabular-nums text-foreground placeholder:text-muted-foreground/65 transition-colors focus-visible:border-foreground/50 focus-visible:outline-none"
          />
        </div>
      </div>

      {/* 7. Minimum Rating — Squash & Stretch Knob Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="min-rating-slider"
            className="text-[11px] font-semibold tracking-wide text-muted-foreground"
          >
            {t.minRating}
          </label>
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors",
              ratingNumeric > 0
                ? "border-primary bg-primary font-semibold text-primary-foreground"
                : "border-border bg-background text-muted-foreground",
            )}
          >
            {ratingNumeric > 0 ? `★ ${ratingNumeric.toFixed(1)}+` : "0.0"}
          </span>
        </div>

        <div className="px-0.5 pt-1">
          <input
            id="min-rating-slider"
            type="range"
            min={0}
            max={9}
            step={0.5}
            value={ratingNumeric}
            aria-label={t.minRating}
            onChange={(e) => {
              pulseKnob(setRatingMoving, ratingTimer);
              const val = Number(e.target.value);
              onFiltersChange({
                minRating: val <= 0 ? "" : String(val),
              });
            }}
            style={{
              background: `linear-gradient(to right, var(--foreground) 0%, var(--foreground) ${ratingPct}%, var(--secondary) ${ratingPct}%, var(--secondary) 100%)`,
            }}
            className={cn(
              "mp-slider w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              ratingMoving && "knob-moving",
            )}
          />
          <div className="mt-1.5 flex justify-between font-mono text-[10px] tabular-nums text-muted-foreground">
            <span>0</span>
            <span>3.0</span>
            <span>6.0</span>
            <span>7.5</span>
            <span>9.0</span>
          </div>
        </div>
      </div>

      {/* 8. Items Per Load — Stepped 4-Point Snap Slider (12 · 24 · 36 · 48) + Squash & Stretch Knob */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="page-size-slider"
            className="text-[11px] font-semibold tracking-wide text-muted-foreground"
          >
            {t.itemsPerLoad}
          </label>
        </div>

        <div className="px-0.5 pt-1">
          <div className="relative flex items-center">
            <input
              id="page-size-slider"
              type="range"
              min={12}
              max={48}
              step={12}
              value={pageSize}
              aria-label={t.itemsPerLoad}
              onChange={(e) => {
                pulseKnob(setSizeMoving, sizeTimer);
                const snapped = Math.round(Number(e.target.value) / 12) * 12;
                onPageSizeChange(
                  Math.min(48, Math.max(12, snapped)),
                );
              }}
              style={{
                background: `linear-gradient(to right, var(--foreground) 0%, var(--foreground) ${pageSizePct}%, var(--secondary) ${pageSizePct}%, var(--secondary) 100%)`,
              }}
              className={cn(
                "mp-slider relative z-10 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                sizeMoving && "knob-moving",
              )}
            />
          </div>

          <div className="mt-1.5 flex justify-between font-mono text-[10px] tabular-nums">
            {PAGE_SIZE_OPTIONS.map((stepVal) => {
              const active = pageSize === stepVal;
              return (
                <button
                  key={stepVal}
                  type="button"
                  onClick={() => {
                    pulseKnob(setSizeMoving, sizeTimer);
                    onPageSizeChange(stepVal);
                  }}
                  className={cn(
                    "rounded px-1 py-0.5 transition-colors cursor-pointer",
                    active
                      ? "font-bold text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {stepVal}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
