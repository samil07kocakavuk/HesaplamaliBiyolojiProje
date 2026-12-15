export type Category = "movie" | "series" | "game";
export type SortKey = "popularity" | "rating" | "newest" | "votes";
export type SortBy = "" | SortKey;
export type SupportedLanguage = "tr" | "en" | "zh" | "hi" | "es" | "ar";
export type RegionCode =
  | "TR"
  | "US"
  | "GB"
  | "DE"
  | "FR"
  | "ES"
  | "IT"
  | "NL"
  | "BE"
  | "CH"
  | "AT"
  | "SE"
  | "NO"
  | "DK"
  | "FI"
  | "PL"
  | "PT"
  | "GR"
  | "CZ"
  | "RO"
  | "HU"
  | "AZ"
  | "UA"
  | "CA"
  | "MX"
  | "BR"
  | "AR"
  | "CL"
  | "JP"
  | "KR"
  | "CN"
  | "IN"
  | "TW"
  | "SG"
  | "ID"
  | "SA"
  | "AE"
  | "EG"
  | "ZA"
  | "AU"
  | "NZ";

export type Media = {
  category: Category;
  source: "tmdb" | "steam";
  external_id: string;
  title: string;
  release_date: string;
  image_url: string;
};

export type CatalogPage = {
  category: Category;
  items: Media[];
  next_offset: number;
  has_more: boolean;
};

export type Shelf = {
  id: string;
  title: string;
  subtitle: string;
  items: Media[];
};

export type ShelvesResponse = {
  category: Category;
  region: string;
  shelves: Shelf[];
};

export type SuggestPerson = {
  id: string;
  name: string;
  department: string;
  profile_url: string;
  known_for: string;
};

export type SuggestResponse = {
  media: Media[];
  people: SuggestPerson[];
  studios: string[];
};

export type PersonCredit = {
  id: string;
  name: string;
  role: string;
  profile_url: string;
};

export type WatchProviderLink = {
  slug: string;
  name: string;
  url: string;
  logo_url?: string;
};

export type Aspect = {
  topic: string;
  summary: string;
  source_urls: string[];
};

export type SentimentBreakdown = {
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  coverage: number;
};

export type SpoilerSection = {
  summary: string;
  details: string[];
};

export type SimilarTitle = {
  title: string;
  reason: string;
};

export type TasteGuidance = {
  if_you_liked: SimilarTitle[];
  if_you_disliked: SimilarTitle[];
};

export type RewatchDetail = {
  title: string;
  detail: string;
  source_urls: string[];
  basis: "comments" | "general";
};

export type SimilarMedia = Media & {
  reason: string;
};

export type MediaFacts = {
  genres: string[];
  age_rating: string;
  age_reasons: string[];
  runtime_minutes?: number | null;
  seasons?: number | null;
  episodes?: number | null;
  streaming_services: string[];
  hltb_main_hours?: number | null;
  hltb_extra_hours?: number | null;
  hltb_completionist_hours?: number | null;
};

export type AnalysisResult = {
  overall_sentiment: "positive" | "mixed" | "negative" | "insufficient";
  verdict: "watch" | "maybe" | "skip";
  verdict_reason: string;
  audience_consensus: string;
  spoiler_free_summary: string;
  spoiler_section: SpoilerSection;
  sentiment_breakdown: SentimentBreakdown;
  who_should_watch: string[];
  who_should_skip: string[];
  taste_guidance?: TasteGuidance;
  facts?: MediaFacts;
  similar_media?: SimilarMedia[];
  rewatch_details?: RewatchDetail[];
  praised_aspects: Aspect[];
  criticized_aspects: Aspect[];
  data_quality: { sufficient: boolean; limitations: string[] };
};

export type AnalysisResponse = {
  analysis_id: string;
  cached: boolean;
  latency_ms: number;
  result: AnalysisResult;
};

export type PreviewResponse = {
  media: Media;
  original_title: string;
  tagline?: string;
  original_language?: string;
  origin_countries?: string[];
  spoken_languages?: string[];
  production_companies?: string[];
  collection_name?: string;
  imdb_id?: string;
  last_air_date?: string;
  next_episode_air_date?: string;
  price_formatted?: string;
  discount_percent?: number | null;
  achievements_count?: number | null;
  game_engine?: string;
  pc_minimum?: string;
  screenshots?: string[];
  keywords?: string[];
  backdrop_url: string;
  logo_url: string;
  trailer_youtube_key: string;
  trailer_mp4_url: string;
  overview: string;
  score: number | null;
  vote_count: number | null;
  metacritic_score: number | null;
  budget: number | null;
  revenue: number | null;
  status: string;
  networks: string[];
  developers: string[];
  publishers: string[];
  platforms: string[];
  directors: PersonCredit[];
  crew_highlights?: PersonCredit[];
  cast: PersonCredit[];
  recommendations?: Media[];
  watch_providers: WatchProviderLink[];
  facts: MediaFacts;
  cached_analysis: AnalysisResponse | null;
};

export type FilterState = {
  genre: string;
  award: string;
  personId: string;
  personName: string;
  studio: string;
  yearFrom: string;
  yearTo: string;
  sortBy: SortBy;
  provider: string;
  minRating: string;
};

export const DEFAULT_FILTERS: FilterState = {
  genre: "",
  award: "",
  personId: "",
  personName: "",
  studio: "",
  yearFrom: "",
  yearTo: "",
  sortBy: "",
  provider: "",
  minRating: "",
};

export const PAGE_SIZE_OPTIONS = [12, 24, 36, 48] as const;

export type ProviderFilterItem = {
  id: string;
  slug: string;
  name: string;
};

export const ALL_PROVIDER_FILTER_ITEMS: Record<string, ProviderFilterItem> = {
  netflix: { id: "8", slug: "netflix", name: "Netflix" },
  prime: { id: "119|9|10", slug: "prime", name: "Prime Video" },
  disney: { id: "337", slug: "disney", name: "Disney+" },
  max: { id: "1899|341", slug: "max", name: "Max" },
  mubi: { id: "11", slug: "mubi", name: "MUBI" },
  apple: { id: "350", slug: "apple", name: "Apple TV+" },
  exxen: { id: "1791", slug: "exxen", name: "Exxen" },
  tabii: { id: "2235", slug: "tabii", name: "tabii" },
  tod: { id: "1826", slug: "tod", name: "TOD" },
  tvplus: { id: "1904", slug: "tvplus", name: "TV+" },
  hulu: { id: "15", slug: "hulu", name: "Hulu" },
  peacock: { id: "386", slug: "peacock", name: "Peacock" },
  paramount: { id: "531", slug: "paramount", name: "Paramount+" },
  crunchyroll: { id: "283", slug: "crunchyroll", name: "Crunchyroll" },
  canalplus: { id: "381", slug: "canalplus", name: "Canal+" },
};

export const PROVIDER_FILTER_ITEMS: ProviderFilterItem[] = Object.values(
  ALL_PROVIDER_FILTER_ITEMS,
);

const REGION_PROVIDER_SLUGS: Partial<Record<RegionCode, string[]>> = {
  TR: [
    "netflix",
    "prime",
    "disney",
    "max",
    "exxen",
    "tabii",
    "tod",
    "tvplus",
    "mubi",
    "crunchyroll",
  ],
  US: [
    "netflix",
    "prime",
    "disney",
    "max",
    "apple",
    "hulu",
    "peacock",
    "paramount",
    "mubi",
    "crunchyroll",
  ],
  GB: [
    "netflix",
    "prime",
    "disney",
    "apple",
    "paramount",
    "mubi",
    "crunchyroll",
  ],
  DE: [
    "netflix",
    "prime",
    "disney",
    "apple",
    "paramount",
    "mubi",
    "crunchyroll",
  ],
  FR: [
    "netflix",
    "prime",
    "disney",
    "canalplus",
    "max",
    "apple",
    "paramount",
    "mubi",
  ],
  ES: ["netflix", "prime", "disney", "max", "apple", "mubi", "crunchyroll"],
  IT: ["netflix", "prime", "disney", "apple", "paramount", "mubi"],
  JP: ["netflix", "prime", "disney", "hulu", "apple", "mubi"],
  KR: ["netflix", "disney", "apple", "mubi"],
  IN: ["netflix", "prime", "disney", "apple", "mubi", "crunchyroll"],
  CA: ["netflix", "prime", "disney", "apple", "paramount", "mubi", "crunchyroll"],
  AU: ["netflix", "prime", "disney", "max", "apple", "paramount", "mubi"],
  BR: ["netflix", "prime", "disney", "max", "apple", "paramount", "mubi"],
  MX: ["netflix", "prime", "disney", "max", "apple", "paramount", "mubi"],
};

export function getProvidersForRegion(region: RegionCode): ProviderFilterItem[] {
  const slugs = REGION_PROVIDER_SLUGS[region] ?? [
    "netflix",
    "prime",
    "disney",
    "max",
    "apple",
    "mubi",
  ];
  return slugs
    .map((s) => ALL_PROVIDER_FILTER_ITEMS[s])
    .filter((item): item is ProviderFilterItem => Boolean(item));
}

export const AWARD_FILTER_ITEMS: Record<
  Category,
  { id: string; slug: string; label: string }[]
> = {
  movie: [
    { id: "oscar", slug: "oscar", label: "Akademi Ödülleri" },
    { id: "cannes", slug: "cannes", label: "Cannes Film Festivali" },
    { id: "bafta", slug: "bafta", label: "BAFTA Film Ödülleri" },
    { id: "golden_globe", slug: "golden_globe", label: "Altın Küre Ödülleri" },
    { id: "venice", slug: "venice", label: "Venedik Film Festivali" },
    { id: "altin_portakal", slug: "altin_portakal", label: "Antalya Altın Portakal" },
    { id: "berlin", slug: "berlin", label: "Berlin Film Festivali" },
    { id: "cesar", slug: "cesar", label: "César Ödülleri" },
    { id: "goya", slug: "goya", label: "Goya Ödülleri" },
    { id: "japan_academy", slug: "japan_academy", label: "Japonya Akademi Ödülleri" },
    { id: "blue_dragon", slug: "blue_dragon", label: "Blue Dragon Film Ödülleri" },
    { id: "filmfare", slug: "filmfare", label: "Filmfare Ödülleri" },
  ],
  series: [
    { id: "emmy", slug: "emmy", label: "Primetime Emmy Ödülleri" },
    { id: "golden_globe", slug: "golden_globe", label: "Altın Küre Ödülleri" },
    { id: "bafta", slug: "bafta", label: "BAFTA Televizyon Ödülleri" },
    { id: "altin_kelebek", slug: "altin_kelebek", label: "Altın Kelebek Ödülleri" },
    { id: "berlin", slug: "berlin", label: "Berlinale Dizi Seçkisi" },
    { id: "cesar", slug: "cesar", label: "Fransa TV Ödülleri" },
    { id: "goya", slug: "goya", label: "İspanya TV Seçkisi" },
    { id: "japan_academy", slug: "japan_academy", label: "Japonya Dizi Ödülleri" },
    { id: "blue_dragon", slug: "blue_dragon", label: "Blue Dragon Dizi Ödülleri" },
    { id: "filmfare", slug: "filmfare", label: "Filmfare OTT Ödülleri" },
  ],
  game: [
    { id: "goty", slug: "goty", label: "The Game Awards (Yılın Oyunu)" },
    { id: "bafta", slug: "bafta", label: "BAFTA Oyun Ödülleri" },
    { id: "kristal_piksel", slug: "kristal_piksel", label: "Kristal Piksel Ödülleri" },
    { id: "golden_joystick", slug: "golden_joystick", label: "Golden Joystick Ödülleri" },
    { id: "japan_academy", slug: "japan_academy", label: "Japan Game Awards" },
  ],
};

const REGION_AWARD_IDS: Record<
  Category,
  Partial<Record<RegionCode, string[]>>
> = {
  movie: {
    TR: ["altin_portakal", "oscar", "cannes", "venice", "bafta"],
    AZ: ["altin_portakal", "oscar", "cannes", "berlin", "venice"],
    FR: ["cannes", "cesar", "oscar", "venice", "bafta"],
    BE: ["cannes", "cesar", "berlin", "oscar", "bafta"],
    DE: ["berlin", "oscar", "cannes", "venice", "bafta"],
    AT: ["berlin", "oscar", "cannes", "venice", "bafta"],
    CH: ["berlin", "cannes", "cesar", "venice", "oscar"],
    IT: ["venice", "oscar", "cannes", "berlin", "bafta"],
    ES: ["goya", "oscar", "cannes", "venice", "golden_globe"],
    MX: ["goya", "oscar", "cannes", "golden_globe", "venice"],
    AR: ["goya", "oscar", "cannes", "venice", "golden_globe"],
    CL: ["goya", "oscar", "cannes", "venice", "golden_globe"],
    PT: ["goya", "cannes", "berlin", "oscar", "venice"],
    GB: ["bafta", "oscar", "cannes", "golden_globe", "venice"],
    AU: ["bafta", "oscar", "golden_globe", "cannes", "venice"],
    NZ: ["bafta", "oscar", "golden_globe", "cannes", "venice"],
    JP: ["japan_academy", "oscar", "cannes", "venice", "berlin"],
    KR: ["blue_dragon", "oscar", "cannes", "venice", "golden_globe"],
    IN: ["filmfare", "oscar", "bafta", "cannes", "golden_globe"],
    US: ["oscar", "golden_globe", "bafta", "cannes", "venice"],
    CA: ["oscar", "golden_globe", "cannes", "bafta", "cesar"],
  },
  series: {
    TR: ["altin_kelebek", "emmy", "golden_globe", "bafta"],
    AZ: ["altin_kelebek", "emmy", "golden_globe", "bafta"],
    GB: ["bafta", "emmy", "golden_globe"],
    AU: ["bafta", "emmy", "golden_globe"],
    NZ: ["bafta", "emmy", "golden_globe"],
    FR: ["cesar", "emmy", "golden_globe", "bafta"],
    BE: ["cesar", "emmy", "golden_globe", "bafta"],
    DE: ["berlin", "emmy", "golden_globe", "bafta"],
    AT: ["berlin", "emmy", "golden_globe", "bafta"],
    CH: ["berlin", "cesar", "emmy", "golden_globe"],
    ES: ["goya", "emmy", "golden_globe"],
    MX: ["goya", "emmy", "golden_globe"],
    AR: ["goya", "emmy", "golden_globe"],
    CL: ["goya", "emmy", "golden_globe"],
    JP: ["japan_academy", "emmy", "golden_globe"],
    KR: ["blue_dragon", "emmy", "golden_globe"],
    IN: ["filmfare", "emmy", "golden_globe", "bafta"],
    US: ["emmy", "golden_globe", "bafta"],
  },
  game: {
    TR: ["kristal_piksel", "goty", "bafta"],
    AZ: ["kristal_piksel", "goty", "bafta"],
    GB: ["bafta", "golden_joystick", "goty"],
    AU: ["bafta", "golden_joystick", "goty"],
    NZ: ["bafta", "golden_joystick", "goty"],
    JP: ["japan_academy", "goty", "bafta"],
    US: ["goty", "golden_joystick", "bafta"],
    CA: ["goty", "golden_joystick", "bafta"],
  },
};

export function getAwardsForRegion(
  category: Category,
  region: RegionCode,
): { id: string; slug: string; label: string }[] {
  const byId = new Map(
    AWARD_FILTER_ITEMS[category].map((item) => [item.id, item]),
  );
  const defaultIds: Record<Category, string[]> = {
    movie: ["oscar", "cannes", "bafta", "golden_globe", "venice"],
    series: ["emmy", "golden_globe", "bafta"],
    game: ["goty", "bafta", "golden_joystick"],
  };
  const europeBerlin = new Set<RegionCode>([
    "NL",
    "PL",
    "CZ",
    "HU",
    "RO",
    "UA",
    "SE",
    "NO",
    "DK",
    "FI",
    "GR",
  ]);
  const ids =
    REGION_AWARD_IDS[category][region] ??
    (category !== "game" && europeBerlin.has(region)
      ? category === "movie"
        ? ["berlin", "cannes", "oscar", "venice", "bafta"]
        : ["berlin", "emmy", "golden_globe", "bafta"]
      : defaultIds[category]);

  return ids
    .map((id) => byId.get(id))
    .filter(
      (item): item is { id: string; slug: string; label: string } =>
        Boolean(item),
    );
}

export const GENRE_IDS_BY_CATEGORY: Record<Category, string[]> = {
  movie: [
    "28",
    "878",
    "18",
    "53",
    "80",
    "35",
    "27",
    "16",
    "9648",
    "12",
    "14",
    "99",
    "10749",
    "36",
    "10752",
    "10402",
    "10751",
    "37",
  ],
  series: [
    "18",
    "10765",
    "80",
    "9648",
    "10759",
    "35",
    "16",
    "99",
    "10768",
    "10751",
    "37",
    "10762",
  ],
  game: [
    "Action",
    "RPG",
    "Strategy",
    "Adventure",
    "Indie",
    "Simulation",
    "Shooter",
    "Horror",
    "Survival",
    "Puzzle",
    "Platformer",
    "Roguelike",
    "Open World",
    "Souls-like",
    "Fighting",
    "Sandbox",
    "Stealth",
    "Sports",
    "Racing",
    "Visual Novel",
    "Massively Multiplayer",
    "Casual",
  ],
};

export const YEAR_PRESETS: {
  key: string;
  from: string;
  to: string;
}[] = [
  { key: "2024+", from: "2024", to: "" },
  { key: "2020s", from: "2020", to: "2029" },
  { key: "2010s", from: "2010", to: "2019" },
  { key: "2000s", from: "2000", to: "2009" },
  { key: "classic", from: "", to: "1999" },
];

export const RATING_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "—" },
  { value: "7", label: "7.0+" },
  { value: "7.5", label: "7.5+" },
  { value: "8", label: "8.0+" },
  { value: "8.5", label: "8.5+" },
];

export type AvatarColor =
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan"
  | "violet";

export type ListStatus = "none" | "watchlist" | "completed";
export type HistoryEventType = "search" | "analyze";

export type UserProfile = {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string;
  avatar_color: AvatarColor;
  preferred_language: SupportedLanguage;
  history_enabled: boolean;
  has_password: boolean;
  has_google: boolean;
  created_at: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
};

export type AuthConfigResponse = {
  google_enabled: boolean;
  google_client_id: string;
};

export type LibraryEntry = {
  id: string;
  category: Category;
  source: "tmdb" | "steam";
  external_id: string;
  title: string;
  release_date: string;
  image_url: string;
  is_favorite: boolean;
  list_status: ListStatus;
  created_at: string;
  updated_at: string;
};

export type LibraryUpsertResponse = {
  removed: boolean;
  item: LibraryEntry | null;
};

export type HistoryEntry = {
  id: string;
  event_type: HistoryEventType;
  category: Category;
  query_text: string;
  source: string;
  external_id: string;
  title: string;
  release_date: string;
  image_url: string;
  created_at: string;
};

export type EpisodeInfo = {
  season_number: number;
  episode_number: number;
  name: string;
  air_date: string;
  overview: string;
  still_url: string;
};

export type SeriesEpisodeAlert = {
  external_id: string;
  series_title: string;
  poster_url: string;
  is_favorite: boolean;
  list_status: ListStatus;
  alert_kind: "recent" | "upcoming";
  days_delta: number;
  is_badge_worthy: boolean;
  episode: EpisodeInfo;
};

export type TrackedSeriesStatus = {
  external_id: string;
  series_title: string;
  poster_url: string;
  status: string;
  in_production: boolean;
  number_of_seasons: number | null;
  is_favorite: boolean;
  list_status: ListStatus;
  has_new_alert: boolean;
  last_episode: EpisodeInfo | null;
  next_episode: EpisodeInfo | null;
};

export type EpisodesTrackerResponse = {
  badge_count: number;
  recent_episodes: SeriesEpisodeAlert[];
  upcoming_episodes: SeriesEpisodeAlert[];
  tracked_series: TrackedSeriesStatus[];
};

export type ProfileRecommendationsResponse = {
  has_signals: boolean;
  seed_count: number;
  shelves: Shelf[];
};

export type PendingMediaAction = {
  media: Media;
  is_favorite?: boolean;
  list_status?: ListStatus;
  return_to?: string;
};

export const PROFILE_HANDOFF_KEY = "mediapulse_profile_handoff";

export type ProfileHandoffPayload =
  | { kind: "media"; media: Media }
  | { kind: "search"; category: Category; query: string };
