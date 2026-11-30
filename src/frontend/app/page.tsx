"use client";

import { useState } from "react";

type Movie = {
  tmdb_id: number;
  title: string;
  release_date: string;
  poster_path: string;
};

type Aspect = {
  topic: string;
  summary: string;
  source_urls: string[];
};

type Source = {
  platform: string;
  url: string;
  title: string;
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
  praised_aspects: Aspect[];
  criticized_aspects: Aspect[];
  data_quality: { sufficient: boolean; limitations: string[] };
  sources: Source[];
};

type AnalysisResponse = {
  analysis_id: string;
  cached: boolean;
  latency_ms: number;
  result: AnalysisResult;
};

type FeedbackCount = {
  source_url: string;
  up: number;
  down: number;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const sentimentLabels: Record<AnalysisResult["overall_sentiment"], string> = {
  positive: "Olumlu",
  mixed: "Karışık",
  negative: "Olumsuz",
  insufficient: "Yetersiz veri",
};

const verdictLabels: Record<AnalysisResult["verdict"], string> = {
  watch: "İzle",
  maybe: "Kararsız",
  skip: "İzleme",
};

const sourceLabels: Record<string, string> = {
  tmdb: "TMDB",
  trakt: "Trakt",
  youtube: "YouTube",
};

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [selected, setSelected] = useState<Movie | null>(null);
  const [language, setLanguage] = useState<"tr" | "en">("tr");
  const [loading, setLoading] = useState<"search" | "analyze" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [showSpoilers, setShowSpoilers] = useState(false);
  const [feedback, setFeedback] = useState<Record<string, { up: number; down: number }>>(
    {},
  );
  const [myVotes, setMyVotes] = useState<Record<string, "up" | "down">>({});

  async function searchMovies(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setLoading("search");
    setError(null);
    setAnalysis(null);
    setSelected(null);
    setMovies([]);
    setShowSpoilers(false);
    setMyVotes({});

    try {
      const params = new URLSearchParams({ q: query.trim() });
      if (year.trim()) params.set("year", year.trim());
      const response = await fetch(`${API_URL}/api/movies/search?${params}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail ?? "Film araması başarısız oldu.");
      }
      setMovies(data);
      if (data.length === 0) {
        setError("Film bulunamadı. Adı veya yılı değiştirip tekrar dene.");
      }
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Bilinmeyen hata.");
    } finally {
      setLoading(null);
    }
  }

  async function analyzeMovie() {
    if (!selected) return;
    setLoading("analyze");
    setError(null);
    setAnalysis(null);
    setShowSpoilers(false);
    setMyVotes({});

    try {
      const response = await fetch(`${API_URL}/api/analyses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tmdb_id: selected.tmdb_id, language }),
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
      setFeedback({});
      await loadFeedback(data.analysis_id);
    } catch (analysisError) {
      setError(
        analysisError instanceof Error ? analysisError.message : "Bilinmeyen hata.",
      );
    } finally {
      setLoading(null);
    }
  }

  async function loadFeedback(analysisId: string) {
    try {
      const response = await fetch(`${API_URL}/api/feedback/${analysisId}`);
      if (!response.ok) return;
      const data: FeedbackCount[] = await response.json();
      setFeedback(
        Object.fromEntries(
          data.map((item) => [item.source_url, { up: item.up, down: item.down }]),
        ),
      );
    } catch {
      // Feedback is optional; analysis remains usable without it.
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

  async function vote(
    analysisId: string,
    sourceUrl: string,
    value: "up" | "down",
  ) {
    try {
      const response = await fetch(`${API_URL}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis_id: analysisId,
          source_url: sourceUrl,
          visitor_id: ensureVisitorId(),
          vote: value,
        }),
      });
      if (!response.ok) return;
      const data: FeedbackCount = await response.json();
      setFeedback((current) => ({
        ...current,
        [sourceUrl]: { up: data.up, down: data.down },
      }));
      setMyVotes((current) => ({ ...current, [sourceUrl]: value }));
    } catch {
      // Voting is optional; ignore network failures.
    }
  }

  const breakdown = analysis?.result.sentiment_breakdown;
  const labeled = breakdown ? breakdown.positive + breakdown.neutral + breakdown.negative : 0;
  const percent = (value: number) => (labeled ? Math.round((value / labeled) * 100) : 0);

  return (
    <main className="shell">
      <header className="hero">
        <div className="brand">
          <span className="brand-mark">MP</span>
          <span>MediaPulse</span>
        </div>
        <h1>
          Puanı değil, <em>insanların ne düşündüğünü</em> gör.
        </h1>
        <p className="lede">
          Trakt, TMDB ve YouTube’daki gerçek izleyici yorumlarını tek yerde
          toplar; temaları ve kaynaklarıyla birlikte özetler.
        </p>
      </header>

      <section className="search-card">
        <form onSubmit={searchMovies} className="search-form">
          <label className="field grow">
            <span>Film adı</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Örn. Dune: Part Two"
              autoComplete="off"
            />
          </label>
          <label className="field year">
            <span>Yıl (opsiyonel)</span>
            <input
              value={year}
              onChange={(event) => setYear(event.target.value)}
              inputMode="numeric"
              placeholder="2024"
            />
          </label>
          <button type="submit" className="primary" disabled={loading !== null}>
            {loading === "search" ? "Aranıyor…" : "Film ara"}
          </button>
        </form>

        {movies.length > 0 && (
          <div className="movie-list" role="list">
            {movies.map((movie) => (
              <button
                key={movie.tmdb_id}
                type="button"
                role="listitem"
                className={`movie-option ${selected?.tmdb_id === movie.tmdb_id ? "selected" : ""}`}
                onClick={() => {
                  setSelected(movie);
                  setAnalysis(null);
                  setError(null);
                  setShowSpoilers(false);
                }}
              >
                <span className="movie-title">{movie.title}</span>
                <span className="movie-year">
                  {movie.release_date ? movie.release_date.slice(0, 4) : "—"}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <section className="analyze-card">
          <div>
            <p className="eyebrow">Seçilen film</p>
            <h2>{selected.title}</h2>
            <p className="muted">
              {selected.release_date ? selected.release_date.slice(0, 4) : "—"}
            </p>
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
              onClick={analyzeMovie}
              disabled={loading !== null}
            >
              {loading === "analyze" ? "Yorumlar okunuyor…" : "Analiz et"}
            </button>
          </div>
          {loading === "analyze" && (
            <p className="loading-note">
              Kaynaklar toplanıyor, yorumlar sınıflandırılıyor ve özetleniyor.
              Bu genellikle 6–12 saniye sürer.
            </p>
          )}
        </section>
      )}

      {error && (
        <section className="error-card" role="alert">
          <strong>Bir sorun var.</strong>
          <p>{error}</p>
        </section>
      )}

      {analysis && breakdown && (
        <section className="result">
          <div className="result-head">
            <div>
              <p className="eyebrow">İzleyici özeti</p>
              <h2>{selected?.title}</h2>
            </div>
            <div className={`sentiment ${analysis.result.overall_sentiment}`}>
              {sentimentLabels[analysis.result.overall_sentiment]}
            </div>
          </div>

          <div className={`verdict-card ${analysis.result.verdict}`}>
            <div>
              <p className="eyebrow">İzleme kararı</p>
              <h3>{verdictLabels[analysis.result.verdict]}</h3>
            </div>
            <p>{analysis.result.verdict_reason}</p>
          </div>

          <div className="meter-card">
            <div className="meter-head">
              <h3>İzleyici duygu dağılımı</h3>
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
            <p className="fine-print">
              Yüzdeler, model tarafından sınıflandırılan yorumlara dayanır; tüm
              izleyicileri temsil etmez. Kapsam: %{Math.round(breakdown.coverage * 100)}.
            </p>
          </div>

          <p className="consensus">{analysis.result.audience_consensus}</p>

          {!analysis.result.data_quality.sufficient && (
            <div className="warning">
              Bu film için yeterli yorum bulunamadı; özet sınırlı veriye dayanıyor.
            </div>
          )}

          {analysis.result.data_quality.limitations.length > 0 && (
            <ul className="limitations">
              {analysis.result.data_quality.limitations.map((limitation) => (
                <li key={limitation}>{limitation}</li>
              ))}
            </ul>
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
            </div>
          )}

          <div className="audience-grid">
            <div className="summary-block">
              <h3>Kime göre izlenir?</h3>
              <ul>
                {analysis.result.who_should_watch.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="summary-block">
              <h3>Kime göre izlenmez?</h3>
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
                  <SourceLinks urls={aspect.source_urls} />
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
                  <SourceLinks urls={aspect.source_urls} />
                </article>
              ))}
            </div>
          </div>

          <div className="sources">
            <h3>Kaynaklar</h3>
            <div className="source-grid">
              {analysis.result.sources.map((source) => (
                <div key={source.url} className="source-card">
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="source"
                  >
                    <span className="source-platform">
                      {sourceLabels[source.platform] ?? source.platform}
                    </span>
                    <span className="source-title">{source.title || source.url}</span>
                  </a>
                  <div className="source-actions">
                    <span>Faydalı mı?</span>
                    <button
                      type="button"
                      className={`vote-button ${myVotes[source.url] === "up" ? "active" : ""}`}
                      onClick={() => vote(analysis.analysis_id, source.url, "up")}
                    >
                      👍 {feedback[source.url]?.up ?? 0}
                    </button>
                    <button
                      type="button"
                      className={`vote-button ${myVotes[source.url] === "down" ? "active" : ""}`}
                      onClick={() => vote(analysis.analysis_id, source.url, "down")}
                    >
                      👎 {feedback[source.url]?.down ?? 0}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p className="fine-print">
              Bu özet yalnızca bu kaynaklardaki kamusal yorumlara dayanır; tüm
              izleyicileri temsil etmez.{" "}
              {analysis.cached
                ? "Önbellekten getirildi."
                : `Süre: ${(analysis.latency_ms / 1000).toFixed(1)} sn.`}
            </p>
          </div>
        </section>
      )}
    </main>
  );
}

function SourceLinks({ urls }: { urls: string[] }) {
  return (
    <div className="source-links">
      {urls.slice(0, 3).map((url, index) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          kaynak {index + 1} ↗
        </a>
      ))}
    </div>
  );
}
