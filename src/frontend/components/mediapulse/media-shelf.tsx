"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

import { MediaCard } from "@/components/mediapulse/media-card";
import { UI_TEXT } from "@/lib/i18n";
import type { Media, Shelf, SupportedLanguage } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MediaShelf({
  shelf,
  language,
  selected,
  disabled,
  onSelectMedia,
  onShowAll,
}: {
  shelf: Shelf;
  language: SupportedLanguage;
  selected: Media | null;
  disabled?: boolean;
  onSelectMedia: (item: Media, shelf: Shelf) => void;
  onShowAll: (shelf: Shelf) => void;
}) {
  const t = UI_TEXT[language];
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [atRightEnd, setAtRightEnd] = useState(false);

  const syncScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 6) {
      setCanScrollLeft(false);
      setAtRightEnd(true);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 8);
    setAtRightEnd(el.scrollLeft >= maxScroll - 10);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    syncScrollState();
    el.addEventListener("scroll", syncScrollState, { passive: true });
    const observer = new ResizeObserver(syncScrollState);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", syncScrollState);
      observer.disconnect();
    };
  }, [syncScrollState, shelf.items.length]);

  function scrollLeft() {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: -Math.max(el.clientWidth * 0.82, 280),
      behavior: "smooth",
    });
  }

  function handleRightAction() {
    if (atRightEnd) {
      onShowAll(shelf);
      return;
    }
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: Math.max(el.clientWidth * 0.82, 280),
      behavior: "smooth",
    });
  }

  const isGame = shelf.items[0]?.category === "game";

  const fadeClass =
    canScrollLeft && !atRightEnd
      ? "carousel-fade-both"
      : canScrollLeft
        ? "carousel-fade-left"
        : !atRightEnd
          ? "carousel-fade-right"
          : "";

  return (
    <section className="min-w-0 space-y-2.5" aria-label={shelf.title}>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <h2 className="truncate font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {shelf.title}
          </h2>
          {shelf.subtitle && (
            <p className="truncate text-xs text-muted-foreground">
              {shelf.subtitle}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={scrollLeft}
            disabled={!canScrollLeft}
            aria-label={`${shelf.title} rafını sola kaydır`}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground transition-all duration-250 ease-in-out cursor-pointer hover:border-foreground/35 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35"
          >
            {/* Optical center-of-mass nudge for left chevron */}
            <ChevronLeft
              className="size-4 -translate-x-[0.5px]"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleRightAction}
            aria-label={
              atRightEnd
                ? `${shelf.title} rafının tümünü göster`
                : `${shelf.title} rafını sağa kaydır`
            }
            className={cn(
              "relative flex h-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border text-xs font-semibold whitespace-nowrap transition-[width,background-color,color,border-color] duration-280 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              atRightEnd
                ? "w-auto max-w-[148px] border-primary bg-primary px-2.5 text-primary-foreground shadow-soft hover:bg-primary/90 sm:w-[148px] sm:px-3"
                : "w-9 border-border bg-card text-foreground hover:border-foreground/35 hover:bg-secondary",
            )}
          >
            <span
              className={cn(
                "inline-flex items-center gap-1.5 transition-all duration-200 ease-in-out",
                atRightEnd
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none absolute translate-x-3 opacity-0",
              )}
            >
              <span>{t.showAll}</span>
              <ArrowRight
                className="size-3.5 translate-x-[0.5px]"
                aria-hidden="true"
              />
            </span>

            <ChevronRight
              aria-hidden="true"
              className={cn(
                "size-4 translate-x-[0.5px] transition-all duration-200 ease-in-out",
                atRightEnd
                  ? "pointer-events-none absolute -translate-x-3 opacity-0"
                  : "translate-x-0 opacity-100",
              )}
            />
          </button>
        </div>
      </div>

      {/* Carousel with smooth dynamic edge fade masks & non-clipped hover lift */}
      <div
        ref={trackRef}
        role="list"
        className={cn(
          "no-scrollbar -mx-1 -mt-2.5 flex gap-3.5 overflow-x-auto overscroll-x-auto px-1 pt-2.5 pb-1.5 scroll-smooth sm:gap-4",
          fadeClass,
        )}
      >
        {shelf.items.map((item) => (
          <MediaCard
            key={`${item.category}:${item.external_id}`}
            item={item}
            selected={
              selected?.category === item.category &&
              selected?.external_id === item.external_id
            }
            disabled={disabled}
            onSelect={(picked) => onSelectMedia(picked, shelf)}
            className={cn(
              "shrink-0",
              isGame
                ? "w-[235px] sm:w-[265px]"
                : "w-[138px] sm:w-[158px] lg:w-[168px]",
            )}
          />
        ))}
      </div>
    </section>
  );
}
