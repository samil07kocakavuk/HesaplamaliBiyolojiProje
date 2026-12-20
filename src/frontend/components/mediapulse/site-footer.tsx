"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronUp, FileText, Search, X } from "lucide-react";

import { CountryFlag } from "@/components/mediapulse/brand-icons";
import {
  COUNTRY_CATALOG,
  UI_TEXT,
  getRegionLabel,
  normalizeSearchText,
} from "@/lib/i18n";
import type { RegionCode, SupportedLanguage } from "@/lib/types";
import { cn } from "@/lib/utils";

type LegalDocKey = "terms" | "privacy" | "copyright" | "kvkk";

type LegalSection = { heading: string; body: string };

const LEGAL_TEMPLATES: Record<
  LegalDocKey,
  {
    code: string;
    trTitle: string;
    enTitle: string;
    trSections: LegalSection[];
    enSections: LegalSection[];
  }
> = {
  terms: {
    code: "MP-KUL-01",
    trTitle: "Kullanım Koşulları Sözleşmesi",
    enTitle: "Terms of Use Agreement",
    trSections: [
      {
        heading: "1. Hizmetin Konusu ve Kapsamı",
        body: "MediaPulse; sinema, dizi ve video oyunlarına ilişkin kamuya açık izleyici ve oyuncu yorumlarını derleyerek bilgilendirme amaçlı özetler sunan bağımsız bir analiz arayüzüdür.",
      },
      {
        heading: "2. Sorumluluk Reddi ve Analitik Nitelik",
        body: "Platformda gösterilen duygu oranları ve özet metinler örneklenen açık yorumlara dayanır; bilimsel kamuoyu araştırması, ticari yönlendirme veya resmi yayıncı görüşü teşkil etmez.",
      },
      {
        heading: "3. Üçüncü Taraf Platform Bağlantıları",
        body: "İzleme ve dijital mağaza butonları kullanıcı kolaylığı için ilgili servislerin sayfalarına yönlendirir. Bu platformların abonelik ve kullanım kuralları kendi sözleşmelerine tabidir.",
      },
    ],
    enSections: [
      {
        heading: "1. Scope of Service",
        body: "MediaPulse is an independent editorial interface aggregating publicly accessible film, series, and video game reviews strictly for informational synthesis.",
      },
      {
        heading: "2. Analytical Disclaimer",
        body: "Displayed sentiment ratios reflect sampled public commentary and do not constitute a statistical census, commercial advice, or official publisher endorsement.",
      },
      {
        heading: "3. External Platform Links",
        body: "Streaming and store links direct users to third-party services governed by each provider’s own terms and regional availability.",
      },
    ],
  },
  privacy: {
    code: "MP-GIZ-02",
    trTitle: "Gizlilik ve Çerez Politikası",
    enTitle: "Privacy & Cookie Policy",
    trSections: [
      {
        heading: "1. Misafir Kullanım ve İsteğe Bağlı Üyelik",
        body: "MediaPulse üzerinde keşif ve yorum analizi için hesap açma zorunluluğu yoktur; misafir ziyaretçilerden kişisel kimlik bilgisi talep edilmez. Yalnızca isteğe bağlı hesap oluşturduğunuzda veya Google ile giriş yaptığınızda ad, e-posta adresi, kişisel kütüphane listeleri ve tercihlerinize bağlı arama/analiz geçmişi saklanır.",
      },
      {
        heading: "2. Tarayıcı Yerel Depolama (localStorage) Kullanımı",
        body: "Açık/koyu tema seçiminiz, dil ve ülke/bölge tercihiniz, tekil anonim faydalılık oyu ve giriş yaptıysanız oturum belirteciniz (JWT) için tarayıcınızın yerel depolama alanı kullanılır.",
      },
      {
        heading: "3. Üçüncü Taraf İzleme ve Reklam Çerezleri",
        body: "Uygulama bünyesinde davranışsal reklamcılık veya çapraz site profilleme çerezi çalıştırılmaz. Gömülü fragman oynatıcıları yalnızca ilgili video servisinin standart oynatım kurallarına tabidir.",
      },
    ],
    enSections: [
      {
        heading: "1. Guest Access & Optional User Accounts",
        body: "MediaPulse requires no account for browsing or AI review analysis, collecting zero personal identifiers from guest visitors. Only if you optionally register or sign in with Google do we store your display name, email address, library lists, and optional search/analysis history.",
      },
      {
        heading: "2. Functional Local Storage",
        body: "Browser localStorage is used strictly to remember theme mode, language and country/region preferences, anonymous single-vote feedback, and your session token when signed in.",
      },
      {
        heading: "3. No Advertising Trackers",
        body: "MediaPulse runs zero ad-network or cross-site profiling cookies.",
      },
    ],
  },
  copyright: {
    code: "MP-TEL-03",
    trTitle: "Fikri Mülkiyet, Telif ve Lisans Bildirimi",
    enTitle: "Copyright, Trademark & API Attribution Notice",
    trSections: [
      {
        heading: "1. Eser ve Marka Hakları (5846 Sayılı FSEK)",
        body: "Sitede yer alan tüm yapım adları, afişler, logolar, ödül amblemleri ve fragmanlar ilgili yapım şirketlerinin ve hak sahiplerinin mülkiyetindedir; 5846 sayılı FSEK ve adil kullanım ilkeleri çerçevesinde tanıtım ve eleştirel inceleme amacıyla gösterilmektedir.",
      },
      {
        heading: "2. Resmi Veri Sağlayıcı Atıfları",
        body: "• This product uses the TMDB API but is not endorsed or certified by TMDB.\n• MediaPulse uses Trakt data and APIs but is not endorsed or certified by Trakt.\n• © Valve Corporation. Steam ve Steam logosu Valve Corporation’ın tescilli ticari markalarıdır.",
      },
      {
        heading: "3. Hak İhlali ve Kaldırma Bildirimi",
        body: "Telif veya marka haklarına ilişkin resmi düzeltme talepleri proje deposu üzerinden iletildiğinde ilgili görsel veya önbellek kaydı derhal güncellenir.",
      },
    ],
    enSections: [
      {
        heading: "1. Nominative & Editorial Fair Use",
        body: "All motion picture, television, and game titles, posters, clearlogos, award emblems, and trailers belong to their respective copyright and trademark owners.",
      },
      {
        heading: "2. Required Third-Party API Notices",
        body: "• This product uses the TMDB API but is not endorsed or certified by TMDB.\n• MediaPulse uses Trakt data and APIs but is not endorsed or certified by Trakt.\n• © Valve Corporation. Steam and the Steam logo are trademarks of Valve Corporation.",
      },
      {
        heading: "3. Takedown & Attribution Requests",
        body: "Rights holders may submit attribution or removal inquiries via the project repository for prompt review.",
      },
    ],
  },
  kvkk: {
    code: "MP-KVK-04",
    trTitle: "6698 Sayılı KVKK ve GDPR Aydınlatma Metni",
    enTitle: "KVKK & GDPR Data Protection Notice",
    trSections: [
      {
        heading: "1. Veri İşleme Amacı ve Hukuki Sebep",
        body: "MediaPulse, kamusal API uçlarında yayımlanan kullanıcı incelemelerini anonim ve toplulaştırılmış istatistiksel özetlere dönüştürür. İsteğe bağlı hesap açan kullanıcıların e-posta, parola özeti (PBKDF2) ve kütüphane kayıtları yalnızca kişisel liste ve öneri hizmetini sunmak amacıyla işlenir.",
      },
      {
        heading: "2. Veri Aktarımı ve Güvenlik",
        body: "Genel analiz önbellek kayıtlarında kişisel kimlik verisi tutulmaz; kullanıcı şifreleri düz metin olarak saklanmaz ve tüm veriler şifreli bağlantılar üzerinden iletilir.",
      },
      {
        heading: "3. İlgili Kişi Hakları (KVKK Madde 11)",
        body: "Kayıtlı kullanıcılar profil ayarlarından arama/analiz geçmişini kapatabilir veya tek tıkla silebilir; tüm ziyaretçiler tarayıcı depolamasını temizleyerek yerel tercih kayıtlarını diledikleri anda kaldırabilirler.",
      },
    ],
    enSections: [
      {
        heading: "1. Purpose of Data Processing",
        body: "Publicly posted community reviews are processed in anonymized aggregate form to generate editorial summaries. For users who optionally create an account, email, salted password hashes, and library entries are processed solely to provide personal lists and recommendations.",
      },
      {
        heading: "2. Storage & Security",
        body: "Shared analysis caches store no personal identifiers, passwords are never stored in plain text, and data is transmitted over encrypted connections.",
      },
      {
        heading: "3. User Control",
        body: "Signed-in users can pause or clear their search and analysis history from profile settings at any time, and visitors can clear local preferences via browser storage controls.",
      },
    ],
  },
};

export function RegionSelector({
  language,
  region,
  onRegionChange,
}: {
  language: SupportedLanguage;
  region: RegionCode;
  onRegionChange: (next: RegionCode) => void;
}) {
  const t = UI_TEXT[language];
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeLabel = getRegionLabel(region, language);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const focusTimer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(focusTimer);
    }
    const exitTimer = window.setTimeout(() => {
      setMounted(false);
      setSearch("");
    }, 240);
    return () => window.clearTimeout(exitTimer);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const filteredCountries = useMemo(() => {
    const q = normalizeSearchText(search);
    const withLabels = COUNTRY_CATALOG.map((item) => ({
      ...item,
      localized: getRegionLabel(item.code, language),
    }));

    if (!q) return withLabels;

    return withLabels
      .filter((item) => {
        const candidates = [
          item.code,
          item.localized,
          item.tr,
          item.en,
          ...(item.aliases ?? []),
        ];
        return candidates.some((cand) => normalizeSearchText(cand).includes(q));
      })
      .sort((a, b) => {
        const aStarts =
          normalizeSearchText(a.localized).startsWith(q) ||
          normalizeSearchText(a.code) === q;
        const bStarts =
          normalizeSearchText(b.localized).startsWith(q) ||
          normalizeSearchText(b.code) === q;
        if (aStarts !== bStarts) return aStarts ? -1 : 1;
        return a.localized.localeCompare(b.localized, language);
      });
  }, [search, language]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t.regionLabel}: ${activeLabel}`}
        className={cn(
          "inline-flex h-8 items-center gap-2 rounded-lg border bg-card px-2.5 text-[11px] font-medium text-foreground transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open
            ? "border-foreground/40 bg-secondary/60"
            : "border-border hover:border-foreground/30",
        )}
      >
        <CountryFlag code={region} className="h-3 w-4.5" />
        <span className="text-muted-foreground">{t.regionLabel}:</span>
        <span className="font-semibold text-foreground">{activeLabel}</span>
        <ChevronUp
          className={cn(
            "size-3 translate-y-[0.5px] text-muted-foreground transition-transform duration-180 ease-in-out",
            !open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {mounted && (
        <div
          role="dialog"
          aria-label={t.regionLabel}
          className={cn(
            "shadow-popover absolute right-0 bottom-full z-50 mb-2 w-72 origin-bottom-right overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground",
            open ? "popover-snappy-in" : "popover-slow-out pointer-events-none",
          )}
        >
          {/* Compact Top Search Bar */}
          <div className="border-b border-border bg-card/70 p-2">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-2.5 size-3.5 -translate-y-[0.5px] text-muted-foreground"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchCountryPlaceholder}
                aria-label={t.searchCountryPlaceholder}
                className="h-8 w-full rounded-md border border-border bg-background pr-7 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/45 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    inputRef.current?.focus();
                  }}
                  aria-label={t.close}
                  className="absolute right-1.5 inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div
            role="listbox"
            aria-label={t.regionLabel}
            className="pane-scroll max-h-60 overflow-y-auto overscroll-y-auto p-1"
          >
            {filteredCountries.length === 0 ? (
              <p className="px-3 py-5 text-center text-xs text-muted-foreground">
                {t.noCountryFound}
              </p>
            ) : (
              filteredCountries.map((item, idx) => {
                const isSelected = item.code === region;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    style={{ "--stagger-i": Math.min(idx, 8) } as CSSProperties}
                    onClick={() => {
                      onRegionChange(item.code);
                      setOpen(false);
                    }}
                    className={cn(
                      "stagger-row flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                      isSelected
                        ? "bg-secondary font-semibold text-foreground"
                        : "text-foreground/90 hover:bg-secondary/60",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <CountryFlag code={item.flag} className="h-3.5 w-5" />
                      <span className="truncate">{item.localized}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {item.code}
                      </span>
                      {isSelected && (
                        <Check
                          className="size-3.5 text-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Slim Institutional Footer + Centered Backdrop-Dimmed Legal Template Modal */
export function SiteFooter({
  language,
  region,
  onRegionChange,
}: {
  language: SupportedLanguage;
  region: RegionCode;
  onRegionChange: (next: RegionCode) => void;
}) {
  const t = UI_TEXT[language];
  const [activeDoc, setActiveDoc] = useState<LegalDocKey | null>(null);
  const [closingDoc, setClosingDoc] = useState<LegalDocKey | null>(null);
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const visibleDocKey = activeDoc ?? closingDoc;

  function openModal(key: LegalDocKey) {
    setClosingDoc(null);
    setActiveDoc(key);
  }

  function closeModal() {
    if (!activeDoc) return;
    const current = activeDoc;
    setActiveDoc(null);
    setClosingDoc(current);
    // Exit ~30% slower than 185ms entrance -> 245ms
    window.setTimeout(() => {
      setClosingDoc((prev) => (prev === current ? null : prev));
    }, 245);
  }

  useEffect(() => {
    if (!activeDoc) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDoc]);

  const docObj = visibleDocKey ? LEGAL_TEMPLATES[visibleDocKey] : null;
  const docTitle = docObj
    ? language === "tr"
      ? docObj.trTitle
      : docObj.enTitle
    : "";
  const docSections = docObj
    ? language === "tr"
      ? docObj.trSections
      : docObj.enSections
    : [];

  const navItems: readonly [LegalDocKey, string][] = [
    ["terms", t.termsOfUse],
    ["privacy", t.privacyPolicy],
    ["copyright", t.legalNotice],
    ["kvkk", t.dataProtection],
  ];

  return (
    <>
      <footer
        aria-label="Kurumsal ve yasal bilgiler"
        className="mt-8 border-t border-border pt-3.5 pb-2 text-[11px] text-muted-foreground"
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-mono text-[11px] font-medium text-foreground/85">
              © {new Date().getFullYear()} MediaPulse
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="text-[10.5px] text-muted-foreground">
              TMDB, Trakt ve Steam kamusal verileriyle derlenir; resmi onay
              veya sertifika taşımaz.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
            <nav
              aria-label="Yasal belgeler"
              className="flex flex-wrap items-center gap-x-3.5 gap-y-1"
            >
              {navItems.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => openModal(key)}
                  className="text-left text-[11px] text-muted-foreground underline-offset-4 transition-colors duration-150 cursor-pointer hover:text-foreground hover:underline"
                >
                  {label}
                </button>
              ))}
            </nav>

            <RegionSelector
              language={language}
              region={region}
              onRegionChange={onRegionChange}
            />
          </div>
        </div>
      </footer>

      {/* Centered Legal Document Template Modal with Dimmed Backdrop */}
      {portalReady &&
        visibleDocKey &&
        docObj &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={docTitle}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
            className={cn(
              "fixed inset-0 z-[100] flex items-center justify-center bg-[#121212]/72 p-4 backdrop-blur-xs",
              activeDoc ? "modal-backdrop-in" : "modal-backdrop-out pointer-events-none",
            )}
          >
            <div
              style={{ "--r-outer": "20px", "--p-shell": "8px" } as CSSProperties}
              className={cn(
                "concentric-shell shadow-popover flex max-h-[84dvh] w-full max-w-xl flex-col overflow-hidden border border-border bg-card text-foreground",
                activeDoc ? "popover-snappy-in" : "popover-slow-out",
              )}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border px-4 pt-3.5 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                    <FileText className="size-3.5" aria-hidden="true" />
                    <span>{docObj.code}</span>
                    <span>·</span>
                    <span>MediaPulse Kurumsal Şablon</span>
                  </div>
                  <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
                    {docTitle}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  aria-label={t.close}
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors cursor-pointer hover:bg-secondary hover:text-foreground"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              {/* Document Switch Tabs inside Modal */}
              <div className="flex flex-wrap gap-1.5 border-b border-border px-4 py-2.5">
                {navItems.map(([key, label]) => {
                  const isCurrent = visibleDocKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveDoc(key)}
                      className={cn(
                        "shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                        isCurrent
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Structured Numbered Legal Clauses */}
              <div className="pane-scroll flex-1 space-y-3 overflow-y-auto overscroll-y-auto p-4">
                {docSections.map((sec, idx) => (
                  <section
                    key={sec.heading}
                    style={{ "--stagger-i": idx } as CSSProperties}
                    className="stagger-row concentric-child border border-border bg-background p-3.5"
                  >
                    <h3 className="font-display text-xs font-semibold text-foreground sm:text-sm">
                      {sec.heading}
                    </h3>
                    <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                      {sec.body}
                    </p>
                  </section>
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
