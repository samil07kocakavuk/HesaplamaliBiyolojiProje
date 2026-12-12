"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Sparkles, User, X } from "lucide-react";

import {
  ANALYSIS_STORY_PHRASES,
  DETAIL_LABELS,
  UI_TEXT,
} from "@/lib/i18n";
import type {
  Category,
  PersonCredit,
  SupportedLanguage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

/** Horizontal Portrait Cast / Voice Cast Gallery with Left/Right Scroll & "Show All" Grid Toggle */
export function CastPortraitGallery({
  cast,
  language,
  compact = false,
  titleOverride,
  onSelectPerson,
}: {
  cast: PersonCredit[];
  language: SupportedLanguage;
  compact?: boolean;
  titleOverride?: string;
  onSelectPerson: (person: PersonCredit) => void;
}) {
  const t = UI_TEXT[language];
  const dl = DETAIL_LABELS[language];
  const [showAll, setShowAll] = useState(false);
  const [isCollapsing, setIsCollapsing] = useState(false);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowAll(false);
    const el = railRef.current;
    if (el) {
      el.scrollLeft = 0;
    }
  }, [cast]);

  useEffect(() => {
    const el = railRef.current;
    if (!el || showAll) return;
    const sync = () => {
      const max = el.scrollWidth - el.clientWidth;
      setCanLeft(el.scrollLeft > 6);
      setCanRight(max > 6 && el.scrollLeft < max - 8);
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", sync);
      ro.disconnect();
    };
  }, [cast, showAll]);

  if (!cast || cast.length === 0) return null;

  const threshold = compact ? 4 : 7;
  const canExpand = cast.length > threshold;

  function handleCollapseCast() {
    if (isCollapsing) return;
    setIsCollapsing(true);
    window.setTimeout(() => {
      setShowAll(false);
      setIsCollapsing(false);
    }, 260);
  }

  function scrollRail(dir: -1 | 1) {
    if (!railRef.current) return;
    railRef.current.scrollBy({
      left: dir * (compact ? 240 : 420),
      behavior: "smooth",
    });
  }

  function renderPortraitCard(actor: PersonCredit, isGrid: boolean) {
    return (
      <button
        key={`cast-portrait-${actor.id}-${actor.role}`}
        type="button"
        onClick={() => onSelectPerson(actor)}
        className={cn(
          "group flex flex-col rounded-xl text-left transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          !isGrid &&
            (compact ? "w-[82px] shrink-0" : "w-[104px] shrink-0 sm:w-[112px]"),
        )}
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-border bg-secondary/70 transition-colors group-hover:border-foreground/45">
          {actor.profile_url ? (
            <img
              src={actor.profile_url}
              alt={actor.name}
              loading="lazy"
              className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-secondary/80 text-muted-foreground">
              <User className="size-5 opacity-60" aria-hidden="true" />
              <span className="font-mono text-[10px] font-semibold">
                {initials(actor.name)}
              </span>
            </div>
          )}
        </div>
        <strong className="mt-1.5 line-clamp-1 text-[11.5px] font-semibold leading-snug text-foreground group-hover:underline">
          {actor.name}
        </strong>
        {actor.role && (
          <span className="line-clamp-1 text-[10.5px] leading-tight text-muted-foreground">
            {actor.role}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3
            className={cn(
              "font-semibold text-foreground",
              compact ? "text-xs" : "font-display text-sm",
            )}
          >
            {titleOverride || t.cast}
          </h3>
          <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
            {cast.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!showAll && cast.length > (compact ? 3 : 5) && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollRail(-1)}
                aria-label="Sola kaydır"
                className="grid size-6 place-items-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground cursor-pointer"
              >
                <ChevronLeft
                  className="size-3.5 -translate-x-[0.5px]"
                  aria-hidden="true"
                />
              </button>
              {canRight || !canExpand ? (
                <button
                  type="button"
                  onClick={() => scrollRail(1)}
                  aria-label="Sağa kaydır"
                  className="grid size-6 place-items-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground cursor-pointer"
                >
                  <ChevronRight
                    className="size-3.5 translate-x-[0.5px]"
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  aria-expanded={showAll}
                  onClick={() => setShowAll(true)}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground cursor-pointer"
                >
                  {`${dl.showAllCast} (${cast.length})`}
                </button>
              )}
            </div>
          )}

          {showAll && canExpand && (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={handleCollapseCast}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground cursor-pointer"
            >
              {dl.showLessCast}
            </button>
          )}
        </div>
      </div>

      {showAll ? (
        <div
          key="cast-grid"
          className={cn(
            "grid gap-3 pt-0.5 transition-all duration-260 ease-in-out",
            isCollapsing
              ? "opacity-0 -translate-y-2 scale-[0.98]"
              : "animate-smooth-enter opacity-100 translate-y-0 scale-100",
            compact
              ? "grid-cols-3"
              : "grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7",
          )}
        >
          {cast.map((actor, idx) => (
            <div
              key={`cast-grid-item-${actor.id}-${actor.role}`}
              style={{ "--stagger-i": Math.min(idx, 12) } as CSSProperties}
              className="stagger-row"
            >
              {renderPortraitCard(actor, true)}
            </div>
          ))}
        </div>
      ) : (
        <div
          key="cast-rail"
          ref={railRef}
          className={cn(
            "animate-smooth-enter no-scrollbar flex gap-2.5 overflow-x-auto overscroll-x-auto scroll-smooth pb-1",
            canLeft && canRight
              ? "carousel-fade-both"
              : canLeft
                ? "carousel-fade-left"
                : canRight
                  ? "carousel-fade-right"
                  : "",
          )}
        >
          {cast.map((actor) => renderPortraitCard(actor, false))}
        </div>
      )}
    </div>
  );
}

/** Hook returning calmly paced (4.8s) non-technical storytelling phrases while analyzing */
export function useAnalysisStoryPhrase(
  active: boolean,
  category: Category,
  language: SupportedLanguage,
): { phrase: string; stepIndex: number; totalSteps: number } {
  const phrases =
    ANALYSIS_STORY_PHRASES[language]?.[category] ??
    ANALYSIS_STORY_PHRASES.tr[category];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!active) {
      setIdx(0);
      return;
    }
    const interval = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % phrases.length);
    }, 4800);
    return () => window.clearInterval(interval);
  }, [active, phrases.length]);

  return {
    phrase: phrases[idx % phrases.length] ?? phrases[0],
    stepIndex: (idx % phrases.length) + 1,
    totalSteps: phrases.length,
  };
}

/** Engaging Non-Technical Analysis Progress Card with Spinning Cogwheel & Smooth Animated Phrase Transitions */
export function AnalysisStoryLoader({
  category,
  language,
  compact = false,
  onCancel,
}: {
  category: Category;
  language: SupportedLanguage;
  compact?: boolean;
  onCancel?: () => void;
}) {
  const { phrase, stepIndex, totalSteps } = useAnalysisStoryPhrase(
    true,
    category,
    language,
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "rounded-xl border border-border bg-background",
        compact ? "space-y-2.5 p-3.5" : "space-y-3.5 p-5",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5 overflow-hidden">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-secondary/80 text-primary">
            <Sparkles
              className="size-4 animate-pulse"
              aria-hidden="true"
            />
          </span>
          <p
            key={phrase}
            className={cn(
              "animate-phrase-reveal font-medium text-foreground",
              compact ? "text-xs leading-snug" : "text-sm leading-snug",
            )}
          >
            {phrase}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
            {stepIndex}/{totalSteps}
          </span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              title={language === "tr" ? "Analizi durdur" : "Cancel"}
              aria-label={language === "tr" ? "Analizi durdur" : "Cancel"}
              className="grid size-6 place-items-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground cursor-pointer"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div className="h-full w-2/5 rounded-full bg-primary animate-scan-bar" />
      </div>
    </div>
  );
}
