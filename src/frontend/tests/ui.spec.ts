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
    release_date: "2020-01-01",
    image_url: "",
  };
}

function catalogPage(category: "movie" | "series" | "game", offset: number) {
  const items = Array.from({ length: 30 }, (_, index) => media(category, offset + index));
  return {
    category,
    items,
    next_offset: offset + items.length,
    has_more: offset === 0,
  };
}

const ANALYSIS = {
  analysis_id: "11111111-1111-1111-1111-111111111111",
  cached: false,
  latency_ms: 1234,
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
    if (url.pathname === "/api/catalog") {
      const category = (url.searchParams.get("category") ?? "movie") as
        | "movie"
        | "series"
        | "game";
      const offset = Number(url.searchParams.get("offset") ?? "0");
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(catalogPage(category, offset)),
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

test("catalog loads 30 more, analysis has no source links and one vote", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.locator(".catalog-grid .media-card")).toHaveCount(30);
  await expect(page.locator(".catalog-subtitle")).toContainText("30+");

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator(".catalog-grid .media-card")).toHaveCount(60, {
    timeout: 15_000,
  });
  await expect(page.locator(".catalog-subtitle")).toContainText("60");

  await page.locator(".catalog-grid .media-card").first().click();
  await expect(page.locator(".result")).toBeVisible();
  await expect(page.locator(".verdict-card h3")).toContainText(
    "Topluluğun büyük kısmı",
  );
  await expect(page.locator("body")).not.toContainText("Kaynaklar");
  await expect(page.locator(".analysis-vote h3")).toHaveText(
    "Bu açıklama faydalı mı?",
  );

  await page.locator(".analysis-vote-actions button").first().click();
  await expect(page.locator(".analysis-vote-actions button").first()).toContainText(
    "1",
  );
});

test("game category switches the single catalog grid and stays released", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");
  await page.getByRole("tab", { name: "Oyun" }).click();
  await expect(page.locator(".catalog-grid.game .media-card")).toHaveCount(30);
  await expect(page.locator(".catalog-error")).toHaveCount(0);
});
