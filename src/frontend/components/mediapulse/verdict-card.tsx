"use client";

import {
  AlertTriangle,
  CheckCircle2,
  MinusCircle,
  XCircle,
} from "lucide-react";

import { UI_TEXT } from "@/lib/i18n";
import type {
  AnalysisResponse,
  Category,
  SupportedLanguage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/** Executive Editorial Community Consensus & Verdict Card */
export function CommunityVerdictCard({
  analysis,
  category,
  language,
  overallScore,
  compact = false,
}: {
  analysis: AnalysisResponse;
  category: Category;
  language: SupportedLanguage;
  overallScore?: number | null;
  compact?: boolean;
}) {
  const t = UI_TEXT[language];
  const { result } = analysis;
  const breakdown = result.sentiment_breakdown;
  const labeled = breakdown.positive + breakdown.neutral + breakdown.negative;
  const pct = (v: number) => (labeled ? Math.round((v / labeled) * 100) : 0);

  const posPct = pct(breakdown.positive);
  const neuPct = pct(breakdown.neutral);
  const negPct = pct(breakdown.negative);

  const contentAccusative =
    category === "game"
      ? "oyunu"
      : category === "series"
        ? "diziyi"
        : "filmi";
  const personalActionDative = category === "game" ? "oynamaya" : "izlemeye";

  const headline =
    result.overall_sentiment === "insufficient"
      ? "Bu içerik için topluluk yorumu henüz yeterli değil."
      : result.verdict === "watch"
        ? `Topluluğun büyük kısmı bu ${contentAccusative} ${personalActionDative} değer buluyor.`
        : result.verdict === "skip"
          ? `Topluluğun büyük kısmı bu ${contentAccusative} ${personalActionDative} değer bulmuyor.`
          : `Topluluk bu ${contentAccusative} ${personalActionDative} değer bulmakta ikiye bölünmüş.`;

  const isPositive =
    result.verdict === "watch" && result.overall_sentiment !== "insufficient";
  const isNegative = result.verdict === "skip";

  const stampLabel =
    result.overall_sentiment === "insufficient"
      ? t.sentimentLabels.insufficient
      : isPositive
        ? category === "game"
          ? language === "tr"
            ? "ÖNERİLİR · OYNANIR"
            : "RECOMMENDED"
          : language === "tr"
            ? "ÖNERİLİR · İZLENİR"
            : "RECOMMENDED"
        : isNegative
          ? language === "tr"
            ? "MESAFELİ YAKLAŞILMALI"
            : "APPROACH WITH CAUTION"
          : language === "tr"
            ? "İKİYE BÖLÜNMÜŞ GÖRÜŞ"
            : "DIVIDED CONSENSUS";

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-background",
        compact ? "space-y-3.5 p-4" : "space-y-4 p-5 sm:p-6",
      )}
    >
      {/* Top Institutional Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t.communityVerdict}
          </span>
          {labeled > 0 && (
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
              {labeled} yorum
            </span>
          )}
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-bold tracking-wide",
            isPositive
              ? "border-positive/40 bg-positive/12 text-positive"
              : isNegative
                ? "border-negative/40 bg-negative/12 text-negative"
                : "border-mixed/40 bg-mixed/12 text-mixed",
          )}
        >
          {isPositive ? (
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
          ) : isNegative ? (
            <XCircle className="size-3.5" aria-hidden="true" />
          ) : (
            <MinusCircle className="size-3.5" aria-hidden="true" />
          )}
          <span>{stampLabel}</span>
        </span>
      </div>

      {/* Main Executive Verdict Statement */}
      <div className="verdict-card grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="space-y-1.5">
          <h3
            className={cn(
              "font-display font-bold leading-snug text-foreground",
              compact ? "text-sm" : "text-base sm:text-lg",
            )}
          >
            {headline}
          </h3>
          <p
            className={cn(
              "leading-relaxed text-muted-foreground",
              compact ? "text-xs" : "text-xs sm:text-sm",
            )}
          >
            {result.verdict_reason}
          </p>
        </div>

        {labeled > 0 && (
          <div
            className={cn(
              "flex shrink-0 flex-col items-start justify-center rounded-xl border border-border bg-card/75 px-4 py-2.5 sm:items-end",
              compact && "sm:hidden",
            )}
          >
            <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
              {t.sentimentLabels.positive}
            </span>
            <strong
              className={cn(
                "font-display text-2xl font-extrabold tabular-nums",
                posPct >= 65
                  ? "text-positive"
                  : posPct <= 40
                    ? "text-negative"
                    : "text-mixed",
              )}
            >
              %{posPct}
            </strong>
            {overallScore ? (
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                ★ {overallScore}/10 ({category === "game" ? "Steam" : "TMDB"})
              </span>
            ) : null}
          </div>
        )}
      </div>

      {!compact && result.audience_consensus && (
        <p className="consensus border-t border-border/70 pt-3.5 text-sm leading-relaxed text-foreground/90">
          {result.audience_consensus}
        </p>
      )}

      {/* Integrated Precision 3-Segment Distribution Bar */}
      {labeled > 0 && (
        <div className="space-y-2 pt-0.5">
          <div
            className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-secondary"
            aria-hidden="true"
          >
            {posPct > 0 && (
              <span
                className="h-full rounded-l-full bg-positive transition-all duration-500"
                style={{ width: `${posPct}%` }}
              />
            )}
            {neuPct > 0 && (
              <span
                className="h-full bg-mixed transition-all duration-500"
                style={{ width: `${neuPct}%` }}
              />
            )}
            {negPct > 0 && (
              <span
                className="h-full rounded-r-full bg-negative transition-all duration-500"
                style={{ width: `${negPct}%` }}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-positive">
              <span className="size-2 rounded-full bg-positive" />
              <span>
                {t.sentimentLabels.positive} %{posPct}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full bg-mixed" />
              <span>
                {t.sentimentLabels.mixed} %{neuPct}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-negative">
              <span className="size-2 rounded-full bg-negative" />
              <span>
                {t.sentimentLabels.negative} %{negPct}
              </span>
            </span>
          </div>
        </div>
      )}

      {!result.data_quality.sufficient && (
        <div className="flex items-start gap-2 rounded-lg border border-mixed/35 bg-mixed/10 p-3 text-xs text-mixed">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <span>
            Bu içerik için yeterli yorum bulunamadı; özet sınırlı veriye
            dayanıyor.
          </span>
        </div>
      )}
    </div>
  );
}
