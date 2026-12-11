"use client";

import {
  Clock,
  MessageSquareDashed,
  RefreshCw,
  SearchX,
  WifiOff,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DETAIL_LABELS } from "@/lib/i18n";
import type { SupportedLanguage } from "@/lib/types";
import { cn } from "@/lib/utils";

type ErrorKind = "rate_limit" | "insufficient" | "not_found" | "network";

function classifyError(message: string): {
  kind: ErrorKind;
  titleTr: string;
  titleEn: string;
} {
  const low = message.toLowerCase();
  if (
    low.includes("429") ||
    low.includes("limit") ||
    low.includes("kota") ||
    low.includes("çok fazla")
  ) {
    return {
      kind: "rate_limit",
      titleTr: "İstek Yoğunluğu Sınırına Ulaşıldı",
      titleEn: "Request Limit Reached",
    };
  }
  if (
    low.includes("yeterli") ||
    low.includes("yorum bulundu") ||
    low.includes("insufficient")
  ) {
    return {
      kind: "insufficient",
      titleTr: "Henüz Yeterli Yorum Birikmemiş",
      titleEn: "Not Enough Public Reviews Yet",
    };
  }
  if (low.includes("bulunamadı") || low.includes("404")) {
    return {
      kind: "not_found",
      titleTr: "İçerik Kaydı Bulunamadı",
      titleEn: "Content Record Not Found",
    };
  }
  return {
    kind: "network",
    titleTr: "Bağlantı Kurulamadı",
    titleEn: "Connection Interrupted",
  };
}

export function ErrorStateCard({
  id,
  message,
  language = "tr",
  compact = false,
  onRetry,
  className,
}: {
  id?: string;
  message: string;
  language?: SupportedLanguage;
  compact?: boolean;
  onRetry?: () => void;
  className?: string;
}) {
  const dl = DETAIL_LABELS[language];
  const info = classifyError(message);
  const title = language === "tr" ? info.titleTr : info.titleEn;

  const Icon =
    info.kind === "rate_limit"
      ? Clock
      : info.kind === "insufficient"
        ? MessageSquareDashed
        : info.kind === "not_found"
          ? SearchX
          : WifiOff;

  return (
    <div
      id={id}
      role="alert"
      className={cn(
        "rounded-xl border border-border bg-card text-foreground",
        compact ? "p-3.5" : "p-5",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-lg border",
            info.kind === "insufficient" || info.kind === "rate_limit"
              ? "border-mixed/40 bg-mixed/12 text-mixed"
              : "border-negative/40 bg-negative/12 text-negative",
            compact ? "size-8" : "size-10",
          )}
        >
          <Icon className={compact ? "size-4" : "size-5"} aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <h3
            className={cn(
              "font-display font-semibold text-foreground",
              compact ? "text-xs" : "text-sm",
            )}
          >
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {message}
          </p>

          {onRetry && (
            <div className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="h-8 text-xs"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>{dl.retry}</span>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
