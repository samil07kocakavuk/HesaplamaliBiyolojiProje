"use client";

import { useState } from "react";
import { Check, Film, Gamepad2, Tv } from "lucide-react";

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
  className,
  onSelect,
  disabled,
}: {
  item: Media;
  note?: string;
  selected?: boolean;
  compact?: boolean;
  className?: string;
  onSelect: (item: Media) => void;
  disabled?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const year = item.release_date ? item.release_date.slice(0, 4) : "";
  const Icon = categoryIcons[item.category];
  const showImage = Boolean(item.image_url) && !imgFailed;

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
            "group flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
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
    <div role="listitem" className={className}>
      <button
        type="button"
        aria-pressed={selected}
        disabled={disabled}
        onClick={() => onSelect(item)}
        className={cn(
          `media-card ${item.category}`,
          "group flex w-full flex-col gap-2 text-left transition-transform duration-200 cursor-pointer hover:-translate-y-1 focus-visible:outline-none disabled:cursor-wait disabled:opacity-55 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "media-poster relative block w-full overflow-hidden rounded-lg border bg-card transition-colors duration-200",
            item.category === "game" ? "aspect-[460/215]" : "aspect-[2/3]",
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
              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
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
    </div>
  );
}
