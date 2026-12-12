"use client";

import { ExternalLink, Trophy } from "lucide-react";

import { cn } from "@/lib/utils";

/** Official ISO country flags loaded from FlagCDN with local downloaded mirror fallback */
export function CountryFlag({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const lower = code.toLowerCase();
  return (
    <img
      src={`https://flagcdn.com/${lower}.svg`}
      alt=""
      aria-hidden="true"
      loading="lazy"
      onError={(e) => {
        const fallback = `/assets/flags/${lower}.svg`;
        if (!e.currentTarget.src.endsWith(fallback)) {
          e.currentTarget.src = fallback;
        }
      }}
      className={cn(
        "inline-block h-3.5 w-5 shrink-0 rounded-[2px] border border-border/60 object-cover",
        className,
      )}
    />
  );
}

type BrandAssetSpec = {
  src: string;
  imgClass: string;
  pillClass: string;
  /** True when the official asset is a square app badge that pairs with its short brand label */
  badgeWithLabel?: boolean;
};

const BRAND_LOGO_ASSETS: Record<string, BrandAssetSpec> = {
  netflix: {
    src: "/assets/brands/netflix.svg",
    imgClass: "h-3.5 max-w-[74px]",
    pillClass:
      "border-[#E50914]/40 bg-[#E50914]/10 hover:bg-[#E50914]/18 hover:border-[#E50914]/70",
  },
  prime: {
    src: "/assets/brands/prime.svg",
    imgClass: "h-4 max-w-[76px] dark:brightness-125",
    pillClass:
      "border-[#00A8E1]/45 bg-[#00A8E1]/12 hover:bg-[#00A8E1]/22 hover:border-[#00A8E1]/75",
  },
  disney: {
    src: "/assets/brands/disney.svg",
    imgClass: "h-4 max-w-[72px] dark:brightness-0 dark:invert",
    pillClass:
      "border-[#1D4ED8]/40 bg-[#1D4ED8]/12 hover:bg-[#1D4ED8]/22 hover:border-[#3B82F6]/70",
  },
  mubi: {
    src: "/assets/brands/mubi.svg",
    imgClass: "h-3 max-w-[68px] dark:invert",
    pillClass:
      "border-[#3B5BDB]/45 bg-[#3B5BDB]/12 hover:bg-[#3B5BDB]/22 hover:border-[#3B5BDB]/75",
  },
  max: {
    src: "/assets/brands/max.svg",
    imgClass: "h-3.5 max-w-[64px] dark:brightness-0 dark:invert",
    pillClass:
      "border-[#2563EB]/45 bg-[#2563EB]/14 hover:bg-[#2563EB]/24 hover:border-[#3B82F6]/75",
  },
  apple: {
    src: "/assets/brands/apple.svg",
    imgClass: "h-3.5 max-w-[68px] dark:invert",
    pillClass:
      "border-foreground/30 bg-foreground/8 hover:bg-foreground/15 hover:border-foreground/55",
  },
  exxen: {
    src: "/assets/brands/exxen.png",
    imgClass: "h-4 max-w-[72px] dark:brightness-110",
    pillClass:
      "border-[#FACC15]/50 bg-[#FACC15]/14 hover:bg-[#FACC15]/24 hover:border-[#FACC15]/80",
  },
  tabii: {
    src: "/assets/brands/tabii.svg",
    imgClass: "h-3.5 max-w-[64px] dark:invert dark:hue-rotate-180",
    pillClass:
      "border-[#00FF99]/45 bg-[#00FF99]/12 hover:bg-[#00FF99]/22 hover:border-[#00FF99]/75",
  },
  tod: {
    src: "/assets/brands/tod.png",
    imgClass: "size-4 rounded-[4px]",
    badgeWithLabel: true,
    pillClass:
      "border-[#8B5CF6]/45 bg-[#8B5CF6]/12 hover:bg-[#8B5CF6]/22 hover:border-[#8B5CF6]/75",
  },
  tvplus: {
    src: "/assets/brands/tvplus.png",
    imgClass: "size-4 rounded-[4px]",
    badgeWithLabel: true,
    pillClass:
      "border-[#F59E0B]/45 bg-[#F59E0B]/12 hover:bg-[#F59E0B]/22 hover:border-[#F59E0B]/75",
  },
  gain: {
    src: "/assets/brands/gain.png",
    imgClass: "h-4 max-w-[64px]",
    pillClass:
      "border-[#EF4444]/45 bg-[#EF4444]/12 hover:bg-[#EF4444]/22 hover:border-[#EF4444]/75",
  },
  hulu: {
    src: "/assets/brands/hulu.svg",
    imgClass: "h-3.5 max-w-[64px]",
    pillClass:
      "border-[#1CE783]/45 bg-[#1CE783]/12 hover:bg-[#1CE783]/22 hover:border-[#1CE783]/75",
  },
  paramount: {
    src: "/assets/brands/paramount.svg",
    imgClass: "h-4 max-w-[78px] dark:brightness-125",
    pillClass:
      "border-[#0064FF]/45 bg-[#0064FF]/12 hover:bg-[#0064FF]/22 hover:border-[#0064FF]/75",
  },
  peacock: {
    src: "/assets/brands/peacock.svg",
    imgClass: "h-3.5 max-w-[74px] dark:invert dark:hue-rotate-180",
    pillClass:
      "border-foreground/30 bg-foreground/8 hover:bg-foreground/15 hover:border-foreground/55",
  },
  crunchyroll: {
    src: "/assets/brands/crunchyroll.svg",
    imgClass: "h-3.5 max-w-[82px]",
    pillClass:
      "border-[#FF5E00]/45 bg-[#FF5E00]/12 hover:bg-[#FF5E00]/22 hover:border-[#FF5E00]/75",
  },
  canalplus: {
    src: "/assets/brands/canalplus.svg",
    imgClass: "h-4 max-w-[70px] rounded-[2px]",
    pillClass:
      "border-foreground/35 bg-foreground/8 hover:bg-foreground/15 hover:border-foreground/60",
  },
  youtube: {
    src: "/assets/brands/youtube.svg",
    imgClass: "h-3.5 max-w-[74px] dark:brightness-125",
    pillClass:
      "border-[#FF0033]/40 bg-[#FF0033]/10 hover:bg-[#FF0033]/18 hover:border-[#FF0033]/70",
  },
  steam: {
    src: "/assets/brands/steam.svg",
    imgClass: "h-4 max-w-[74px] dark:invert",
    pillClass:
      "border-[#66C0F4]/40 bg-[#1B2838]/20 dark:bg-[#1B2838]/70 hover:border-[#66C0F4]/75",
  },
};

/** Official streaming/store brand pill — direct title link in Preview/Detail, filter toggle in Sidebar */
export function ProviderLogoPill({
  slug,
  name,
  logoUrl,
  href,
  active,
  onClick,
}: {
  slug: string;
  name: string;
  logoUrl?: string;
  href?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const asset = BRAND_LOGO_ASSETS[slug];

  const inner = asset ? (
    asset.badgeWithLabel ? (
      <span className="inline-flex items-center justify-center gap-1.5 leading-none">
        <img
          src={asset.src}
          alt=""
          loading="lazy"
          className={cn("shrink-0 object-cover", asset.imgClass)}
        />
        <span className="text-xs font-bold tracking-tight text-foreground">
          {name}
        </span>
      </span>
    ) : (
      <span className="inline-flex h-4 items-center justify-center">
        <img
          src={asset.src}
          alt={name}
          loading="lazy"
          className={cn("w-auto shrink-0 object-contain", asset.imgClass)}
        />
      </span>
    )
  ) : logoUrl ? (
    <span className="inline-flex items-center justify-center gap-1.5 leading-none">
      <img
        src={logoUrl}
        alt=""
        loading="lazy"
        className="size-4 shrink-0 rounded-[4px] object-cover"
      />
      <span className="truncate text-xs font-semibold text-foreground">
        {name}
      </span>
    </span>
  ) : (
    <span className="truncate text-xs font-semibold text-foreground">{name}</span>
  );

  const tone =
    asset?.pillClass ??
    "border-border bg-secondary text-foreground hover:border-foreground/45";

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={name}
        aria-label={name}
        className={cn(
          "inline-flex h-9 items-center justify-center gap-2 rounded-full border px-3.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          tone,
        )}
      >
        {inner}
        <ExternalLink
          className="size-3 shrink-0 text-foreground/65"
          aria-hidden="true"
        />
      </a>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={name}
      title={name}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 w-full items-center justify-center rounded-full border px-3 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? cn(tone, "ring-1 ring-foreground/65 shadow-xs")
          : "border-border bg-background opacity-85 hover:border-foreground/35 hover:opacity-100",
      )}
    >
      {inner}
    </button>
  );
}

const AWARD_LOGO_ASSETS: Record<string, { src: string; imgClass?: string }> = {
  oscar: { src: "/assets/awards/oscar.svg", imgClass: "h-4 w-3.5" },
  cannes: { src: "/assets/awards/cannes.svg", imgClass: "h-3.5 w-5" },
  bafta: { src: "/assets/awards/bafta.svg", imgClass: "h-4 w-4" },
  golden_globe: { src: "/assets/awards/golden_globe.svg", imgClass: "h-4 w-3.5" },
  venice: { src: "/assets/awards/venice.svg", imgClass: "h-3.5 w-5" },
  emmy: { src: "/assets/awards/emmy.svg", imgClass: "h-4 w-3.5" },
  goty: { src: "/assets/awards/goty.svg", imgClass: "h-4 w-4" },
};

/** Optically Centered Textless Award Ceremony Emblem inside Pill */
export function AwardIcon({
  slug,
  className,
}: {
  slug: string;
  className?: string;
}) {
  const award = AWARD_LOGO_ASSETS[slug];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-5 w-5 shrink-0 items-center justify-center",
        className,
      )}
    >
      {award ? (
        <img
          src={award.src}
          alt=""
          loading="lazy"
          className={cn("object-contain", award.imgClass ?? "h-4 w-4")}
        />
      ) : (
        <Trophy className="h-3.5 w-3.5 text-mixed" />
      )}
    </span>
  );
}
