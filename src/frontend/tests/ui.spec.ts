import { expect, test, type Page } from "@playwright/test";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
  "content-type": "application/json",
};

function media(category: "movie" | "series" | "game", index: number) {
  return {
    category,
    source: category === "game" ? "steam" : "tmdb",
    external_id: String(index + 1),
    title: `${category} title ${index + 1}`,
    release_date: "2024-02-28",
    image_url: "",
  };
}

function shelvesPayload(category: "movie" | "series" | "game") {
  return {
    category,
    region: "TR",
    shelves: [
      {
        id: "popular",
        title: category === "game" ? "Anlık En Çok Oynananlar" : "Haftanın Gündemi",
        subtitle: "Popüler seçki",
        items: Array.from({ length: 14 }, (_, idx) => media(category, idx)),
      },
      {
        id: "top_rated",
        title: "Tüm Zamanların En İyileri",
        subtitle: "Yüksek puanlılar",
        items: Array.from({ length: 12 }, (_, idx) => media(category, idx + 20)),
      },
    ],
  };
}

function discoverPage(
  category: "movie" | "series" | "game",
  offset: number,
  limit: number,
) {
  const items = Array.from({ length: limit }, (_, idx) =>
    media(category, offset + idx),
  );
  return {
    category,
    items,
    next_offset: offset + items.length,
    has_more: offset === 0,
  };
}

const PREVIEW = {
  media: media("movie", 0),
  original_title: "Dune: Part Two",
  backdrop_url: "",
  logo_url: "",
  trailer_youtube_key: "Way9Dexny3w",
  trailer_mp4_url: "",
  overview: "Kısa film özeti.",
  score: 8.4,
  vote_count: 1500,
  metacritic_score: null,
  budget: 190000000,
  revenue: 714400000,
  status: "Released",
  networks: [],
  developers: [],
  publishers: [],
  platforms: [],
  directors: [{ id: "10", name: "Denis Villeneuve", role: "Director", profile_url: "" }],
  cast: [
    { id: "11", name: "Timothée Chalamet", role: "Paul Atreides", profile_url: "" },
    { id: "12", name: "Zendaya", role: "Chani", profile_url: "" },
    { id: "13", name: "Rebecca Ferguson", role: "Lady Jessica", profile_url: "" },
    { id: "14", name: "Javier Bardem", role: "Stilgar", profile_url: "" },
    { id: "15", name: "Austin Butler", role: "Feyd-Rautha", profile_url: "" },
  ],
  watch_providers: [
    { slug: "netflix", name: "Netflix", url: "https://www.netflix.com/title/81602830" },
    { slug: "prime", name: "Prime Video", url: "https://app.primevideo.com/detail?gti=test" },
  ],
  facts: {
    genres: ["Bilim Kurgu", "Gerilim"],
    age_rating: "13+",
    age_reasons: [],
    runtime_minutes: 166,
    streaming_services: ["Netflix", "Prime Video"],
  },
  cached_analysis: null,
};

const ANALYSIS = {
  analysis_id: "11111111-1111-1111-1111-111111111111",
  cached: false,
  latency_ms: 980,
  result: {
    overall_sentiment: "positive",
    verdict: "watch",
    verdict_reason: "Sınıflandırılan yorumların çoğu olumlu.",
    audience_consensus: "Topluluk içeriği olumlu buluyor.",
    spoiler_free_summary: "Spoiler içermeyen kısa özet.",
    spoiler_section: { summary: "Spoiler özeti.", details: ["Küçük detay"] },
    sentiment_breakdown: {
      positive: 10,
      neutral: 0,
      negative: 0,
      total: 10,
      coverage: 1,
    },
    who_should_watch: ["Tür hayranları"],
    who_should_skip: ["Türü sevmeyenler"],
    taste_guidance: {
      if_you_liked: [{ title: "Benzer yapım", reason: "Benzer ton" }],
      if_you_disliked: [],
    },
    similar_media: [],
    rewatch_details: [],
    praised_aspects: [],
    criticized_aspects: [],
    data_quality: { sufficient: true, limitations: [] },
  },
};

async function mockApi(page: Page) {
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const url = new URL(request.url());
    if (url.pathname === "/api/shelves") {
      const category = (url.searchParams.get("category") ?? "movie") as
        | "movie"
        | "series"
        | "game";
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(shelvesPayload(category)),
      });
      return;
    }

    if (url.pathname === "/api/discover" || url.pathname === "/api/catalog") {
      const category = (url.searchParams.get("category") ?? "movie") as
        | "movie"
        | "series"
        | "game";
      const offset = Number(url.searchParams.get("offset") ?? "0");
      const limit = Number(url.searchParams.get("limit") ?? "24");
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(discoverPage(category, offset, limit)),
      });
      return;
    }

    if (url.pathname === "/api/suggest") {
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ media: [], people: [], studios: [] }),
      });
      return;
    }

    if (url.pathname.startsWith("/api/preview/")) {
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(PREVIEW),
      });
      return;
    }

    if (url.pathname === "/api/analyses") {
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(ANALYSIS),
      });
      return;
    }

    if (url.pathname.startsWith("/api/analysis-feedback")) {
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(
          request.method() === "POST" ? { up: 1, down: 0 } : { up: 0, down: 0 },
        ),
      });
      return;
    }

    await route.fulfill({
      status: 404,
      headers: CORS_HEADERS,
      body: JSON.stringify({ detail: "mock route not found" }),
    });
  });
}

test("shelf morphs arrow, loads more, opens Option-A preview with full date & box office, and auto-analyzes on expand with zero source leak", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");

  // Sort is unselected initially; TR regional platforms (Exxen, tabii) are visible
  await expect(page.getByRole("button", { name: "Popülerlik" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.getByRole("button", { name: "Exxen" })).toBeVisible();
  await expect(page.getByRole("button", { name: "tabii" })).toBeVisible();
  await expect(page.locator("#min-rating-slider")).toBeVisible();
  await expect(page.locator("#page-size-slider")).toBeVisible();
  await expect(page.getByText("Koyu Mod")).toBeVisible();

  const firstShelf = page.locator('section[aria-label="Haftanın Gündemi"]');
  await expect(firstShelf).toBeVisible();

  await firstShelf.locator('[role="list"]').evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  const showAllBtn = page.getByRole("button", {
    name: "Haftanın Gündemi rafının tümünü göster",
  });
  await expect(showAllBtn).toBeVisible();
  await showAllBtn.click();

  await expect(page.locator(".catalog-grid .media-card")).toHaveCount(24);
  await page.locator(".load-more-button").click();
  await expect(page.locator(".catalog-grid .media-card")).toHaveCount(48);

  // Click card -> Floating Option-A preview opens with full written-month date & box office
  const firstCard = page.locator(".catalog-grid .media-card").first();
  await firstCard.click();
  await expect(page.getByText("28 Şubat 2024")).toBeVisible();
  await expect(page.getByText("$714.4M")).toBeVisible();

  // Re-clicking the exact same card while preview is open must NOT break or clear preview!
  await firstCard.click();
  await expect(page.getByText("28 Şubat 2024")).toBeVisible();
  await expect(page.getByText("$714.4M")).toBeVisible();
  await expect(page.getByText("Denis Villeneuve")).toBeVisible();

  // Clicking expand (|<-) automatically runs analysis, opens full Bento report, AND autoplays muted trailer!
  await page.getByRole("button", { name: "Önizlemeyi sola genişlet" }).click();
  await expect(page.locator("#analysis-result")).toBeVisible();
  const trailerIframe = page.locator('iframe[title*="trailer"]');
  await expect(trailerIframe).toBeVisible();
  await expect(trailerIframe).toHaveAttribute("src", /autoplay=1&mute=1/);
  await expect(page.locator(".verdict-card h3")).toContainText(
    "Topluluğun büyük kısmı",
  );
  await expect(page.locator("body")).not.toContainText("Kaynaklar");

  await page.locator(".analysis-vote-actions button").first().click();
  await expect(page.locator(".analysis-vote-actions button").first()).toContainText(
    "1",
  );
});

test("game category switch, theme toggle, and searchable country selector in scroll-end legal footer work cleanly", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");
  await page.getByRole("tab", { name: "Oyun" }).click();
  await expect(
    page.locator('section[aria-label="Anlık En Çok Oynananlar"] .media-card.game'),
  ).toHaveCount(14);

  // Scroll center stage to bottom -> official legal footer & searchable region popup work
  const regionBtn = page.getByRole("button", { name: /Ülke \/ Bölge:/ });
  await regionBtn.scrollIntoViewIfNeeded();
  await regionBtn.click();

  const countrySearch = page.getByPlaceholder("Ülke veya kod ara…");
  await expect(countrySearch).toBeVisible();
  await countrySearch.fill("Japonya");
  await page.getByRole("option", { name: /Japonya/ }).click();
  await expect(
    page.getByRole("button", { name: "Ülke / Bölge: Japonya" }),
  ).toBeVisible();

  // Clicking Terms of Use opens centered dimmed-backdrop legal modal template
  await page.getByRole("button", { name: "Kullanım Koşulları" }).click();
  await expect(
    page.getByRole("dialog", { name: "Kullanım Koşulları Sözleşmesi" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(page.locator("body")).not.toContainText("Kaynaklar");

  await page.getByRole("button", { name: "Aydınlık temaya geç" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.getByText("Açık Mod")).toBeVisible();
});

test("transient 503 is retried automatically before showing an error", async ({
  page,
}) => {
  await mockApi(page);
  let shelfCalls = 0;
  await page.route("**/api/shelves**", async (route) => {
    shelfCalls += 1;
    if (shelfCalls === 1) {
      await route.fulfill({
        status: 503,
        headers: CORS_HEADERS,
        body: JSON.stringify({ detail: "temporary" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify(shelvesPayload("movie")),
    });
  });

  await page.goto("/");
  await expect(page.getByText("Haftanın Gündemi")).toBeVisible({
    timeout: 10000,
  });
  expect(shelfCalls).toBeGreaterThanOrEqual(2);
});
