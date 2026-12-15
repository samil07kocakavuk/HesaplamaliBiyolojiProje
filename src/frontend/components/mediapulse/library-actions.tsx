"use client";

import { useState } from "react";
import { Bookmark, CheckCircle2, Heart, Loader2 } from "lucide-react";

import {
  mediaLibraryKey,
  useAuth,
} from "@/components/mediapulse/auth-provider";
import { AUTH_I18N } from "@/lib/auth-i18n";
import type { ListStatus, Media, SupportedLanguage } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MediaLibraryActions({
  media,
  language,
  className,
}: {
  media: Media;
  language: SupportedLanguage;
  className?: string;
}) {
  const { libraryMap, toggleFavorite, updateListStatus } = useAuth();
  const [busyAction, setBusyAction] = useState<
    "favorite" | "watchlist" | "completed" | null
  >(null);

  const copy = AUTH_I18N[language];
  const entry = libraryMap[mediaLibraryKey(media.category, media.external_id)];
  const isFavorite = Boolean(entry?.is_favorite);
  const listStatus: ListStatus = entry?.list_status ?? "none";

  async function handleFavorite() {
    if (busyAction) return;
    setBusyAction("favorite");
    try {
      await toggleFavorite(media);
    } catch {
      // Handled gracefully
    } finally {
      setBusyAction(null);
    }
  }

  async function handleStatus(target: "watchlist" | "completed") {
    if (busyAction) return;
    setBusyAction(target);
    try {
      const next: ListStatus = listStatus === target ? "none" : target;
      await updateListStatus(media, next);
    } catch {
      // Handled gracefully
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      data-testid="media-library-actions"
    >
      <button
        type="button"
        data-testid="preview-favorite-button"
        aria-pressed={isFavorite}
        aria-label={isFavorite ? copy.favorited : copy.addToFavorites}
        disabled={busyAction !== null}
        onClick={handleFavorite}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          isFavorite
            ? "border-rose-500/45 bg-rose-500/12 text-rose-500"
            : "border-border bg-secondary/55 text-foreground hover:border-foreground/35 hover:bg-secondary",
        )}
      >
        {busyAction === "favorite" ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Heart
            className={cn("size-3.5", isFavorite && "fill-rose-500 text-rose-500")}
          />
        )}
      </button>

      <button
        type="button"
        data-testid="preview-watchlist-button"
        aria-pressed={listStatus === "watchlist"}
        aria-label={copy.watchlist}
        disabled={busyAction !== null}
        onClick={() => handleStatus("watchlist")}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          listStatus === "watchlist"
            ? "border-amber-500/45 bg-amber-500/12 text-amber-600 dark:text-amber-400"
            : "border-border bg-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground",
        )}
      >
        {busyAction === "watchlist" ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Bookmark
            className={cn(
              "size-3.5",
              listStatus === "watchlist" && "fill-current",
            )}
          />
        )}
      </button>

      <button
        type="button"
        data-testid="preview-completed-button"
        aria-pressed={listStatus === "completed"}
        aria-label={copy.completed}
        disabled={busyAction !== null}
        onClick={() => handleStatus("completed")}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          listStatus === "completed"
            ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
            : "border-border bg-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground",
        )}
      >
        {busyAction === "completed" ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <CheckCircle2 className="size-3.5" />
        )}
      </button>
    </div>
  );
}
