"use client";

import { cn } from "@/lib/utils";

export function MediaPulseLogo({
  onClick,
  className,
}: {
  onClick?: () => void;
  className?: string;
}) {
  const content = (
    <>
      <span
        className="relative grid size-8 shrink-0 place-items-center rounded-[7px] border border-border bg-secondary/90"
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 28" className="size-5 fill-none">
          {/* Architectural cinema frame */}
          <path
            d="M4.5 8.5A2.5 2.5 0 0 1 7 6h3.2v16H7a2.5 2.5 0 0 1-2.5-2.5v-11Z"
            className="fill-foreground"
          />
          {/* Central high-amplitude pulse bar */}
          <rect
            x="12.6"
            y="3.5"
            width="2.8"
            height="21"
            rx="1.4"
            className="fill-foreground"
          />
          {/* Right acoustic gate */}
          <path
            d="M17.8 9.5H21a2.5 2.5 0 0 1 2.5 2.5v4A2.5 2.5 0 0 1 21 18.5h-3.2v-9Z"
            className="fill-muted-foreground"
          />
        </svg>
      </span>
      <span className="flex items-baseline gap-0.5 font-display text-[17px] tracking-tight text-foreground">
        <span className="font-semibold">Media</span>
        <span className="font-normal text-muted-foreground">Pulse</span>
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex items-center gap-2.5 rounded-md py-1 pr-2 text-left transition-opacity cursor-pointer hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        aria-label="MediaPulse ana görünümüne dön"
      >
        {content}
      </button>
    );
  }

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      {content}
    </div>
  );
}
