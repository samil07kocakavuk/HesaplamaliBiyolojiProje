"use client";

import { useState } from "react";
import { Bookmark, Check, CheckCircle2, Film, Gamepad2, Heart, Tv } from "lucide-react";

import {
  mediaLibraryKey,
  useAuth,
} from "@/components/mediapulse/auth-provider";
import type { Category, Media } from "@/lib/types";
import { cn } from "@/lib/utils";

const categoryIcons: Record<Category, typeof Film> = {
  movie: Film,
  series: Tv,
  game: Gamepad2,
};

export function MediaCard({
  item,
  note,
  selected = false,
  compact = false,
  uniformPoster = false,
  className,
  onSelect,
  disabled,
}: {
  item: Media;
  note?: string;
  selected?: boolean;
  compact?: boolean;
  uniformPoster?: boolean;
  className?: string;
  onSelect: (item: Media) => void;
  disabled?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const { libraryMap, toggleFavorite } = useAuth();
  const libEntry = libraryMap[mediaLibraryKey(item.category, item.external_id)];
  const isFavorite = Boolean(libEntry?.is_favorite);
  const listStatus = libEntry?.list_status ?? "none";

  const year = item.release_date ? item.release_date.slice(0, 4) : "";
  const Icon = categoryIcons[item.category];
  const showImage = Boolean(item.image_url) && !imgFailed;

  async function handleCardFavorite(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    event.preventDefault();
    if (favBusy) return;
    setFavBusy(true);
    try {
      await toggleFavorite(item);
    } catch {
      // Handled gracefully
    } finally {
      setFavBusy(false);
    }
  }

  if (compact) {
    return (
      <div role="listitem">
        <button
          type="button"
          aria-pressed={selected}
          disabled={disabled}
          onClick={() => onSelect(item)}
          className={cn(
            `media-card ${item.category}`,
            "group flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-[background-color,border-color,transform] duration-150 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
            selected
              ? "border-primary bg-secondary text-foreground"
              : "border-transparent bg-transparent text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
            className,
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "relative block shrink-0 overflow-hidden rounded border border-border bg-secondary",
              item.category === "game"
                ? "w-20 aspect-[460/215]"
                : "w-10 aspect-[2/3]",
            )}
          >
            {showImage ? (
              <img
                src={item.image_url}
                alt=""
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="grid h-full w-full place-items-center text-[10px] font-semibold text-muted-foreground">
                {item.title.slice(0, 2).toLocaleUpperCase("tr")}
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <strong className="line-clamp-2 block text-xs font-medium leading-snug text-foreground">
              {item.title}
            </strong>
            {year && (
              <span className="mt-0.5 block font-mono text-[10px] tabular-nums text-muted-foreground">
                {year}
              </span>
            )}
          </span>
          {selected && (
            <span
              aria-hidden="true"
              className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
            >
              <Check className="size-3 stroke-[2.5]" />
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div role="listitem" className={cn("relative group/card", className)}>
      <button
        type="button"
        aria-pressed={selected}
        disabled={disabled}
        onClick={() => onSelect(item)}
        className={cn(
          `media-card ${item.category}`,
          "group flex w-full flex-col gap-2 text-left transition-transform duration-200 cursor-pointer active:scale-[0.98] active:translate-y-0 hover:-translate-y-1 focus-visible:outline-none disabled:cursor-wait disabled:opacity-55 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "media-poster relative block w-full overflow-hidden rounded-lg border bg-card transition-colors duration-200",
            item.category === "game" && !uniformPoster
              ? "aspect-[460/215]"
              : "aspect-[2/3]",
            selected
              ? "border-foreground ring-2 ring-foreground/30"
              : "border-border group-hover:border-foreground/55 group-focus-visible:border-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring",
          )}
        >
          {showImage ? (
            <img
              src={item.image_url}
              alt=""
              loading="lazy"
              onError={() => setImgFailed(true)}
              className={cn(
                "h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
                "object-cover",
              )}
            />
          ) : (
            <span className="flex h-full w-full flex-col justify-between bg-card p-3.5 text-muted-foreground">
              <Icon className="size-4 text-muted-foreground" />
              <span className="line-clamp-3 font-display text-sm font-semibold leading-snug text-foreground/85">
                {item.title}
              </span>
            </span>
          )}

          {/* Circular check-only badge when selected (no "Seçili" text) */}
          {selected && (
            <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-md">
              <Check className="size-3.5 stroke-[2.75]" />
            </span>
          )}

          {!selected && listStatus !== "none" && (
            <span
              className={cn(
                "absolute top-2 right-2 grid size-6 place-items-center rounded-full border border-white/15 bg-zinc-950/75 shadow-sm backdrop-blur-sm",
                listStatus === "completed"
                  ? "text-emerald-400"
                  : "text-amber-400",
              )}
            >
              {listStatus === "completed" ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <Bookmark className="size-3 fill-current" />
              )}
            </span>
          )}
        </span>

        <span className="media-meta flex min-w-0 flex-col gap-0.5 px-0.5">
          <strong className="line-clamp-1 text-xs font-medium leading-snug text-foreground sm:text-[13px]">
            {item.title}
          </strong>
          {year && (
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {year}
            </span>
          )}
          {note && (
            <span className="media-reason line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
              {note}
            </span>
          )}
        </span>
      </button>

      {/* Sibling Floating Favorite Button (valid semantic HTML, redirects guest to /auth) */}
      <button
        type="button"
        data-testid={`card-favorite-${item.category}-${item.external_id}`}
        aria-label={isFavorite ? "Favorilerden çıkar" : "Favorilere ekle"}
        aria-pressed={isFavorite}
        disabled={favBusy || disabled}
        onClick={handleCardFavorite}
        className={cn(
          "absolute top-2 left-2 z-10 grid size-7 place-items-center rounded-full border backdrop-blur-md transition-all duration-150 cursor-pointer active:scale-90 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isFavorite
            ? "border-rose-500/50 bg-zinc-950/80 text-rose-500 opacity-100 shadow-sm"
            : "border-white/20 bg-zinc-950/70 text-zinc-100 opacity-0 group-hover/card:opacity-100 max-sm:opacity-95 hover:scale-105 hover:text-rose-400",
        )}
      >
        <Heart
          className={cn("size-3.5", isFavorite && "fill-rose-500 text-rose-500")}
        />
      </button>
    </div>
  );
}
