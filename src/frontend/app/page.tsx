"use client";

import { useEffect, useRef, useState } from "react";

type Category = "movie" | "series" | "game";

type Media = {
  category: Category;
  source: "tmdb" | "steam";
  external_id: string;
  title: string;
  release_date: string;
  image_url: string;
};

type CatalogPage = {
  category: Category;
  items: Media[];
  next_offset: number;
  has_more: boolean;
};

type Aspect = {
  topic: string;
  summary: string;
  source_urls: string[];
};

type SentimentBreakdown = {
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  coverage: number;
};

type SpoilerSection = {
  summary: string;
  details: string[];
};

type SimilarTitle = {
  title: string;
  reason: string;
};

type TasteGuidance = {
  if_you_liked: SimilarTitle[];
  if_you_disliked: SimilarTitle[];
};

type RewatchDetail = {
  title: string;
  detail: string;
  source_urls: string[];
  basis: "comments" | "general";
};

type SimilarMedia = Media & {
  reason: string;
};

type MediaFacts = {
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

type AnalysisResult = {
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

type AnalysisResponse = {
  analysis_id: string;
  cached: boolean;
  latency_ms: number;
  result: AnalysisResult;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const sentimentLabels: Record<AnalysisResult["overall_sentiment"], string> = {
  positive: "Olumlu",
  mixed: "Karışık",
  negative: "Olumsuz",
  insufficient: "Yetersiz veri",
};

const categoryLabels: Record<Category, string> = {
  movie: "Film",
  series: "Dizi",
  game: "Oyun",
};

const searchPlaceholders: Record<Category, string> = {
  movie: "Örn. Dune: Part Two",
  series: "Örn. Breaking Bad",
  game: "Örn. ELDEN RING",
};

const CATALOG_PAGE_SIZE = 30;

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [category, setCategory] = useState<Category>("movie");
  const [mediaItems, setMediaItems] = useState<Media[]>([]);
  const [selected, setSelected] = useState<Media | null>(null);
  const [language, setLanguage] = useState<"tr" | "en">("tr");
  const [loading, setLoading] = useState<"search" | "analyze" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [showSpoilers, setShowSpoilers] = useState(false);
  const [analysisFeedback, setAnalysisFeedback] = useState({ up: 0, down: 0 });
  const [analysisVote, setAnalysisVote] = useState<"up" | "down" | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const catalogRequestId = useRef(0);
  const [catalogItems, setCatalogItems] = useState<Media[]>([]);
  const [catalogHasMore, setCatalogHasMore] = useState(true);
  const [catalogOffset, setCatalogOffset] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogMoreLoading, setCatalogMoreLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  async function loadCatalogPage(offset: number, append: boolean) {
    const requestId = ++catalogRequestId.current;
    if (append) setCatalogMoreLoading(true);
    else setCatalogLoading(true);
    setCatalogError(null);
    try {
      const params = new URLSearchParams({
        category,
        offset: String(offset),
        limit: String(CATALOG_PAGE_SIZE),
      });
      const response = await fetch(`${API_URL}/api/catalog?${params}`);
      const raw = await response.text();
      let data: CatalogPage;
      try {
        data = JSON.parse(raw) as CatalogPage;
      } catch {
        throw new Error("Katalog sunucusu geçerli bir yanıt vermedi.");
      }
      if (!response.ok) {
        throw new Error(
          (data as unknown as { detail?: string }).detail ??
            "Katalog yüklenemedi.",
        );
      }
      if (requestId !== catalogRequestId.current) return;
      setCatalogItems((current) =>
        append ? [...current, ...data.items] : data.items,
      );
      setCatalogOffset(data.next_offset);
      setCatalogHasMore(data.has_more);
    } catch (loadError) {
      if (requestId === catalogRequestId.current) {
        setCatalogError(
          loadError instanceof Error
            ? loadError.message
            : "Katalog yüklenemedi.",
        );
      }
    } finally {
      if (requestId === catalogRequestId.current) {
        if (append) setCatalogMoreLoading(false);
        else setCatalogLoading(false);
      }
    }
  }

  async function loadMoreCatalog() {
    if (!catalogHasMore || catalogLoading || catalogMoreLoading) return;
    await loadCatalogPage(catalogOffset, true);
  }

  useEffect(() => {
    setCatalogItems([]);
    setCatalogOffset(0);
    setCatalogHasMore(true);
    setCatalogLoading(true);
    setCatalogMoreLoading(false);
    void loadCatalogPage(0, false);
    // Category is the pagination key; the function is intentionally recreated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  useEffect(() => {
    if (analysis) {
      document
        .getElementById("analysis-result")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [analysis]);

  useEffect(() => {
    if (error) {
      document
        .getElementById("error-card")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error]);

  function changeCategory(next: Category) {
    setCategory(next);
    setQuery("");
    setYear("");
    setMediaItems([]);
    setSelected(null);
    setAnalysis(null);
    setError(null);
    setShowSpoilers(false);
    setAnalysisFeedback({ up: 0, down: 0 });
    setAnalysisVote(null);
  }

  function clearSearch() {
    setQuery("");
    setYear("");
    setMediaItems([]);
    setSelected(null);
    setAnalysis(null);
    setError(null);
    setShowSpoilers(false);
    setAnalysisFeedback({ up: 0, down: 0 });
    setAnalysisVote(null);
  }

  async function searchMedia(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setLoading("search");
    setError(null);
    setAnalysis(null);
    setSelected(null);
    setMediaItems([]);
    setShowSpoilers(false);
    setAnalysisFeedback({ up: 0, down: 0 });
    setAnalysisVote(null);

    try {
      const params = new URLSearchParams({ category, q: query.trim() });
      if (year.trim() && category !== "game") params.set("year", year.trim());
      const response = await fetch(`${API_URL}/api/search?${params}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.detail ?? `${categoryLabels[category]} araması başarısız oldu.`,
        );
      }
      setMediaItems(data);
      if (data.length === 0) {
        setError(
          `${categoryLabels[category]} bulunamadı. Adı veya yılı değiştirip tekrar dene.`,
        );
      }
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Bilinmeyen hata.");
    } finally {
      setLoading(null);
    }
  }

  async function analyzeMedia(target: Media | null = selected) {
    if (!target) return;
    setSelected(target);
    setLoading("analyze");
    setError(null);
    setAnalysis(null);
    setShowSpoilers(false);
    setAnalysisFeedback({ up: 0, down: 0 });
    setAnalysisVote(null);

    try {
      const response = await fetch(`${API_URL}/api/analyses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: target.category,
          external_id: target.external_id,
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const detail = data.detail;
        if (typeof detail === "string") throw new Error(detail);
        if (detail?.message) {
          throw new Error(
            `${detail.message} (${detail.comment_count ?? 0} yorum bulundu)`,
          );
        }
        throw new Error("Analiz başarısız oldu.");
      }
      setAnalysis(data);
      await loadAnalysisFeedback(data.analysis_id);
    } catch (analysisError) {
      setError(
        analysisError instanceof Error ? analysisError.message : "Bilinmeyen hata.",
      );
    } finally {
      setLoading(null);
    }
  }

  async function chooseMedia(target: Media) {
    if (loading !== null) return;
    setSelected(target);
    setAnalysis(null);
    setError(null);
    setShowSpoilers(false);
    setAnalysisFeedback({ up: 0, down: 0 });
    setAnalysisVote(null);
    requestAnimationFrame(() => {
      document
        .getElementById("selected-media")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    await analyzeMedia(target);
  }

  async function loadAnalysisFeedback(analysisId: string) {
    try {
      const response = await fetch(`${API_URL}/api/analysis-feedback/${analysisId}`);
      if (!response.ok) return;
      const data: { up: number; down: number } = await response.json();
      setAnalysisFeedback(data);
    } catch {
      // Feedback is optional; the analysis remains usable without it.
    }
  }

  function ensureVisitorId(): string {
    const key = "mediapulse_visitor_id";
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(key, created);
    return created;
  }

  async function voteAnalysis(value: "up" | "down") {
    if (!analysis) return;
    try {
      const response = await fetch(`${API_URL}/api/analysis-feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis_id: analysis.analysis_id,
          visitor_id: ensureVisitorId(),
          vote: value,
        }),
      });
      if (!response.ok) return;
      const data: { up: number; down: number } = await response.json();
      setAnalysisFeedback(data);
      setAnalysisVote(value);
    } catch {
      // Voting is optional; ignore network failures.
    }
  }

  const breakdown = analysis?.result.sentiment_breakdown;
  const labeled = breakdown ? breakdown.positive + breakdown.neutral + breakdown.negative : 0;
  const percent = (value: number) => (labeled ? Math.round((value / labeled) * 100) : 0);
  const selectedCategory = selected?.category ?? "movie";
  const actionVerb = selectedCategory === "game" ? "oynanır" : "izlenir";
  const actionVerbNegative = selectedCategory === "game" ? "oynanmaz" : "izlenmez";
  const personalAction = selectedCategory === "game" ? "oyna" : "izle";
  const personalActionNegative = selectedCategory === "game" ? "oynama" : "izleme";
  const personalActionDative = selectedCategory === "game" ? "oynamaya" : "izlemeye";
  const contentAccusative =
    selectedCategory === "game"
      ? "oyunu"
      : selectedCategory === "series"
        ? "diziyi"
        : "filmi";
  const tasteLiked = analysis?.result.taste_guidance?.if_you_liked ?? [];
  const tasteDisliked = analysis?.result.taste_guidance?.if_you_disliked ?? [];
  const similarMedia = analysis?.result.similar_media ?? [];
  const facts = analysis?.result.facts;
  const rewatchDetails = analysis?.result.rewatch_details ?? [];
  const isSearching = mediaItems.length > 0;
  const visibleItems = isSearching ? mediaItems : catalogItems;
  const hasMore = !isSearching && catalogHasMore;
  const verdictHeadline =
    analysis?.result.overall_sentiment === "insufficient"
      ? "Bu içerik için topluluk yorumu henüz yeterli değil."
      : analysis?.result.verdict === "watch"
        ? `Topluluğun büyük kısmı bu ${contentAccusative} ${personalActionDative} değer buluyor.`
        : analysis?.result.verdict === "skip"
          ? `Topluluğun büyük kısmı bu ${contentAccusative} ${personalActionDative} değer bulmuyor.`
          : analysis?.result.verdict === "maybe"
            ? `Topluluk bu ${contentAccusative} ${personalActionDative} değer bulmakta ikiye bölünmüş.`
            : "";

  useEffect(() => {
    if (!hasMore || catalogLoading || catalogMoreLoading || !loadMoreRef.current) {
      return;
    }
    const node = loadMoreRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMoreCatalog();
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
    // loadMoreCatalog follows the current category/offset state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, catalogLoading, catalogMoreLoading, isSearching, catalogOffset]);

  return (
    <main className="shell">
      <header className="hero">
        <div className="brand">
          <span className="brand-mark">MP</span>
          <span>MediaPulse</span>
        </div>
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="hero-kicker">KAMUSAL YORUM ARŞİVİ · 01</p>
            <h1>
              Puanı değil,
              <br />
              <em>insanların ne düşündüğünü</em> gör.
            </h1>
            <p className="lede">
              Film, dizi ve oyunlar hakkındaki gerçek izleyici ve oyuncu
              yorumlarını toplar ve özetler.
            </p>
          </div>
        </div>
      </header>

      <nav className="category-switch" role="tablist" aria-label="Kategori seç">
        {(["movie", "series", "game"] as Category[]).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={category === item}
            className={category === item ? "active" : ""}
            onClick={() => changeCategory(item)}
            disabled={loading !== null}
          >
            <span>{categoryLabels[item]}</span>
          </button>
        ))}
      </nav>

      <section className="search-card">
        <form onSubmit={searchMedia} className="search-form">
          <div className="field grow">
            <label htmlFor="media-search">{categoryLabels[category]} adı</label>
            <div className="search-box">
              <svg
                className="search-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <input
                id="media-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholders[category]}
                autoComplete="off"
              />
              <button
                type="submit"
                className="search-submit"
                disabled={loading !== null}
              >
                {loading === "search" && <span className="spinner-inline" />}
                {loading === "search" ? "Aranıyor" : "Ara"}
              </button>
            </div>
          </div>
          <label className="field year">
            <span>Yıl (opsiyonel)</span>
            <input
              value={year}
              onChange={(event) => setYear(event.target.value)}
              inputMode="numeric"
              placeholder="2024"
              disabled={category === "game"}
            />
          </label>
        </form>
        {!isSearching && (
          <p className="search-hint">
            Katalogda gez veya {categoryLabels[category].toLocaleLowerCase("tr")} adıyla ara.
          </p>
        )}
      </section>

      {error && (
        <section className="error-card" id="error-card" role="alert">
          <strong>Bir sorun var.</strong>
          <p>{error}</p>
        </section>
      )}

      {selected && (
        <section className="analyze-card" id="selected-media">
          <div className="selected-summary">
            {selected.image_url && (
              <img
                className={`selected-thumb ${selected.category}`}
                src={selected.image_url}
                alt=""
              />
            )}
            <div>
              <p className="eyebrow">
                Seçilen {categoryLabels[selected.category].toLocaleLowerCase("tr")}
              </p>
              <h2>{selected.title}</h2>
              {selected.release_date && (
                <p className="muted">{selected.release_date.slice(0, 4)}</p>
              )}
            </div>
          </div>
          <div className="analyze-actions">
            <label className="field compact">
              <span>Analiz dili</span>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value as "tr" | "en")}
              >
                <option value="tr">Türkçe</option>
                <option value="en">English</option>
              </select>
            </label>
            <button
              type="button"
              className="primary"
              onClick={() => analyzeMedia()}
              disabled={loading !== null}
            >
              {loading === "analyze" ? "Yorumlar okunuyor…" : "Analiz et"}
            </button>
          </div>
          {loading === "analyze" && (
            <div className="ai-loader" role="status" aria-live="polite">
              <span className="loader-orbit" aria-hidden="true" />
              <div>
                <strong>Topluluk okuması hazırlanıyor</strong>
                <span>
                  Kaynaklar taranıyor · yorumlar etiketleniyor · özet yazılıyor
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      {analysis && breakdown && (
        <section className="result" id="analysis-result">
          <div className="result-head">
            <div>
              <p className="eyebrow">Topluluk özeti</p>
              <h2>{selected?.title}</h2>
            </div>
            <div className={`sentiment ${analysis.result.overall_sentiment}`}>
              {sentimentLabels[analysis.result.overall_sentiment]}
            </div>
          </div>

          {facts &&
            (facts.genres.length > 0 ||
              facts.age_rating ||
              facts.runtime_minutes ||
              facts.seasons ||
              facts.episodes ||
              facts.streaming_services.length > 0 ||
              facts.hltb_main_hours) && (
              <div className="facts-panel">
                {facts.genres.length > 0 && (
                  <div className="fact">
                    <span>Tür</span>
                    <strong>{facts.genres.join(" · ")}</strong>
                  </div>
                )}
                {facts.age_rating && (
                  <div className="fact">
                    <span>Yaş</span>
                    <strong>{facts.age_rating}</strong>
                    {facts.age_reasons.length > 0 && (
                      <em>{facts.age_reasons.join(" · ")}</em>
                    )}
                  </div>
                )}
                {facts.runtime_minutes && (
                  <div className="fact">
                    <span>
                      {selectedCategory === "series" ? "Bölüm süresi" : "Süre"}
                    </span>
                    <strong>{formatDuration(facts.runtime_minutes)}</strong>
                  </div>
                )}
                {selectedCategory === "series" && (facts.seasons || facts.episodes) && (
                  <div className="fact">
                    <span>Yapı</span>
                    <strong>
                      {facts.seasons ? `${facts.seasons} sezon` : ""}
                      {facts.seasons && facts.episodes ? " · " : ""}
                      {facts.episodes ? `${facts.episodes} bölüm` : ""}
                    </strong>
                  </div>
                )}
                {facts.streaming_services.length > 0 && (
                  <div className="fact">
                    <span>{selectedCategory === "game" ? "Platform" : "İzleme"}</span>
                    <strong>{facts.streaming_services.join(" · ")}</strong>
                  </div>
                )}
                {facts.hltb_main_hours && (
                  <div className="fact fact-wide">
                    <span>Bitirme süresi</span>
                    <strong>
                      Ana {formatHours(facts.hltb_main_hours)}
                      {facts.hltb_extra_hours
                        ? ` · Yan ${formatHours(facts.hltb_extra_hours)}`
                        : ""}
                      {facts.hltb_completionist_hours
                        ? ` · %100 ${formatHours(facts.hltb_completionist_hours)}`
                        : ""}
                    </strong>
                  </div>
                )}
              </div>
            )}

          <div className={`verdict-card ${analysis.result.verdict}`}>
            <div>
              <p className="eyebrow">Topluluk kararı</p>
              <h3>{verdictHeadline}</h3>
            </div>
            <p>{analysis.result.verdict_reason}</p>
          </div>

          <div className="meter-card">
            <div className="meter-head">
              <h3>Topluluk duygu dağılımı</h3>
              <span className="muted">
                {labeled}/{breakdown.total} yorum sınıflandırıldı
              </span>
            </div>
            <div className="meter-bar" aria-label="Duygu dağılımı">
              <span
                className="meter-positive"
                style={{ width: `${percent(breakdown.positive)}%` }}
              />
              <span
                className="meter-neutral"
                style={{ width: `${percent(breakdown.neutral)}%` }}
              />
              <span
                className="meter-negative"
                style={{ width: `${percent(breakdown.negative)}%` }}
              />
            </div>
            <div className="meter-legend">
              <span>
                <i className="dot positive" /> Olumlu %{percent(breakdown.positive)} ·{" "}
                {breakdown.positive}
              </span>
              <span>
                <i className="dot neutral" /> Kararsız %{percent(breakdown.neutral)} ·{" "}
                {breakdown.neutral}
              </span>
              <span>
                <i className="dot negative" /> Olumsuz %{percent(breakdown.negative)} ·{" "}
                {breakdown.negative}
              </span>
            </div>
          </div>

          <p className="consensus">{analysis.result.audience_consensus}</p>

          {!analysis.result.data_quality.sufficient && (
            <div className="warning">
              Bu içerik için yeterli yorum bulunamadı; özet sınırlı veriye dayanıyor.
            </div>
          )}

          <div className="summary-block">
            <h3>Spoiler’sız özet</h3>
            <p>{analysis.result.spoiler_free_summary}</p>
          </div>

          <button
            type="button"
            className="spoiler-toggle"
            onClick={() => setShowSpoilers((value) => !value)}
          >
            {showSpoilers ? "Spoiler’lı bölümü gizle" : "Spoiler’lı bölümü göster"}
          </button>

          {showSpoilers && (
            <div className="spoiler-section">
              <h3>Spoiler’lı detay</h3>
              <p>{analysis.result.spoiler_section.summary}</p>
              {analysis.result.spoiler_section.details.length > 0 && (
                <ul>
                  {analysis.result.spoiler_section.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              )}
              {rewatchDetails.length > 0 && (
                <div className="rewatch-section">
                  <h3>Fark etmemiş olabileceğin detaylar</h3>
                  {rewatchDetails.map((detail) => (
                    <article key={detail.title} className="rewatch-item">
                      <h4>
                        {detail.title}{" "}
                        <span className="basis-tag">
                          {detail.basis === "general" ? "genel bilgi" : "yorum kaynaklı"}
                        </span>
                      </h4>
                      <p>{detail.detail}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="audience-grid">
            <div className="summary-block">
              <h3>Kime göre {actionVerb}?</h3>
              <ul>
                {analysis.result.who_should_watch.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="summary-block">
              <h3>Kime göre {actionVerbNegative}?</h3>
              <ul>
                {analysis.result.who_should_skip.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="aspect-grid">
            <div className="aspect-column">
              <h3>En çok övülen</h3>
              {analysis.result.praised_aspects.length === 0 && (
                <p className="muted">Belirgin bir tema yok.</p>
              )}
              {analysis.result.praised_aspects.map((aspect) => (
                <article key={aspect.topic} className="aspect">
                  <h4>{aspect.topic}</h4>
                  <p>{aspect.summary}</p>
                </article>
              ))}
            </div>
            <div className="aspect-column">
              <h3>En çok eleştirilen</h3>
              {analysis.result.criticized_aspects.length === 0 && (
                <p className="muted">Belirgin bir tema yok.</p>
              )}
              {analysis.result.criticized_aspects.map((aspect) => (
                <article key={aspect.topic} className="aspect">
                  <h4>{aspect.topic}</h4>
                  <p>{aspect.summary}</p>
                </article>
              ))}
            </div>
          </div>

          {similarMedia.length > 0 && (
            <div className="similar-section">
              <div className="similar-head">
                <div>
                  <p className="eyebrow">Bunu sevdiysen</p>
                  <h3>Bunları da beğenebilirsiniz</h3>
                </div>
                <p className="catalog-subtitle">Karta tıkla, yorumları gör.</p>
              </div>
              <div className="similar-row">
                {similarMedia.map((item) => (
                  <MediaCard
                    key={`${item.category}:${item.external_id}`}
                    item={item}
                    note={item.reason}
                    onSelect={chooseMedia}
                    disabled={loading !== null}
                  />
                ))}
              </div>
              {tasteDisliked.length > 0 && (
                <p className="dislike-note">
                  Bunları sevmediysen {personalActionNegative}:{" "}
                  {tasteDisliked.map((item) => item.title).join(" · ")}
                </p>
              )}
            </div>
          )}

          {similarMedia.length === 0 && (tasteLiked.length > 0 || tasteDisliked.length > 0) && (
            <div className="taste-section">
              <div className="section-note">
                <p className="eyebrow">Zevk eşleşmesi</p>
              </div>
              <div className="taste-grid">
                <div className="taste-block">
                  <h3>Bunları sevdiysen {personalAction}</h3>
                  <ul>
                    {tasteLiked.map((item) => (
                      <li key={item.title}>
                        <strong>{item.title}</strong>
                        {item.reason && <span>{item.reason}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="taste-block">
                  <h3>Bunları sevmediysen {personalActionNegative}</h3>
                  <ul>
                    {tasteDisliked.map((item) => (
                      <li key={item.title}>
                        <strong>{item.title}</strong>
                        {item.reason && <span>{item.reason}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          <div className="analysis-vote">
            <div>
              <p className="eyebrow">Geri bildirim</p>
              <h3>Bu açıklama faydalı mı?</h3>
            </div>
            <div className="analysis-vote-actions">
              <button
                type="button"
                className={`vote-button ${analysisVote === "up" ? "active" : ""}`}
                onClick={() => voteAnalysis("up")}
                aria-label="Bu açıklama faydalı"
              >
                <span>↑</span> Faydalı <b>{analysisFeedback.up}</b>
              </button>
              <button
                type="button"
                className={`vote-button ${analysisVote === "down" ? "active" : ""}`}
                onClick={() => voteAnalysis("down")}
                aria-label="Bu açıklama faydalı değil"
              >
                <span>↓</span> Faydalı değil <b>{analysisFeedback.down}</b>
              </button>
            </div>
          </div>
        </section>
      )}
      <section className="catalog">
        <div className="catalog-head">
          <div>
            <p className="eyebrow">{isSearching ? "Arama sonuçları" : "Katalog"}</p>
            <h2>
              {isSearching
                ? `${categoryLabels[category]} araması`
                : `${categoryLabels[category]} arşivi`}
            </h2>
            <p className="catalog-subtitle">
              {isSearching
                ? `“${query}” için ${mediaItems.length} sonuç`
                : `${catalogItems.length}${catalogHasMore ? "+" : ""} yüklendi · ${category === "game" ? "popülerlik sırası · " : ""}bir karta tıkla, yorumları gör`}
            </p>
          </div>
          {isSearching && (
            <button type="button" className="text-button" onClick={clearSearch}>
              ← Kataloğa dön
            </button>
          )}
        </div>

        {catalogLoading && (
          <div className={`catalog-skeleton-grid ${category}`} aria-label="Katalog yükleniyor">
            {Array.from({ length: 12 }, (_, index) => (
              <div key={index} className="catalog-skeleton-card" />
            ))}
          </div>
        )}

        {catalogError && !catalogLoading && (
          <div className="catalog-error">
            <strong>Katalog yüklenemedi.</strong>
            <span>{catalogError}</span>
            <span>Arama kutusunu kullanmaya devam edebilirsin.</span>
          </div>
        )}

        {!catalogLoading && (
          <div className={`catalog-grid ${category}`} role="list">
            {visibleItems.map((item) => (
              <MediaCard
                key={`${item.category}:${item.external_id}`}
                item={item}
                onSelect={chooseMedia}
                disabled={loading !== null}
              />
            ))}
          </div>
        )}

        {!catalogLoading && visibleItems.length === 0 && (
          <p className="empty-state">
            Bu kategoride şu an katalog öğesi yok. Arama kutusunu dene.
          </p>
        )}

        {!isSearching && hasMore && (
          <div className="load-more" ref={loadMoreRef}>
            <button
              type="button"
              className="text-button"
              onClick={() => void loadMoreCatalog()}
              disabled={catalogMoreLoading}
            >
              {catalogMoreLoading
                ? "Yükleniyor…"
                : `+ 30 ${categoryLabels[category].toLocaleLowerCase("tr")} daha`}
            </button>
          </div>
        )}

        {!isSearching && !hasMore && visibleItems.length > 0 && (
          <p className="catalog-end">
            {categoryLabels[category]} kataloğunun sonu · {catalogItems.length} öğe
          </p>
        )}
      </section>

    </main>
  );
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = Math.round(minutes % 60);
  return hours ? `${hours}s ${remainder}dk` : `${remainder}dk`;
}

function formatHours(hours: number): string {
  return formatDuration(Math.round(hours * 60));
}

function MediaCard({
  item,
  note,
  onSelect,
  disabled,
}: {
  item: Media;
  note?: string;
  onSelect: (item: Media) => void;
  disabled: boolean;
}) {
  const year = item.release_date ? item.release_date.slice(0, 4) : "";
  return (
    <button
      type="button"
      role="listitem"
      className={`media-card ${item.category}`}
      onClick={() => onSelect(item)}
      disabled={disabled}
      aria-label={`${item.title} yorumlarını göster`}
    >
      <span className="media-poster">
        {item.image_url ? (
          <img src={item.image_url} alt="" />
        ) : (
          <span className="media-card-fallback">
            {item.title.slice(0, 2).toLocaleUpperCase("tr")}
          </span>
        )}
      </span>
      <span className="media-meta">
        <strong>{item.title}</strong>
        {year && <span>{year}</span>}
        {note && <span className="media-reason">{note}</span>}
      </span>
    </button>
  );
}
