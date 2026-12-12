import type {
  Category,
  RegionCode,
  SortKey,
  SupportedLanguage,
} from "@/lib/types";

export const LANGUAGE_OPTIONS: {
  code: SupportedLanguage;
  flag: string;
  name: string;
  intl: string;
}[] = [
  { code: "tr", flag: "TR", name: "Türkçe", intl: "tr-TR" },
  { code: "en", flag: "GB", name: "English", intl: "en-US" },
  { code: "zh", flag: "CN", name: "中文", intl: "zh-CN" },
  { code: "hi", flag: "IN", name: "हिन्दी", intl: "hi-IN" },
  { code: "es", flag: "ES", name: "Español", intl: "es-ES" },
  { code: "ar", flag: "SA", name: "العربية", intl: "ar-SA" },
];

export const COUNTRY_CATALOG: {
  code: RegionCode;
  flag: string;
  tr: string;
  en: string;
  aliases?: string[];
}[] = [
  { code: "TR", flag: "TR", tr: "Türkiye", en: "Turkey", aliases: ["turkiye"] },
  {
    code: "US",
    flag: "US",
    tr: "Amerika Birleşik Devletleri",
    en: "United States",
    aliases: ["abd", "usa", "amerika"],
  },
  {
    code: "GB",
    flag: "GB",
    tr: "Birleşik Krallık",
    en: "United Kingdom",
    aliases: ["uk", "ingiltere", "britanya"],
  },
  { code: "DE", flag: "DE", tr: "Almanya", en: "Germany", aliases: ["deutschland"] },
  { code: "FR", flag: "FR", tr: "Fransa", en: "France" },
  { code: "ES", flag: "ES", tr: "İspanya", en: "Spain", aliases: ["espana"] },
  { code: "IT", flag: "IT", tr: "İtalya", en: "Italy", aliases: ["italia"] },
  { code: "NL", flag: "NL", tr: "Hollanda", en: "Netherlands" },
  { code: "BE", flag: "BE", tr: "Belçika", en: "Belgium" },
  { code: "CH", flag: "CH", tr: "İsviçre", en: "Switzerland" },
  { code: "AT", flag: "AT", tr: "Avusturya", en: "Austria" },
  { code: "SE", flag: "SE", tr: "İsveç", en: "Sweden" },
  { code: "NO", flag: "NO", tr: "Norveç", en: "Norway" },
  { code: "DK", flag: "DK", tr: "Danimarka", en: "Denmark" },
  { code: "FI", flag: "FI", tr: "Finlandiya", en: "Finland" },
  { code: "PL", flag: "PL", tr: "Polonya", en: "Poland" },
  { code: "PT", flag: "PT", tr: "Portekiz", en: "Portugal" },
  { code: "GR", flag: "GR", tr: "Yunanistan", en: "Greece" },
  { code: "CZ", flag: "CZ", tr: "Çekya", en: "Czechia", aliases: ["cek cumhuriyeti"] },
  { code: "RO", flag: "RO", tr: "Romanya", en: "Romania" },
  { code: "HU", flag: "HU", tr: "Macaristan", en: "Hungary" },
  { code: "AZ", flag: "AZ", tr: "Azerbaycan", en: "Azerbaijan" },
  { code: "UA", flag: "UA", tr: "Ukrayna", en: "Ukraine" },
  { code: "CA", flag: "CA", tr: "Kanada", en: "Canada" },
  { code: "MX", flag: "MX", tr: "Meksika", en: "Mexico" },
  { code: "BR", flag: "BR", tr: "Brezilya", en: "Brazil" },
  { code: "AR", flag: "AR", tr: "Arjantin", en: "Argentina" },
  { code: "CL", flag: "CL", tr: "Şili", en: "Chile" },
  { code: "JP", flag: "JP", tr: "Japonya", en: "Japan" },
  { code: "KR", flag: "KR", tr: "Güney Kore", en: "South Korea", aliases: ["kore"] },
  { code: "CN", flag: "CN", tr: "Çin", en: "China" },
  { code: "IN", flag: "IN", tr: "Hindistan", en: "India" },
  { code: "TW", flag: "TW", tr: "Tayvan", en: "Taiwan" },
  { code: "SG", flag: "SG", tr: "Singapur", en: "Singapore" },
  { code: "ID", flag: "ID", tr: "Endonezya", en: "Indonesia" },
  { code: "SA", flag: "SA", tr: "Suudi Arabistan", en: "Saudi Arabia" },
  {
    code: "AE",
    flag: "AE",
    tr: "Birleşik Arap Emirlikleri",
    en: "United Arab Emirates",
    aliases: ["bae", "uae", "dubai"],
  },
  { code: "EG", flag: "EG", tr: "Mısır", en: "Egypt" },
  { code: "ZA", flag: "ZA", tr: "Güney Afrika", en: "South Africa" },
  { code: "AU", flag: "AU", tr: "Avustralya", en: "Australia" },
  { code: "NZ", flag: "NZ", tr: "Yeni Zelanda", en: "New Zealand" },
];

export function getRegionLabel(
  code: RegionCode,
  lang: SupportedLanguage,
): string {
  const entry = COUNTRY_CATALOG.find((c) => c.code === code);
  if (lang === "tr" && entry) return entry.tr;
  if (lang === "en" && entry) return entry.en;
  const intlCode =
    LANGUAGE_OPTIONS.find((l) => l.code === lang)?.intl ?? "en-US";
  try {
    const dn = new Intl.DisplayNames([intlCode], { type: "region" });
    const formatted = dn.of(code);
    if (formatted && formatted !== code) return formatted;
  } catch {
    // Fallback below
  }
  return entry?.en ?? code;
}

export function normalizeSearchText(raw: string): string {
  return raw
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

type Dictionary = {
  categories: Record<Category, string>;
  searchPlaceholder: Record<Category, string>;
  searchButton: string;
  searching: string;
  suggestionsTitles: string;
  suggestionsPeople: string;
  suggestionsStudios: string;
  filters: string;
  resetFilters: string;
  sortBy: string;
  sortOptions: Record<SortKey, string>;
  genres: string;
  showMore: string;
  showLess: string;
  awards: string;
  releaseYear: string;
  classicEra: string;
  minYear: string;
  maxYear: string;
  minRating: string;
  streaming: string;
  itemsPerLoad: string;
  showAll: string;
  backToShelves: string;
  loadMore: string;
  loading: string;
  preview: string;
  analysisReport: string;
  expandLeft: string;
  collapseRight: string;
  close: string;
  watchTrailer: string;
  closeTrailer: string;
  muteTrailer: string;
  unmuteTrailer: string;
  director: string;
  cast: string;
  developer: string;
  publisher: string;
  runtime: string;
  episodeRuntime: string;
  structure: string;
  ageRating: string;
  budget: string;
  boxOffice: string;
  watchNow: string;
  hltbTitle: string;
  analyzeComments: string;
  readingComments: string;
  scanningStatus: string;
  selectedShelf: string;
  shelvesBtn: string;
  sentimentLabels: {
    positive: string;
    mixed: string;
    negative: string;
    insufficient: string;
  };
  communityVerdict: string;
  sentimentDist: string;
  spoilerFree: string;
  spoilerVault: string;
  showSpoilers: string;
  hideSpoilers: string;
  rewatchDetails: string;
  similarMedia: string;
  helpfulQuestion: string;
  helpfulYes: string;
  helpfulNo: string;
  regionLabel: string;
  searchCountryPlaceholder: string;
  noCountryFound: string;
  disclaimer: string;
  footerTagline: string;
  legalMethodologyTitle: string;
  legalMethodologyBody: string;
  legalAttributionsTitle: string;
  legalIpTitle: string;
  legalIpBody: string;
  copyrightRights: string;
  termsOfUse: string;
  privacyPolicy: string;
  legalNotice: string;
  dataProtection: string;
  noResults: string;
  themeLight: string;
  themeDark: string;
  themeLightLabel: string;
  themeDarkLabel: string;
};

export const UI_TEXT: Record<SupportedLanguage, Dictionary> = {
  tr: {
    categories: { movie: "Film", series: "Dizi", game: "Oyun" },
    searchPlaceholder: {
      movie: "Film, oyuncu veya yönetmen ara…",
      series: "Dizi, oyuncu veya yaratıcı ara…",
      game: "Oyun veya geliştirici stüdyo ara…",
    },
    searchButton: "Ara",
    searching: "Aranıyor",
    suggestionsTitles: "Yapımlar",
    suggestionsPeople: "Oyuncu & Yönetmenler",
    suggestionsStudios: "Oyun Stüdyoları",
    filters: "Filtreler",
    resetFilters: "Tüm filtreleri temizle",
    sortBy: "Sıralama",
    sortOptions: {
      popularity: "Popülerlik",
      rating: "En yüksek puan",
      newest: "En yeni çıkış",
      votes: "En çok oylanan",
    },
    genres: "Türler",
    showMore: "Daha fazla",
    showLess: "Daha az",
    awards: "Büyük ödüller",
    releaseYear: "Çıkış yılı",
    classicEra: "2000 öncesi",
    minYear: "Min",
    maxYear: "Maks",
    minRating: "Minimum puan",
    streaming: "Platform",
    itemsPerLoad: "Her yüklemede afiş",
    showAll: "Tümünü göster",
    backToShelves: "Raflara dön",
    loadMore: "Daha fazla yükle",
    loading: "Yükleniyor…",
    preview: "Önizleme",
    analysisReport: "Analiz Raporu",
    expandLeft: "Önizlemeyi sola genişlet",
    collapseRight: "Görünümü daralt",
    close: "Önizlemeyi kapat",
    watchTrailer: "Fragman",
    closeTrailer: "Fragmanı kapat",
    muteTrailer: "Sesi kapat",
    unmuteTrailer: "Sesi aç",
    director: "Yönetmen / Yaratıcı",
    cast: "Başrol Kadrosu",
    developer: "Geliştirici",
    publisher: "Yayıncı",
    runtime: "Süre",
    episodeRuntime: "Bölüm süresi",
    structure: "Yapı",
    ageRating: "Yaş sınırı",
    budget: "Bütçe",
    boxOffice: "Gişe hasılatı",
    watchNow: "İzleme / Mağaza",
    hltbTitle: "Bitirme süresi (HLTB)",
    analyzeComments: "Topluluk yorumlarını analiz et",
    readingComments: "Yorumlar analiz ediliyor…",
    scanningStatus:
      "Platformlar taranıyor · yorumlar sınıflandırılıyor · özet hazırlanıyor",
    selectedShelf: "Aktif raf",
    shelvesBtn: "Raflar",
    sentimentLabels: {
      positive: "Olumlu",
      mixed: "Karışık",
      negative: "Olumsuz",
      insufficient: "Yetersiz veri",
    },
    communityVerdict: "Topluluk kararı",
    sentimentDist: "Topluluk duygu dağılımı",
    spoilerFree: "Spoiler’sız özet",
    spoilerVault: "Spoiler ve ince detaylar",
    showSpoilers: "Spoiler’lı bölümü göster",
    hideSpoilers: "Spoiler’lı bölümü gizle",
    rewatchDetails: "Fark etmemiş olabileceğin detaylar",
    similarMedia: "Bunu sevdiysen bunlara da şans ver",
    helpfulQuestion: "Bu açıklama faydalı mı?",
    helpfulYes: "Faydalı",
    helpfulNo: "Faydalı değil",
    regionLabel: "Ülke / Bölge",
    searchCountryPlaceholder: "Ülke veya kod ara…",
    noCountryFound: "Eşleşen ülke bulunamadı.",
    disclaimer:
      "Yorumlar kamusal TMDB, Trakt, Steam ve YouTube verilerinden derlenir; yüzdeler tüm kitleyi temsil etmez.",
    footerTagline: "Bağımsız İzleyici ve Oyuncu Yorum Analiz Platformu",
    legalMethodologyTitle: "Analitik Metodoloji ve Sorumluluk Reddi",
    legalMethodologyBody:
      "MediaPulse, kamuya açık izleyici ve oyuncu incelemelerini yalnızca bilgilendirme ve eleştirel derleme amacıyla işler. Gösterilen duygu oranları örneklenen kamusal yorumlara dayanır; bilimsel kamuoyu araştırması veya ticari tavsiye niteliği taşımaz.",
    legalAttributionsTitle: "Lisans ve Veri Sağlayıcı Bildirimleri",
    legalIpTitle: "Fikri Mülkiyet ve Telif Hakları",
    legalIpBody:
      "Sitede yer alan tüm film, dizi ve video oyunu adları, afişler, logolar, ödül işaretleri ve fragmanlar ilgili yapım şirketlerinin ve hak sahiplerinin mülkiyetindedir; 5846 sayılı FSEK ve uluslararası adil kullanım ilkeleri çerçevesinde tanıtım amacıyla sunulmaktadır.",
    copyrightRights: "Tüm hakları saklıdır.",
    termsOfUse: "Kullanım Koşulları",
    privacyPolicy: "Gizlilik ve Çerez Politikası",
    legalNotice: "Telif ve Yasal Bildirim",
    dataProtection: "KVKK Aydınlatma Metni",
    noResults: "Seçili ölçütlere uygun yapım bulunamadı.",
    themeLight: "Aydınlık temaya geç",
    themeDark: "Karanlık temaya geç",
    themeLightLabel: "Açık Mod",
    themeDarkLabel: "Koyu Mod",
  },
  en: {
    categories: { movie: "Movies", series: "Series", game: "Games" },
    searchPlaceholder: {
      movie: "Search films, actors, or directors…",
      series: "Search series, cast, or creators…",
      game: "Search games or developer studios…",
    },
    searchButton: "Search",
    searching: "Searching",
    suggestionsTitles: "Titles",
    suggestionsPeople: "Cast & Directors",
    suggestionsStudios: "Studios",
    filters: "Filters",
    resetFilters: "Reset all filters",
    sortBy: "Sort by",
    sortOptions: {
      popularity: "Popularity",
      rating: "Highest rated",
      newest: "Newest releases",
      votes: "Most voted",
    },
    genres: "Genres",
    showMore: "Show more",
    showLess: "Show less",
    awards: "Major awards",
    releaseYear: "Release year",
    classicEra: "Pre-2000",
    minYear: "Min",
    maxYear: "Max",
    minRating: "Minimum rating",
    streaming: "Streaming",
    itemsPerLoad: "Posters per load",
    showAll: "Show all",
    backToShelves: "Back to shelves",
    loadMore: "Load more",
    loading: "Loading…",
    preview: "Preview",
    analysisReport: "Analysis Report",
    expandLeft: "Önizlemeyi sola genişlet",
    collapseRight: "Collapse view",
    close: "Close preview",
    watchTrailer: "Trailer",
    closeTrailer: "Close trailer",
    muteTrailer: "Mute",
    unmuteTrailer: "Unmute",
    director: "Director / Creator",
    cast: "Top Cast",
    developer: "Developer",
    publisher: "Publisher",
    runtime: "Runtime",
    episodeRuntime: "Episode length",
    structure: "Seasons",
    ageRating: "Age rating",
    budget: "Budget",
    boxOffice: "Box office",
    watchNow: "Where to watch",
    hltbTitle: "Completion time (HLTB)",
    analyzeComments: "Analyze community reviews",
    readingComments: "Analyzing reviews…",
    scanningStatus: "Scanning platforms · classifying comments · summarizing",
    selectedShelf: "Active shelf",
    shelvesBtn: "Shelves",
    sentimentLabels: {
      positive: "Positive",
      mixed: "Mixed",
      negative: "Negative",
      insufficient: "Insufficient",
    },
    communityVerdict: "Community verdict",
    sentimentDist: "Sentiment breakdown",
    spoilerFree: "Spoiler-free summary",
    spoilerVault: "Spoilers & hidden details",
    showSpoilers: "Show spoiler section",
    hideSpoilers: "Hide spoiler section",
    rewatchDetails: "Details you might have missed",
    similarMedia: "If you liked this, try these",
    helpfulQuestion: "Bu açıklama faydalı mı?",
    helpfulYes: "Helpful",
    helpfulNo: "Not helpful",
    regionLabel: "Country / Region",
    searchCountryPlaceholder: "Search country or code…",
    noCountryFound: "No matching country found.",
    disclaimer:
      "Reviews are aggregated from public TMDB, Trakt, Steam, and YouTube feeds and do not statistically represent all audiences.",
    footerTagline: "Independent Audience & Player Review Intelligence Platform",
    legalMethodologyTitle: "Analytical Methodology & Disclaimer",
    legalMethodologyBody:
      "MediaPulse processes publicly available audience and player reviews strictly for informational commentary and editorial synthesis. Sentiment figures reflect sampled public posts rather than a scientific census or commercial endorsement.",
    legalAttributionsTitle: "Third-Party API & Trademark Notices",
    legalIpTitle: "Intellectual Property & Copyright",
    legalIpBody:
      "All motion picture, television, and video game titles, posters, clearlogos, award marks, and trailers remain the property of their respective studios, publishers, and copyright holders under nominative and informational fair use.",
    copyrightRights: "All rights reserved.",
    termsOfUse: "Terms of Use",
    privacyPolicy: "Privacy & Cookie Policy",
    legalNotice: "Copyright & Legal Notice",
    dataProtection: "GDPR Data Notice",
    noResults: "No titles matched the active filters.",
    themeLight: "Switch to light mode",
    themeDark: "Switch to dark mode",
    themeLightLabel: "Light Mode",
    themeDarkLabel: "Dark Mode",
  },
  zh: {
    categories: { movie: "电影", series: "剧集", game: "游戏" },
    searchPlaceholder: {
      movie: "搜索电影、演员或导演…",
      series: "搜索剧集、演员或主创…",
      game: "搜索游戏或开发工作室…",
    },
    searchButton: "搜索",
    searching: "搜索中",
    suggestionsTitles: "作品",
    suggestionsPeople: "演员与导演",
    suggestionsStudios: "游戏工作室",
    filters: "筛选",
    resetFilters: "重置筛选",
    sortBy: "排序方式",
    sortOptions: {
      popularity: "热门程度",
      rating: "最高评分",
      newest: "最新上映",
      votes: "最多评价",
    },
    genres: "类型",
    showMore: "展开更多",
    showLess: "收起",
    awards: "重磅奖项",
    releaseYear: "发行年份",
    classicEra: "2000年前",
    minYear: "最早",
    maxYear: "最晚",
    minRating: "最低评分",
    streaming: "流媒体平台",
    itemsPerLoad: "每次加载海报数",
    showAll: "查看全部",
    backToShelves: "返回片单",
    loadMore: "加载更多",
    loading: "加载中…",
    preview: "预览",
    analysisReport: "深度口碑报告",
    expandLeft: "Önizlemeyi sola genişlet",
    collapseRight: "收起面板",
    close: "关闭预览",
    watchTrailer: "预告片",
    closeTrailer: "关闭预告",
    muteTrailer: "静音",
    unmuteTrailer: "取消静音",
    director: "导演 / 主创",
    cast: "主要演员",
    developer: "开发商",
    publisher: "发行商",
    runtime: "片长",
    episodeRuntime: "单集时长",
    structure: "季数",
    ageRating: "分级",
    budget: "制作预算",
    boxOffice: "全球票房",
    watchNow: "观看与商店",
    hltbTitle: "通关时长 (HLTB)",
    analyzeComments: "分析社区真实评论",
    readingComments: "正在分析评论…",
    scanningStatus: "正在抓取平台评论 · 情绪分类 · 生成总结",
    selectedShelf: "当前片单",
    shelvesBtn: "片单",
    sentimentLabels: {
      positive: "正面好评",
      mixed: "褒贬不一",
      negative: "负面居多",
      insufficient: "样本不足",
    },
    communityVerdict: "社区结论",
    sentimentDist: "评论情绪分布",
    spoilerFree: "无剧透总结",
    spoilerVault: "剧透与细节彩蛋",
    showSpoilers: "展开剧透内容",
    hideSpoilers: "隐藏剧透内容",
    rewatchDetails: "容易忽略的伏笔与细节",
    similarMedia: "喜欢这部作品的观众也推荐",
    helpfulQuestion: "这份分析有帮助吗？",
    helpfulYes: "有帮助",
    helpfulNo: "没帮助",
    regionLabel: "国家 / 地区",
    searchCountryPlaceholder: "搜索国家或代码…",
    noCountryFound: "未找到匹配的国家或地区。",
    disclaimer: "评论整理自 TMDB、Trakt、Steam 和 YouTube 公开数据，不代表全体受众统计。",
    footerTagline: "独立观众与玩家评论分析平台",
    legalMethodologyTitle: "分析方法与免责声明",
    legalMethodologyBody:
      "MediaPulse 仅出于信息参考与评论综述目的整理公开评论数据，情绪占比仅反映抽样公开评论，不构成统计普查或商业建议。",
    legalAttributionsTitle: "第三方数据与商标声明",
    legalIpTitle: "知识产权与版权声明",
    legalIpBody:
      "本站展示的所有影视与游戏名称、海报、标志、奖项标识及预告片均归各自版权方与发行商所有，仅在合理使用范围内作信息展示。",
    copyrightRights: "保留所有权利。",
    termsOfUse: "使用条款",
    privacyPolicy: "隐私与 Cookie 政策",
    legalNotice: "版权与法律声明",
    dataProtection: "数据保护声明",
    noResults: "未找到符合当前筛选条件的作品。",
    themeLight: "切换浅色主题",
    themeDark: "切换深色主题",
    themeLightLabel: "浅色模式",
    themeDarkLabel: "深色模式",
  },
  hi: {
    categories: { movie: "फ़िल्में", series: "सीरीज़", game: "गेम्स" },
    searchPlaceholder: {
      movie: "फ़िल्म, कलाकार या निर्देशक खोजें…",
      series: "सीरीज़ या कलाकार खोजें…",
      game: "गेम या स्टूडियो खोजें…",
    },
    searchButton: "खोजें",
    searching: "खोज जारी",
    suggestionsTitles: "शीर्षक",
    suggestionsPeople: "कलाकार और निर्देशक",
    suggestionsStudios: "गेम स्टूडियो",
    filters: "फ़िल्टर",
    resetFilters: "फ़िल्टर रीसेट करें",
    sortBy: "क्रमबद्ध करें",
    sortOptions: {
      popularity: "लोकप्रियता",
      rating: "सर्वोच्च रेटिंग",
      newest: "नवीनतम रिलीज़",
      votes: "सर्वाधिक वोट",
    },
    genres: "शैलियाँ",
    showMore: "और दिखाएँ",
    showLess: "कम दिखाएँ",
    awards: "प्रमुख पुरस्कार",
    releaseYear: "रिलीज़ वर्ष",
    classicEra: "2000 से पहले",
    minYear: "न्यूनतम",
    maxYear: "अधिकतम",
    minRating: "न्यूनतम रेटिंग",
    streaming: "प्लेटफ़ॉर्म",
    itemsPerLoad: "प्रति लोड पोस्टर",
    showAll: "सभी देखें",
    backToShelves: "शेल्फ़ पर लौटें",
    loadMore: "और लोड करें",
    loading: "लोड हो रहा है…",
    preview: "पूर्वावलोकन",
    analysisReport: "विश्लेषण रिपोर्ट",
    expandLeft: "Önizlemeyi sola genişlet",
    collapseRight: "छोटा करें",
    close: "बंद करें",
    watchTrailer: "ट्रेलर",
    closeTrailer: "ट्रेलर बंद करें",
    muteTrailer: "म्यूट करें",
    unmuteTrailer: "आवाज़ चालू करें",
    director: "निर्देशक / निर्माता",
    cast: "मुख्य कलाकार",
    developer: "डेवलपर",
    publisher: "प्रकाशक",
    runtime: "अवधि",
    episodeRuntime: "एपिसोड समय",
    structure: "सीज़न",
    ageRating: "आयु रेटिंग",
    budget: "बजट",
    boxOffice: "बॉक्स ऑफ़िस",
    watchNow: "कहाँ देखें",
    hltbTitle: "पूरा करने का समय (HLTB)",
    analyzeComments: "समुदाय की समीक्षाओं का विश्लेषण करें",
    readingComments: "समीक्षाएँ पढ़ी जा रही हैं…",
    scanningStatus: "समीक्षाएँ एकत्रित और वर्गीकृत की जा रही हैं",
    selectedShelf: "सक्रिय सूची",
    shelvesBtn: "सूचियाँ",
    sentimentLabels: {
      positive: "सकारात्मक",
      mixed: "मिश्रित",
      negative: "नकारात्मक",
      insufficient: "अपर्याप्त डेटा",
    },
    communityVerdict: "समुदाय का फ़ैसला",
    sentimentDist: "भावना वितरण",
    spoilerFree: "स्पॉइलर-मुक्त सारांश",
    spoilerVault: "स्पॉइलर और बारीकियाँ",
    showSpoilers: "स्पॉइलर दिखाएँ",
    hideSpoilers: "स्पॉइलर छिपाएँ",
    rewatchDetails: "छुपी हुई बारीकियाँ",
    similarMedia: "मिलती-जुलती पसंद",
    helpfulQuestion: "क्या यह विश्लेषण उपयोगी था?",
    helpfulYes: "उपयोगी",
    helpfulNo: "अनुपयोगी",
    regionLabel: "देश / क्षेत्र",
    searchCountryPlaceholder: "देश या कोड खोजें…",
    noCountryFound: "कोई देश नहीं मिला।",
    disclaimer:
      "समीक्षाएँ सार्वजनिक TMDB, Trakt, Steam और YouTube डेटा से संकलित हैं।",
    footerTagline: "स्वतंत्र दर्शक एवं खिलाड़ी समीक्षा विश्लेषण मंच",
    legalMethodologyTitle: "पद्धति और अस्वीकरण",
    legalMethodologyBody:
      "MediaPulse केवल सूचनात्मक विश्लेषण हेतु सार्वजनिक समीक्षाओं का संकलन करता है; ये आँकड़े संपूर्ण दर्शकों का वैज्ञानिक सर्वेक्षण नहीं हैं।",
    legalAttributionsTitle: "तृतीय-पक्ष डेटा एवं ट्रेडमार्क सूचना",
    legalIpTitle: "बौद्धिक संपदा एवं कॉपीराइट",
    legalIpBody:
      "सभी फ़िल्म, सीरीज़ और गेम शीर्षक, पोस्टर, लोगो तथा ट्रेलर उनके संबंधित कॉपीराइट धारकों की संपत्ति हैं।",
    copyrightRights: "सर्वाधिकार सुरक्षित।",
    termsOfUse: "उपयोग की शर्तें",
    privacyPolicy: "गोपनीयता एवं कुकी नीति",
    legalNotice: "कानूनी एवं कॉपीराइट सूचना",
    dataProtection: "डेटा संरक्षण सूचना",
    noResults: "चयनित फ़िल्टर से कोई परिणाम नहीं मिला।",
    themeLight: "लाइट मोड",
    themeDark: "डार्क मोड",
    themeLightLabel: "लाइट मोड",
    themeDarkLabel: "डार्क मोड",
  },
  es: {
    categories: { movie: "Películas", series: "Series", game: "Juegos" },
    searchPlaceholder: {
      movie: "Buscar película, actor o director…",
      series: "Buscar serie, reparto o creador…",
      game: "Buscar juego o estudio…",
    },
    searchButton: "Buscar",
    searching: "Buscando",
    suggestionsTitles: "Títulos",
    suggestionsPeople: "Actores y Directores",
    suggestionsStudios: "Estudios",
    filters: "Filtros",
    resetFilters: "Restablecer filtros",
    sortBy: "Ordenar por",
    sortOptions: {
      popularity: "Popularidad",
      rating: "Mejor valoradas",
      newest: "Más recientes",
      votes: "Más votadas",
    },
    genres: "Géneros",
    showMore: "Ver más",
    showLess: "Ver menos",
    awards: "Grandes premios",
    releaseYear: "Año de estreno",
    classicEra: "Antes de 2000",
    minYear: "Mín",
    maxYear: "Máx",
    minRating: "Nota mínima",
    streaming: "Plataformas",
    itemsPerLoad: "Pósters por carga",
    showAll: "Ver todo",
    backToShelves: "Volver a estanterías",
    loadMore: "Cargar más",
    loading: "Cargando…",
    preview: "Vista previa",
    analysisReport: "Informe de Análisis",
    expandLeft: "Önizlemeyi sola genişlet",
    collapseRight: "Contraer vista",
    close: "Cerrar",
    watchTrailer: "Tráiler",
    closeTrailer: "Cerrar tráiler",
    muteTrailer: "Silenciar",
    unmuteTrailer: "Activar sonido",
    director: "Dirección / Creación",
    cast: "Reparto principal",
    developer: "Desarrollador",
    publisher: "Editor",
    runtime: "Duración",
    episodeRuntime: "Por episodio",
    structure: "Temporadas",
    ageRating: "Clasificación",
    budget: "Presupuesto",
    boxOffice: "Taquilla",
    watchNow: "Dónde ver / Tienda",
    hltbTitle: "Duración del juego (HLTB)",
    analyzeComments: "Analizar opiniones de la comunidad",
    readingComments: "Analizando opiniones…",
    scanningStatus: "Escaneando plataformas · clasificando · resumiendo",
    selectedShelf: "Estantería activa",
    shelvesBtn: "Estanterías",
    sentimentLabels: {
      positive: "Positivo",
      mixed: "Mixto",
      negative: "Negativo",
      insufficient: "Datos insuficientes",
    },
    communityVerdict: "Veredicto de la comunidad",
    sentimentDist: "Distribución de sentimiento",
    spoilerFree: "Resumen sin spoilers",
    spoilerVault: "Spoilers y detalles ocultos",
    showSpoilers: "Mostrar sección con spoilers",
    hideSpoilers: "Ocultar sección con spoilers",
    rewatchDetails: "Detalles que quizá pasaste por alto",
    similarMedia: "Si te gustó esto, prueba también",
    helpfulQuestion: "¿Te resultó útil este resumen?",
    helpfulYes: "Útil",
    helpfulNo: "No es útil",
    regionLabel: "País / Región",
    searchCountryPlaceholder: "Buscar país o código…",
    noCountryFound: "No se encontró ningún país.",
    disclaimer:
      "Las opiniones provienen de datos públicos de TMDB, Trakt, Steam y YouTube.",
    footerTagline: "Plataforma Independiente de Análisis de Reseñas de Audiencia",
    legalMethodologyTitle: "Metodología y Aviso Legal",
    legalMethodologyBody:
      "MediaPulse procesa reseñas públicas únicamente con fines informativos y editoriales; los porcentajes reflejan muestras públicas y no constituyen asesoramiento comercial.",
    legalAttributionsTitle: "Avisos de Marcas y Proveedores de Datos",
    legalIpTitle: "Propiedad Intelectual y Derechos de Autor",
    legalIpBody:
      "Todos los títulos, pósters, logotipos, premios y tráilers pertenecen a sus respectivos estudios, editores y titulares de derechos bajo uso informativo.",
    copyrightRights: "Todos los derechos reservados.",
    termsOfUse: "Términos de Uso",
    privacyPolicy: "Política de Privacidad y Cookies",
    legalNotice: "Aviso de Derechos de Autor",
    dataProtection: "Protección de Datos",
    noResults: "No se encontraron títulos con estos filtros.",
    themeLight: "Modo claro",
    themeDark: "Modo oscuro",
    themeLightLabel: "Modo claro",
    themeDarkLabel: "Modo oscuro",
  },
  ar: {
    categories: { movie: "أفلام", series: "مسلسلات", game: "ألعاب" },
    searchPlaceholder: {
      movie: "ابحث عن فيلم أو ممثل أو مخرج…",
      series: "ابحث عن مسلسل أو ممثل…",
      game: "ابحث عن لعبة أو استوديو تطوير…",
    },
    searchButton: "بحث",
    searching: "جارٍ البحث",
    suggestionsTitles: "الأعمال",
    suggestionsPeople: "الممثلون والمخرجون",
    suggestionsStudios: "الاستوديوهات",
    filters: "الفلاتر",
    resetFilters: "مسح الفلاتر",
    sortBy: "الترتيب حسب",
    sortOptions: {
      popularity: "الأكثر شعبية",
      rating: "الأعلى تقييماً",
      newest: "الأحدث إصداراً",
      votes: "الأكثر تصويتاً",
    },
    genres: "التصنيفات",
    showMore: "عرض المزيد",
    showLess: "عرض أقل",
    awards: "الجوائز الكبرى",
    releaseYear: "سنة الإصدار",
    classicEra: "قبل 2000",
    minYear: "من",
    maxYear: "إلى",
    minRating: "الحد الأدنى للتقييم",
    streaming: "منصات المشاهدة",
    itemsPerLoad: "عدد الملصقات لكل دفعة",
    showAll: "عرض الكل",
    backToShelves: "العودة للأرفف",
    loadMore: "تحميل المزيد",
    loading: "جارٍ التحميل…",
    preview: "معاينة",
    analysisReport: "تقرير التحليل",
    expandLeft: "Önizlemeyi sola genişlet",
    collapseRight: "تصغير العرض",
    close: "إغلاق",
    watchTrailer: "الإعلان",
    closeTrailer: "إغلاق الإعلان",
    muteTrailer: "كتم الصوت",
    unmuteTrailer: "تشغيل الصوت",
    director: "الإخراج / التأليف",
    cast: "أبرز الممثلين",
    developer: "المطور",
    publisher: "الناشر",
    runtime: "المدة",
    episodeRuntime: "مدة الحلقة",
    structure: "المواسم",
    ageRating: "التصنيف العمري",
    budget: "الميزانية",
    boxOffice: "الإيرادات",
    watchNow: "المشاهدة والمتجر",
    hltbTitle: "مدة التختيم (HLTB)",
    analyzeComments: "تحليل آراء الجمهور",
    readingComments: "جارٍ تحليل التعليقات…",
    scanningStatus: "جمع التعليقات · تصنيف المشاعر · كتابة الملخص",
    selectedShelf: "الرف النشط",
    shelvesBtn: "الأرفف",
    sentimentLabels: {
      positive: "إيجابي",
      mixed: "مختلط",
      negative: "سلبي",
      insufficient: "بيانات غير كافية",
    },
    communityVerdict: "قرار الجمهور",
    sentimentDist: "توزيع المشاعر",
    spoilerFree: "ملخص بدون حرق",
    spoilerVault: "تفاصيل القصة والحرق",
    showSpoilers: "إظهار قسم الحرق",
    hideSpoilers: "إخفاء قسم الحرق",
    rewatchDetails: "تفاصيل دقيقة قد تفوتك",
    similarMedia: "أعمال مشابهة قد تعجبك",
    helpfulQuestion: "هل كان هذا الملخص مفيداً؟",
    helpfulYes: "مفيد",
    helpfulNo: "غير مفيد",
    regionLabel: "الدولة / المنطقة",
    searchCountryPlaceholder: "ابحث عن دولة أو رمز…",
    noCountryFound: "لم يتم العثور على دولة مطابقة.",
    disclaimer:
      "تُجمع التعليقات من TMDB وTrakt وSteam وYouTube ولا تمثل إحصائياً جميع المشاهدين.",
    footerTagline: "منصة مستقلة لتحليل مراجعات الجمهور واللاعبين",
    legalMethodologyTitle: "المنهجية وإخلاء المسؤولية",
    legalMethodologyBody:
      "تعالج MediaPulse المراجعات العامة لأغراض إعلامية وتحليلية فقط، ولا تمثل النسب المعروضة إحصاءً شاملاً أو توصية تجارية.",
    legalAttributionsTitle: "إشعارات العلامات التجارية ومزودي البيانات",
    legalIpTitle: "الملكية الفكرية وحقوق النشر",
    legalIpBody:
      "جميع العناوين والملصقات والشعارات والعروض الدعائية مملوكة لأصحاب حقوقها وشركات الإنتاج المعنية وتُعرض للاستخدام الإعلامي.",
    copyrightRights: "جميع الحقوق محفوظة.",
    termsOfUse: "شروط الاستخدام",
    privacyPolicy: "سياسة الخصوصية وملفات الارتباط",
    legalNotice: "الإشعار القانوني وحقوق النشر",
    dataProtection: "إشعار حماية البيانات",
    noResults: "لم يتم العثور على أعمال مطابقة للفلاتر.",
    themeLight: "الوضع الفاتح",
    themeDark: "الوضع الداكن",
    themeLightLabel: "الوضع الفاتح",
    themeDarkLabel: "الوضع الداكن",
  },
};

export const GENRE_NAMES: Record<
  string,
  Record<SupportedLanguage, string>
> = {
  "28": { tr: "Aksiyon", en: "Action", zh: "动作", hi: "एक्शन", es: "Acción", ar: "أكشن" },
  "878": { tr: "Bilim Kurgu", en: "Sci-Fi", zh: "科幻", hi: "साइ-फ़ाई", es: "Ciencia Ficción", ar: "خيال علمي" },
  "18": { tr: "Dram", en: "Drama", zh: "剧情", hi: "ड्रामा", es: "Drama", ar: "دراما" },
  "53": { tr: "Gerilim", en: "Thriller", zh: "惊悚", hi: "थ्रिलर", es: "Suspense", ar: "إثارة" },
  "80": { tr: "Suç", en: "Crime", zh: "犯罪", hi: "क्राइम", es: "Crimen", ar: "جريمة" },
  "35": { tr: "Komedi", en: "Comedy", zh: "喜剧", hi: "कॉमेडी", es: "Comedia", ar: "كوميديا" },
  "27": { tr: "Korku", en: "Horror", zh: "恐怖", hi: "हॉरर", es: "Terror", ar: "رعب" },
  "16": { tr: "Animasyon", en: "Animation", zh: "动画", hi: "एनिमेशन", es: "Animación", ar: "رسوم متحركة" },
  "9648": { tr: "Gizem", en: "Mystery", zh: "悬疑", hi: "रहस्य", es: "Misterio", ar: "غموض" },
  "12": { tr: "Macera", en: "Adventure", zh: "冒险", hi: "एडवेंचर", es: "Aventura", ar: "مغامرة" },
  "14": { tr: "Fantastik", en: "Fantasy", zh: "奇幻", hi: "फ़ैंटेसी", es: "Fantasía", ar: "فانتازيا" },
  "99": { tr: "Belgesel", en: "Documentary", zh: "纪录", hi: "वृत्तचित्र", es: "Documental", ar: "وثائقي" },
  "10749": { tr: "Romantik", en: "Romance", zh: "爱情", hi: "रोमांस", es: "Romance", ar: "رومانسي" },
  "36": { tr: "Tarih", en: "History", zh: "历史", hi: "इतिहास", es: "Historia", ar: "تاريخي" },
  "10752": { tr: "Savaş", en: "War", zh: "战争", hi: "युद्ध", es: "Bélica", ar: "حرب" },
  "10402": { tr: "Müzik", en: "Music", zh: "音乐", hi: "संगीत", es: "Música", ar: "موسيقى" },
  "10751": { tr: "Aile", en: "Family", zh: "家庭", hi: "पारिवारिक", es: "Familia", ar: "عائلي" },
  "37": { tr: "Western", en: "Western", zh: "西部", hi: "वेस्टर्न", es: "Western", ar: "غرب أمريكي" },
  "10765": { tr: "Bilim Kurgu & Fantastik", en: "Sci-Fi & Fantasy", zh: "科幻奇幻", hi: "साइ-फ़ाई व फ़ैंटेसी", es: "Sci-Fi y Fantasía", ar: "خيال علمي وفانتازيا" },
  "10759": { tr: "Aksiyon & Macera", en: "Action & Adventure", zh: "动作冒险", hi: "एक्शन एडवेंचर", es: "Acción y Aventura", ar: "أكشن ومغامرة" },
  "10768": { tr: "Savaş & Politik", en: "War & Politics", zh: "战争政治", hi: "युद्ध व राजनीति", es: "Guerra y Política", ar: "حرب وسياسة" },
  "10762": { tr: "Çocuk", en: "Kids", zh: "儿童", hi: "बच्चों के लिए", es: "Infantil", ar: "أطفال" },
  Action: { tr: "Aksiyon", en: "Action", zh: "动作", hi: "एक्शन", es: "Acción", ar: "أكشن" },
  RPG: { tr: "RYO (RPG)", en: "RPG", zh: "角色扮演", hi: "आरपीजी", es: "RPG", ar: "تقمص أدوار" },
  Strategy: { tr: "Strateji", en: "Strategy", zh: "策略", hi: "रणनीति", es: "Estrategia", ar: "استراتيجية" },
  Adventure: { tr: "Macera", en: "Adventure", zh: "冒险", hi: "एडवेंचर", es: "Aventura", ar: "مغامرة" },
  Indie: { tr: "Bağımsız (Indie)", en: "Indie", zh: "独立", hi: "इंडी", es: "Indie", ar: "مستقلة" },
  Simulation: { tr: "Simülasyon", en: "Simulation", zh: "模拟", hi: "सिमुलेशन", es: "Simulación", ar: "محاكاة" },
  Sports: { tr: "Spor", en: "Sports", zh: "体育", hi: "खेल", es: "Deportes", ar: "رياضة" },
  Racing: { tr: "Yarış", en: "Racing", zh: "竞速", hi: "रेसिंग", es: "Carreras", ar: "سباقات" },
  "Massively Multiplayer": { tr: "Devasa Çok Oyunculu", en: "MMO", zh: "大型多人", hi: "एमएमओ", es: "MMO", ar: "متعددة اللاعبين" },
  Casual: { tr: "Rahat / Günlük", en: "Casual", zh: "休闲", hi: "कैज़ुअल", es: "Casual", ar: "خفيفة" },
  Shooter: { tr: "Nişancı (FPS/TPS)", en: "Shooter", zh: "射击", hi: "शूटर", es: "Disparos", ar: "تصويب" },
  Horror: { tr: "Korku", en: "Horror", zh: "恐怖", hi: "हॉरर", es: "Terror", ar: "رعب" },
  Survival: { tr: "Hayatta Kalma", en: "Survival", zh: "生存", hi: "सर्वाइवल", es: "Supervivencia", ar: "بقاء" },
  Puzzle: { tr: "Bulmaca", en: "Puzzle", zh: "解谜", hi: "पहेली", es: "Puzles", ar: "ألغاز" },
  Platformer: { tr: "Platform", en: "Platformer", zh: "平台跳跃", hi: "प्लेटफ़ॉर्मर", es: "Plataformas", ar: "منصات" },
  Roguelike: { tr: "Roguelike", en: "Roguelike", zh: "肉鸽", hi: "रोगलाइक", es: "Roguelike", ar: "روغلايك" },
  "Open World": { tr: "Açık Dünya", en: "Open World", zh: "开放世界", hi: "ओपन वर्ल्ड", es: "Mundo Abierto", ar: "عالم مفتوح" },
  "Souls-like": { tr: "Souls-benzeri", en: "Souls-like", zh: "魂系", hi: "सोल्स-लाइक", es: "Souls-like", ar: "سولز لايك" },
  Fighting: { tr: "Dövüş", en: "Fighting", zh: "格斗", hi: "फ़ाइटिंग", es: "Lucha", ar: "قتال" },
  Sandbox: { tr: "Sandbox", en: "Sandbox", zh: "沙盒", hi: "सैंडबॉक्स", es: "Sandbox", ar: "عالم حر" },
  Stealth: { tr: "Gizlilik", en: "Stealth", zh: "潜行", hi: "स्टील्थ", es: "Sigilo", ar: "تخفي" },
  "Visual Novel": { tr: "Görsel Roman", en: "Visual Novel", zh: "视觉小说", hi: "विज़ुअल नॉवेल", es: "Novela Visual", ar: "رواية بصرية" },
};

export function genreLabel(id: string, lang: SupportedLanguage): string {
  return GENRE_NAMES[id]?.[lang] ?? GENRE_NAMES[id]?.en ?? id;
}

export function formatFullDate(
  rawDate: string,
  lang: SupportedLanguage,
): string {
  if (!rawDate) return "";
  // Full ISO date YYYY-MM-DD -> Day MonthName Year
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate.trim());
  if (!match) {
    return rawDate.slice(0, 4);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dt.getTime())) return rawDate;
  const intlCode =
    LANGUAGE_OPTIONS.find((l) => l.code === lang)?.intl ?? "tr-TR";
  try {
    return new Intl.DateTimeFormat(intlCode, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(dt);
  } catch {
    return rawDate;
  }
}

export function formatMoneyUSD(amount: number | null | undefined): string {
  if (!amount || amount <= 0) return "";
  if (amount >= 1_000_000_000) {
    return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  }
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `$${Math.round(amount / 1_000)}K`;
  }
  return `$${amount}`;
}

export function formatDuration(
  minutes: number,
  lang: SupportedLanguage = "tr",
): string {
  const hours = Math.floor(minutes / 60);
  const remainder = Math.round(minutes % 60);
  if (lang === "tr") {
    return hours ? `${hours}s ${remainder}dk` : `${remainder}dk`;
  }
  return hours ? `${hours}h ${remainder}m` : `${remainder}m`;
}

export function formatHours(
  hours: number,
  lang: SupportedLanguage = "tr",
): string {
  return formatDuration(Math.round(hours * 60), lang);
}

const AWARD_FULL_NAMES: Record<
  string,
  Record<SupportedLanguage, string>
> = {
  "movie:oscar": {
    tr: "Akademi Ödülleri",
    en: "Academy Awards",
    zh: "奥斯卡金像奖",
    hi: "अकादमी पुरस्कार",
    es: "Premios Óscar",
    ar: "جوائز الأوسكار",
  },
  "movie:cannes": {
    tr: "Cannes Film Festivali",
    en: "Cannes Film Festival",
    zh: "戛纳电影节",
    hi: "कान्स फ़िल्म समारोह",
    es: "Festival de Cannes",
    ar: "مهرجان كان السينمائي",
  },
  "movie:bafta": {
    tr: "BAFTA Film Ödülleri",
    en: "BAFTA Film Awards",
    zh: "英国电影学院奖",
    hi: "बाफ्टा फ़िल्म पुरस्कार",
    es: "Premios BAFTA de Cine",
    ar: "جوائز بافتا للأفلام",
  },
  "movie:golden_globe": {
    tr: "Altın Küre Ödülleri",
    en: "Golden Globe Awards",
    zh: "金球奖",
    hi: "गोल्डन ग्लोब पुरस्कार",
    es: "Premios Globo de Oro",
    ar: "جوائز غولدن غلوب",
  },
  "movie:venice": {
    tr: "Venedik Film Festivali",
    en: "Venice Film Festival",
    zh: "威尼斯电影节",
    hi: "वेनिस फ़िल्म समारोह",
    es: "Festival de Venecia",
    ar: "مهرجان البندقية السينمائي",
  },
  "series:emmy": {
    tr: "Primetime Emmy Ödülleri",
    en: "Primetime Emmy Awards",
    zh: "黄金时段艾美奖",
    hi: "प्राइमटाइम एमी पुरस्कार",
    es: "Premios Primetime Emmy",
    ar: "جوائز إيمي برايم تايم",
  },
  "series:golden_globe": {
    tr: "Altın Küre Ödülleri",
    en: "Golden Globe Awards",
    zh: "金球奖",
    hi: "गोल्डन ग्लोब पुरस्कार",
    es: "Premios Globo de Oro",
    ar: "جوائز غولدن غلوب",
  },
  "series:bafta": {
    tr: "BAFTA Televizyon Ödülleri",
    en: "BAFTA Television Awards",
    zh: "英国学院电视奖",
    hi: "बाफ्टा टेलीविज़न पुरस्कार",
    es: "Premios BAFTA de Televisión",
    ar: "جوائز بافتا للتلفزيون",
  },
  "game:goty": {
    tr: "The Game Awards (Yılın Oyunu)",
    en: "The Game Awards",
    zh: "TGA 年度游戏奖",
    hi: "द गेम अवार्ड्स",
    es: "The Game Awards",
    ar: "جوائز الألعاب العالمية",
  },
  "game:bafta": {
    tr: "BAFTA Oyun Ödülleri",
    en: "BAFTA Games Awards",
    zh: "英国学院游戏奖",
    hi: "बाफ्टा गेम्स पुरस्कार",
    es: "Premios BAFTA de Videojuegos",
    ar: "جوائز بافتا للألعاب",
  },
  "movie:altin_portakal": {
    tr: "Antalya Altın Portakal",
    en: "Antalya Golden Orange",
    zh: "安塔利亚金橙电影节",
    hi: "अंताल्या गोल्डन ऑरेंज",
    es: "Naranja de Oro de Antalya",
    ar: "مهرجان أنطاليا البرتقالة الذهبية",
  },
  "series:altin_kelebek": {
    tr: "Altın Kelebek TV Ödülleri",
    en: "Golden Butterfly TV Awards",
    zh: "金蝴蝶电视奖",
    hi: "गोल्डन बटरफ्लाई टीवी अवार्ड्स",
    es: "Premios Mariposa de Oro",
    ar: "جوائز الفراشة الذهبية",
  },
  "game:kristal_piksel": {
    tr: "Kristal Piksel Ödülleri",
    en: "Crystal Pixel Game Awards",
    zh: "水晶像素游戏奖",
    hi: "क्रिस्टल पिक्सेल अवार्ड्स",
    es: "Premios Crystal Pixel",
    ar: "جوائز كريستال بيكسل للألعاب",
  },
  "movie:berlin": {
    tr: "Berlin Film Festivali (Altın Ayı)",
    en: "Berlin International Film Festival",
    zh: "柏林国际电影节",
    hi: "बर्लिन अंतर्राष्ट्रीय फिल्म महोत्सव",
    es: "Festival Internacional de Berlín",
    ar: "مهرجان برلين السينمائي الدولي",
  },
  "series:berlin": {
    tr: "Berlinale Dizi Seçkisi",
    en: "Berlinale Series",
    zh: "柏林剧集单元",
    hi: "बर्लिनेल सीरीज़",
    es: "Berlinale Series",
    ar: "مسلسلات مهرجان برلين",
  },
  "movie:cesar": {
    tr: "César Ödülleri",
    en: "César Awards",
    zh: "凯撒奖",
    hi: "सीज़र पुरस्कार",
    es: "Premios César",
    ar: "جوائز سيزار",
  },
  "series:cesar": {
    tr: "Fransa TV Ödülleri",
    en: "French TV & Series Awards",
    zh: "法国电视奖",
    hi: "फ़्रेंच टीवी अवार्ड्स",
    es: "Premios TV de Francia",
    ar: "جوائز التلفزيون الفرنسي",
  },
  "movie:goya": {
    tr: "Goya Ödülleri",
    en: "Goya Awards",
    zh: "戈雅奖",
    hi: "गोया पुरस्कार",
    es: "Premios Goya",
    ar: "جوائز غويا",
  },
  "series:goya": {
    tr: "İspanya TV Seçkisi",
    en: "Spanish Series Awards",
    zh: "西班牙剧集奖",
    hi: "स्पैनिश सीरीज़ अवार्ड्स",
    es: "Premios Feroz / TV España",
    ar: "جوائز المسلسلات الإسبانية",
  },
  "movie:japan_academy": {
    tr: "Japonya Akademi Ödülleri",
    en: "Japan Academy Film Prize",
    zh: "日本电影学院奖",
    hi: "जापान अकादमी पुरस्कार",
    es: "Premios de la Academia Japonesa",
    ar: "جوائز الأكاديمية اليابانية",
  },
  "series:japan_academy": {
    tr: "Japonya Dizi Ödülleri",
    en: "Japanese Drama & Anime Awards",
    zh: "日本剧集与动画奖",
    hi: "जापानी ड्रामा अवार्ड्स",
    es: "Premios de Series de Japón",
    ar: "جوائز الدراما اليابانية",
  },
  "game:japan_academy": {
    tr: "Japan Game Awards",
    en: "Japan Game Awards",
    zh: "日本游戏大赏",
    hi: "जापान गेम अवार्ड्स",
    es: "Japan Game Awards",
    ar: "جوائز الألعاب اليابانية",
  },
  "movie:blue_dragon": {
    tr: "Blue Dragon Film Ödülleri",
    en: "Blue Dragon Film Awards",
    zh: "青龙电影奖",
    hi: "ब्लू ड्रैगन फिल्म अवार्ड्स",
    es: "Premios Blue Dragon",
    ar: "جوائز التنين الأزرق",
  },
  "series:blue_dragon": {
    tr: "Blue Dragon Dizi Ödülleri",
    en: "Blue Dragon Series Awards",
    zh: "青龙剧集奖",
    hi: "ब्लू ड्रैगन सीरीज़ अवार्ड्स",
    es: "Premios Blue Dragon Series",
    ar: "جوائز التنين الأزرق للمسلسلات",
  },
  "movie:filmfare": {
    tr: "Filmfare Ödülleri",
    en: "Filmfare Awards",
    zh: "印度电影观众奖",
    hi: "फ़िल्मफ़ेयर पुरस्कार",
    es: "Premios Filmfare",
    ar: "جوائز فيلم فير",
  },
  "series:filmfare": {
    tr: "Filmfare OTT Ödülleri",
    en: "Filmfare OTT Awards",
    zh: "Filmfare OTT 奖",
    hi: "फ़िल्मफ़ेयर ओटीटी पुरस्कार",
    es: "Premios Filmfare OTT",
    ar: "جوائز فيلم فير OTT",
  },
  "game:golden_joystick": {
    tr: "Golden Joystick Ödülleri",
    en: "Golden Joystick Awards",
    zh: "金摇杆奖",
    hi: "गोल्डन जॉयस्टिक अवार्ड्स",
    es: "Golden Joystick Awards",
    ar: "جوائز جولدن جويستيك",
  },
};

export function awardFullLabel(
  category: Category,
  id: string,
  lang: SupportedLanguage,
): string {
  return (
    AWARD_FULL_NAMES[`${category}:${id}`]?.[lang] ??
    AWARD_FULL_NAMES[`${category}:${id}`]?.tr ??
    id
  );
}

export const ANALYSIS_UI_TEXT: Record<
  SupportedLanguage,
  {
    whoShouldWatch: string;
    whoShouldPlay: string;
    whoShouldSkipWatch: string;
    whoShouldSkipPlay: string;
    praisedAspects: string;
    criticizedAspects: string;
    ifYouDislikedWatch: string;
    ifYouDislikedPlay: string;
    ifYouLikedWatch: string;
    ifYouLikedPlay: string;
    basisGeneral: string;
    basisComments: string;
    cachedLabel: string;
    commentsUnit: string;
    insufficientWarning: string;
    stampRecommendedWatch: string;
    stampRecommendedPlay: string;
    stampSkip: string;
    stampMixed: string;
    headlineInsufficient: string;
    headlineWatchMovie: string;
    headlineWatchSeries: string;
    headlinePlayGame: string;
    headlineSkipMovie: string;
    headlineSkipSeries: string;
    headlineSkipGame: string;
    headlineMixedMovie: string;
    headlineMixedSeries: string;
    headlineMixedGame: string;
  }
> = {
  tr: {
    whoShouldWatch: "Kime göre izlenir?",
    whoShouldPlay: "Kime göre oynanır?",
    whoShouldSkipWatch: "Kime göre izlenmez?",
    whoShouldSkipPlay: "Kime göre oynanmaz?",
    praisedAspects: "En çok övülen yönler",
    criticizedAspects: "En çok eleştirilen yönler",
    ifYouDislikedWatch: "Bunları sevmediysen izleme:",
    ifYouDislikedPlay: "Bunları sevmediysen oynama:",
    ifYouLikedWatch: "Bunları sevdiysen izle",
    ifYouLikedPlay: "Bunları sevdiysen oyna",
    basisGeneral: "genel bilgi",
    basisComments: "yorum destekli",
    cachedLabel: "Önbellek",
    commentsUnit: "yorum",
    insufficientWarning:
      "Bu içerik için yeterli yorum bulunamadı; özet sınırlı veriye dayanıyor.",
    stampRecommendedWatch: "ÖNERİLİR · İZLENİR",
    stampRecommendedPlay: "ÖNERİLİR · OYNANIR",
    stampSkip: "MESAFELİ YAKLAŞILMALI",
    stampMixed: "İKİYE BÖLÜNMÜŞ GÖRÜŞ",
    headlineInsufficient:
      "Bu içerik için topluluk yorumu henüz yeterli değil.",
    headlineWatchMovie:
      "Topluluğun büyük kısmı bu filmi izlemeye değer buluyor.",
    headlineWatchSeries:
      "Topluluğun büyük kısmı bu diziyi izlemeye değer buluyor.",
    headlinePlayGame:
      "Topluluğun büyük kısmı bu oyunu oynamaya değer buluyor.",
    headlineSkipMovie:
      "Topluluğun büyük kısmı bu filmi izlemeye değer bulmuyor.",
    headlineSkipSeries:
      "Topluluğun büyük kısmı bu diziyi izlemeye değer bulmuyor.",
    headlineSkipGame:
      "Topluluğun büyük kısmı bu oyunu oynamaya değer bulmuyor.",
    headlineMixedMovie:
      "Topluluk bu filmi izlemeye değer bulmakta ikiye bölünmüş.",
    headlineMixedSeries:
      "Topluluk bu diziyi izlemeye değer bulmakta ikiye bölünmüş.",
    headlineMixedGame:
      "Topluluk bu oyunu oynamaya değer bulmakta ikiye bölünmüş.",
  },
  en: {
    whoShouldWatch: "Who should watch?",
    whoShouldPlay: "Who should play?",
    whoShouldSkipWatch: "Who should skip?",
    whoShouldSkipPlay: "Who should skip?",
    praisedAspects: "Most praised aspects",
    criticizedAspects: "Most criticized aspects",
    ifYouDislikedWatch: "Skip if you disliked:",
    ifYouDislikedPlay: "Skip if you disliked:",
    ifYouLikedWatch: "Watch if you liked",
    ifYouLikedPlay: "Play if you liked",
    basisGeneral: "general info",
    basisComments: "from reviews",
    cachedLabel: "Cached",
    commentsUnit: "reviews",
    insufficientWarning:
      "Not enough reviews were found; this summary is based on limited data.",
    stampRecommendedWatch: "RECOMMENDED",
    stampRecommendedPlay: "RECOMMENDED",
    stampSkip: "APPROACH WITH CAUTION",
    stampMixed: "DIVIDED CONSENSUS",
    headlineInsufficient:
      "Community reviews are not yet sufficient for this title.",
    headlineWatchMovie:
      "Most of the community finds this film worth watching.",
    headlineWatchSeries:
      "Most of the community finds this series worth watching.",
    headlinePlayGame:
      "Most of the community finds this game worth playing.",
    headlineSkipMovie:
      "Most of the community does not find this film worth watching.",
    headlineSkipSeries:
      "Most of the community does not find this series worth watching.",
    headlineSkipGame:
      "Most of the community does not find this game worth playing.",
    headlineMixedMovie:
      "The community is divided on whether this film is worth watching.",
    headlineMixedSeries:
      "The community is divided on whether this series is worth watching.",
    headlineMixedGame:
      "The community is divided on whether this game is worth playing.",
  },
  zh: {
    whoShouldWatch: "适合谁看？",
    whoShouldPlay: "适合谁玩？",
    whoShouldSkipWatch: "谁不适合看？",
    whoShouldSkipPlay: "谁不适合玩？",
    praisedAspects: "最受好评的方面",
    criticizedAspects: "最受批评的方面",
    ifYouDislikedWatch: "如果不喜欢这些就跳过：",
    ifYouDislikedPlay: "如果不喜欢这些就跳过：",
    ifYouLikedWatch: "喜欢这些就看",
    ifYouLikedPlay: "喜欢这些就玩",
    basisGeneral: "常识信息",
    basisComments: "基于评论",
    cachedLabel: "已缓存",
    commentsUnit: "条评论",
    insufficientWarning: "暂未找到足够评论；此摘要基于有限数据。",
    stampRecommendedWatch: "强烈推荐 · 值得观看",
    stampRecommendedPlay: "强烈推荐 · 值得游玩",
    stampSkip: "建议谨慎",
    stampMixed: "评价两极分化",
    headlineInsufficient: "该作品的社区评论尚不充足。",
    headlineWatchMovie: "大多数观众认为这部电影值得一看。",
    headlineWatchSeries: "大多数观众认为这部剧集值得一看。",
    headlinePlayGame: "大多数玩家认为这款游戏值得一玩。",
    headlineSkipMovie: "大多数观众认为这部电影不值得观看。",
    headlineSkipSeries: "大多数观众认为这部剧集不值得观看。",
    headlineSkipGame: "大多数玩家认为这款游戏不值得游玩。",
    headlineMixedMovie: "社区对这部电影是否值得观看意见分歧。",
    headlineMixedSeries: "社区对这部剧集是否值得观看意见分歧。",
    headlineMixedGame: "社区对这款游戏是否值得游玩意见分歧。",
  },
  hi: {
    whoShouldWatch: "किसे देखना चाहिए?",
    whoShouldPlay: "किसे खेलना चाहिए?",
    whoShouldSkipWatch: "किसे छोड़ना चाहिए?",
    whoShouldSkipPlay: "किसे छोड़ना चाहिए?",
    praisedAspects: "सबसे अधिक सराहे गए पहलू",
    criticizedAspects: "सबसे अधिक आलोचना वाले पहलू",
    ifYouDislikedWatch: "अगर ये पसंद नहीं आए तो न देखें:",
    ifYouDislikedPlay: "अगर ये पसंद नहीं आए तो न खेलें:",
    ifYouLikedWatch: "पसंद आए तो देखें",
    ifYouLikedPlay: "पसंद आए तो खेलें",
    basisGeneral: "सामान्य जानकारी",
    basisComments: "समीक्षा आधारित",
    cachedLabel: "कैश्ड",
    commentsUnit: "समीक्षाएं",
    insufficientWarning:
      "पर्याप्त समीक्षाएं नहीं मिलीं; यह सारांश सीमित डेटा पर आधारित है।",
    stampRecommendedWatch: "अनुशंसित · देखने लायक",
    stampRecommendedPlay: "अनुशंसित · खेलने लायक",
    stampSkip: "सावधानी से देखें",
    stampMixed: "मिली-जुली राय",
    headlineInsufficient: "इस शीर्षक के लिए सामुदायिक समीक्षाएं पर्याप्त नहीं हैं।",
    headlineWatchMovie: "अधिकांश दर्शक इस फ़िल्म को देखने लायक मानते हैं।",
    headlineWatchSeries: "अधिकांश दर्शक इस सीरीज़ को देखने लायक मानते हैं।",
    headlinePlayGame: "अधिकांश खिलाड़ी इस गेम को खेलने लायक मानते हैं।",
    headlineSkipMovie: "अधिकांश दर्शक इस फ़िल्म को देखने लायक नहीं मानते।",
    headlineSkipSeries: "अधिकांश दर्शक इस सीरीज़ को देखने लायक नहीं मानते।",
    headlineSkipGame: "अधिकांश खिलाड़ी इस गेम को खेलने लायक नहीं मानते।",
    headlineMixedMovie: "इस फ़िल्म को देखने को लेकर समुदाय की राय बंटी हुई है।",
    headlineMixedSeries: "इस सीरीज़ को देखने को लेकर समुदाय की राय बंटी हुई है।",
    headlineMixedGame: "इस गेम को खेलने को लेकर समुदाय की राय बंटी हुई है।",
  },
  es: {
    whoShouldWatch: "¿Quién debería verla?",
    whoShouldPlay: "¿Quién debería jugarlo?",
    whoShouldSkipWatch: "¿Quién debería evitarla?",
    whoShouldSkipPlay: "¿Quién debería evitarlo?",
    praisedAspects: "Aspectos más elogiados",
    criticizedAspects: "Aspectos más criticados",
    ifYouDislikedWatch: "Evítala si no te gustó:",
    ifYouDislikedPlay: "Evítalo si no te gustó:",
    ifYouLikedWatch: "Mírala si te gustó",
    ifYouLikedPlay: "Juégalo si te gustó",
    basisGeneral: "info general",
    basisComments: "de reseñas",
    cachedLabel: "En caché",
    commentsUnit: "reseñas",
    insufficientWarning:
      "No se encontraron suficientes reseñas; este resumen se basa en datos limitados.",
    stampRecommendedWatch: "RECOMENDADA",
    stampRecommendedPlay: "RECOMENDADO",
    stampSkip: "CON CAUTELA",
    stampMixed: "OPINIÓN DIVIDIDA",
    headlineInsufficient:
      "Aún no hay suficientes reseñas de la comunidad para este título.",
    headlineWatchMovie:
      "La mayoría de la comunidad considera que vale la pena ver esta película.",
    headlineWatchSeries:
      "La mayoría de la comunidad considera que vale la pena ver esta serie.",
    headlinePlayGame:
      "La mayoría de la comunidad considera que vale la pena jugar este juego.",
    headlineSkipMovie:
      "La mayoría de la comunidad no considera que valga la pena ver esta película.",
    headlineSkipSeries:
      "La mayoría de la comunidad no considera que valga la pena ver esta serie.",
    headlineSkipGame:
      "La mayoría de la comunidad no considera que valga la pena jugar este juego.",
    headlineMixedMovie:
      "La comunidad está dividida sobre si vale la pena ver esta película.",
    headlineMixedSeries:
      "La comunidad está dividida sobre si vale la pena ver esta serie.",
    headlineMixedGame:
      "La comunidad está dividida sobre si vale la pena jugar este juego.",
  },
  ar: {
    whoShouldWatch: "لمن يُنصح بالمشاهدة؟",
    whoShouldPlay: "لمن يُنصح باللعب؟",
    whoShouldSkipWatch: "لمن لا يُنصح بالمشاهدة؟",
    whoShouldSkipPlay: "لمن لا يُنصح باللعب؟",
    praisedAspects: "أكثر الجوانب إشادة",
    criticizedAspects: "أكثر الجوانب انتقادًا",
    ifYouDislikedWatch: "تجنبه إذا لم يعجبك:",
    ifYouDislikedPlay: "تجنبها إذا لم تعجبك:",
    ifYouLikedWatch: "شاهده إذا أعجبك",
    ifYouLikedPlay: "العبها إذا أعجبتك",
    basisGeneral: "معلومات عامة",
    basisComments: "من المراجعات",
    cachedLabel: "مخزن مؤقتًا",
    commentsUnit: "مراجعة",
    insufficientWarning:
      "لم يتم العثور على مراجعات كافية؛ يعتمد هذا الملخص على بيانات محدودة.",
    stampRecommendedWatch: "موصى به",
    stampRecommendedPlay: "موصى بها",
    stampSkip: "يُنصح بالحذر",
    stampMixed: "آراء منقسمة",
    headlineInsufficient: "مراجعات المجتمع غير كافية لهذا العمل بعد.",
    headlineWatchMovie: "يرى معظم الجمهور أن هذا الفيلم يستحق المشاهدة.",
    headlineWatchSeries: "يرى معظم الجمهور أن هذا المسلسل يستحق المشاهدة.",
    headlinePlayGame: "يرى معظم اللاعبين أن هذه اللعبة تستحق التجربة.",
    headlineSkipMovie: "لا يرى معظم الجمهور أن هذا الفيلم يستحق المشاهدة.",
    headlineSkipSeries: "لا يرى معظم الجمهور أن هذا المسلسل يستحق المشاهدة.",
    headlineSkipGame: "لا يرى معظم اللاعبين أن هذه اللعبة تستحق التجربة.",
    headlineMixedMovie: "الجمهور منقسم حول ما إذا كان هذا الفيلم يستحق المشاهدة.",
    headlineMixedSeries: "الجمهور منقسم حول ما إذا كان هذا المسلسل يستحق المشاهدة.",
    headlineMixedGame: "اللاعبون منقسمون حول ما إذا كانت هذه اللعبة تستحق التجربة.",
  },
};

/** Conversational, non-technical rotating sentences shown with spinning cog during review analysis */
export const ANALYSIS_STORY_PHRASES: Record<
  SupportedLanguage,
  Record<Category, string[]>
> = {
  tr: {
    movie: [
      "İzleyicilerin ilk izlenimlerine göz atılıyor…",
      "Farklı ülkelerdeki sinemasever yorumları bir araya getiriliyor…",
      "En çok konuşulan sahneler ve oyunculuklar not ediliyor…",
      "Beğeniler ile eleştirilerin nerede ayrıştığına bakılıyor…",
      "Sürprizi bozacak yorumlar güvenli bölmeye ayrılıyor…",
      "Bu filmin kimlere hitap edeceği netleştiriliyor…",
      "Son dokunuşlar yapılıyor, özet birazdan hazır…",
    ],
    series: [
      "İzleyicilerin sezonlar hakkındaki yorumlarına göz atılıyor…",
      "Bölüm temposu ve hikâye akışı üzerine görüşler derleniyor…",
      "Karakter gelişimleri hakkında öne çıkan yorumlar seçiliyor…",
      "Övgü alan ve tartışma yaratan noktalar dengeleniyor…",
      "Hikâyenin sürprizlerini ele veren kısımlar gizleniyor…",
      "Dizinin hangi izleyici kitlesine uygun olduğu belirleniyor…",
      "Neredeyse bitti, topluluk özeti toparlanıyor…",
    ],
    game: [
      "Oyuncuların ilk saat deneyimlerine göz atılıyor…",
      "Oynanış hissi, atmosfer ve hikâye yorumları taranıyor…",
      "Uzun süre oynayanların öne çıkardığı detaylar toplanıyor…",
      "Beğenilen mekanikler ile eleştirilen kısımlar ayrıştırılıyor…",
      "Hikâye sürprizlerini içeren yorumlar ayrı kasaya alınıyor…",
      "Hangi oyuncu profilinin keyif alacağı netleştiriliyor…",
      "Son kontroller yapılıyor, özet hemen geliyor…",
    ],
  },
  en: {
    movie: [
      "Reading first impressions from moviegoers…",
      "Gathering audience reactions across cinema communities…",
      "Highlighting standout performances and memorable moments…",
      "Weighing what viewers loved against common critiques…",
      "Tucking plot spoilers safely behind the vault…",
      "Figuring out which viewers will enjoy this film most…",
      "Putting the finishing touches on your summary…",
    ],
    series: [
      "Checking how viewers felt across the seasons…",
      "Gathering thoughts on pacing, writing, and cast chemistry…",
      "Spotting the moments fans keep talking about…",
      "Balancing high praise with recurring criticisms…",
      "Keeping major plot twists safely hidden…",
      "Matching the show to the right audience taste…",
      "Almost ready—wrapping up the community verdict…",
    ],
    game: [
      "Looking through players’ hands-on impressions…",
      "Checking feedback on gameplay feel, world, and story…",
      "Noting what veterans loved after dozens of hours…",
      "Separating praised mechanics from common frustrations…",
      "Locking story spoilers inside the vault…",
      "Identifying who will have the best time playing…",
      "Nearly done—polishing the player consensus…",
    ],
  },
  zh: {
    movie: [
      "正在浏览观众的第一印象…",
      "正在汇总影迷社区的真实评价…",
      "正在提炼最受热议的表演与片段…",
      "正在对比好评亮点与常见槽点…",
      "正在将剧透内容安全隔离…",
      "正在总结适合哪类观众观看…",
      "即将完成，正在整理口碑摘要…",
    ],
    series: [
      "正在查看观众对整季节奏的评价…",
      "正在收集关于剧情与角色表现的讨论…",
      "正在归纳好评点与争议点…",
      "正在隐藏涉及关键反转的剧透…",
      "马上就好，正在生成观众口碑结论…",
    ],
    game: [
      "正在浏览玩家的上手体验…",
      "正在整理关于玩法手感与剧情的反馈…",
      "正在区分核心亮点与常见批评…",
      "正在隔离关键剧情剧透…",
      "即将完成，正在汇总玩家共识…",
    ],
  },
  hi: {
    movie: [
      "दर्शकों की पहली प्रतिक्रियाएँ पढ़ी जा रही हैं…",
      "विभिन्न मंचों से दर्शकों की राय एकत्र की जा रही है…",
      "पसंद किए गए दृश्यों और अभिनय को चुना जा रहा है…",
      "प्रशंसा और आलोचना के मुख्य बिंदुओं की तुलना हो रही है…",
      "कहानी के रहस्यों को स्पॉइलर बॉक्स में सुरक्षित रखा जा रहा है…",
      "बस कुछ ही पल, सारांश तैयार हो रहा है…",
    ],
    series: [
      "सीज़न और कहानी की गति पर दर्शकों की राय देखी जा रही है…",
      "सराहना और आलोचना के बिंदुओं को अलग किया जा रहा है…",
      "स्पॉइलर वाली बातों को सुरक्षित रूप से छिपाया जा रहा है…",
      "लगभग तैयार है, समुदाय का निष्कर्ष लिखा जा रहा है…",
    ],
    game: [
      "खिलाड़ियों के शुरुआती अनुभव पढ़े जा रहे हैं…",
      "गेमप्ले, माहौल और कहानी पर राय जोड़ी जा रही है…",
      "स्पॉइलर को अलग सुरक्षित हिस्से में रखा जा रहा है…",
      "बस तैयार होने वाला है…",
    ],
  },
  es: {
    movie: [
      "Revisando las primeras impresiones del público…",
      "Reuniendo opiniones de distintas comunidades de cine…",
      "Destacando las actuaciones y escenas más comentadas…",
      "Contrastando los elogios con las críticas habituales…",
      "Guardando los spoilers de la trama bajo llave…",
      "Últimos retoques, el resumen estará listo enseguida…",
    ],
    series: [
      "Leyendo qué opina la audiencia sobre las temporadas…",
      "Analizando comentarios sobre el ritmo y los personajes…",
      "Ocultando giros importantes para evitar spoilers…",
      "Casi listo, preparando el veredicto de la comunidad…",
    ],
    game: [
      "Revisando la experiencia de los jugadores…",
      "Recopilando impresiones sobre jugabilidad e historia…",
      "Separando los puntos fuertes de las quejas frecuentes…",
      "A punto de terminar el resumen de la comunidad…",
    ],
  },
  ar: {
    movie: [
      "نستعرض الانطباعات الأولى للمشاهدين…",
      "نجمع آراء الجمهور من مختلف مجتمعات السينما…",
      "نبرز أكثر المشاهد والأداءات التي نالت الإعجاب…",
      "نقارن بين نقاط الإشادة وأبرز الانتقادات…",
      "نعزل تفاصيل القصة الحساسة لمنع الحرق…",
      "لمسات أخيرة ويكون الملخص جاهزاً…",
    ],
    series: [
      "نتابع آراء المشاهدين حول المواسم وإيقاع الأحداث…",
      "نوازن بين الإشادات والملاحظات المتكررة…",
      "نخفي المفاجآت الدرامية بعيداً عن الحرق…",
      "أوشكنا على الانتهاء من إعداد خلاصة الجمهور…",
    ],
    game: [
      "نطّلع على تجارب اللاعبين وانطباعاتهم…",
      "نجمع الملاحظات حول أسلوب اللعب والأجواء والقصة…",
      "نضع اللمسات الأخيرة على خلاصة اللاعبين…",
    ],
  },
};

export const DETAIL_LABELS: Record<
  SupportedLanguage,
  {
    detailPageTitle: string;
    showAllCast: string;
    showLessCast: string;
    writers: string;
    composer: string;
    cinematography: string;
    studios: string;
    originCountry: string;
    spokenLanguages: string;
    collection: string;
    status: string;
    network: string;
    nextEpisode: string;
    keywords: string;
    gameFeatures: string;
    storePrice: string;
    platforms: string;
    votesCount: string;
    productionDossier: string;
    communityIntelligence: string;
    communityPendingHint: string;
    retry: string;
    backHome: string;
  }
> = {
  tr: {
    detailPageTitle: "Yapım Detayı ve Topluluk Raporu",
    showAllCast: "Tamamını göster",
    showLessCast: "Daralt",
    writers: "Senaryo",
    composer: "Müzik",
    cinematography: "Görüntü Yönetmeni",
    studios: "Yapım Stüdyoları",
    originCountry: "Yapım Ülkesi",
    spokenLanguages: "Konuşulan Diller",
    collection: "Film Serisi",
    status: "Yayın Durumu",
    network: "Yayıncı Kanal",
    nextEpisode: "Yeni Bölüm",
    keywords: "Öne Çıkan Temalar",
    gameFeatures: "Oyun Özellikleri",
    storePrice: "Mağaza Fiyatı",
    platforms: "Desteklenen Sistemler",
    votesCount: "oy",
    productionDossier: "Yapım Künyesi ve Teknik Bilgiler",
    communityIntelligence: "Topluluk Yorum Sentezi",
    communityPendingHint: "İzleyici yorumlarından derlenen kapsamlı analiz raporu",
    retry: "Tekrar dene",
    backHome: "Ana vitrine dön",
  },
  en: {
    detailPageTitle: "Title Dossier & Community Report",
    showAllCast: "Show all",
    showLessCast: "Show less",
    writers: "Screenplay / Writers",
    composer: "Original Music",
    cinematography: "Cinematography",
    studios: "Production Studios",
    originCountry: "Country of Origin",
    spokenLanguages: "Spoken Languages",
    collection: "Collection",
    status: "Release Status",
    network: "Network",
    nextEpisode: "Next Episode",
    keywords: "Themes & Keywords",
    gameFeatures: "Game Features",
    storePrice: "Store Price",
    platforms: "Platforms",
    votesCount: "votes",
    productionDossier: "Production Credits & Key Figures",
    communityIntelligence: "Community Review Intelligence",
    communityPendingHint: "Editorial synthesis distilled from public audience reviews",
    retry: "Try again",
    backHome: "Back to catalog",
  },
  zh: {
    detailPageTitle: "作品详情与口碑报告",
    showAllCast: "查看全部",
    showLessCast: "收起",
    writers: "编剧",
    composer: "原创音乐",
    cinematography: "摄影指导",
    studios: "出品公司",
    originCountry: "制片地区",
    spokenLanguages: "对白语言",
    collection: "所属系列",
    status: "发行状态",
    network: "播出平台",
    nextEpisode: "下集播出",
    keywords: "主题标签",
    gameFeatures: "游戏特性",
    storePrice: "商店价格",
    platforms: "支持平台",
    votesCount: "人评价",
    productionDossier: "制作档案与核心数据",
    communityIntelligence: "社区口碑深度解析",
    communityPendingHint: "基于公开观众与玩家评论提炼的口碑报告",
    retry: "重试",
    backHome: "返回首页",
  },
  hi: {
    detailPageTitle: "शीर्षक विवरण और समुदाय रिपोर्ट",
    showAllCast: "सभी दिखाएँ",
    showLessCast: "कम करें",
    writers: "पटकथा",
    composer: "संगीत",
    cinematography: "छायांकन",
    studios: "निर्माण स्टूडियो",
    originCountry: "निर्माण देश",
    spokenLanguages: "भाषाएँ",
    collection: "श्रृंखला",
    status: "स्थिति",
    network: "नेटवर्क",
    nextEpisode: "अगला एपिसोड",
    keywords: "प्रमुख विषय",
    gameFeatures: "गेम विशेषताएँ",
    storePrice: "कीमत",
    platforms: "प्लेटफ़ॉर्म",
    votesCount: "वोट",
    productionDossier: "निर्माण विवरण और आँकड़े",
    communityIntelligence: "समुदाय समीक्षा विश्लेषण",
    communityPendingHint: "सार्वजनिक समीक्षाओं से तैयार विस्तृत रिपोर्ट",
    retry: "पुनः प्रयास करें",
    backHome: "मुख्य पृष्ठ पर लौटें",
  },
  es: {
    detailPageTitle: "Ficha Técnica e Informe de Comunidad",
    showAllCast: "Ver todo el reparto",
    showLessCast: "Mostrar menos",
    writers: "Guion",
    composer: "Música original",
    cinematography: "Fotografía",
    studios: "Productoras",
    originCountry: "País de origen",
    spokenLanguages: "Idiomas",
    collection: "Colección",
    status: "Estado",
    network: "Cadena",
    nextEpisode: "Próximo episodio",
    keywords: "Temas clave",
    gameFeatures: "Características",
    storePrice: "Precio",
    platforms: "Plataformas",
    votesCount: "votos",
    productionDossier: "Ficha de Producción y Datos",
    communityIntelligence: "Síntesis de Opiniones de la Comunidad",
    communityPendingHint: "Análisis editorial elaborado a partir de reseñas públicas",
    retry: "Reintentar",
    backHome: "Volver al inicio",
  },
  ar: {
    detailPageTitle: "بطاقة العمل وتقرير الجمهور",
    showAllCast: "عرض الكل",
    showLessCast: "طي القائمة",
    writers: "السيناريو",
    composer: "الموسيقى التصويرية",
    cinematography: "التصوير السينمائي",
    studios: "شركات الإنتاج",
    originCountry: "بلد الإنتاج",
    spokenLanguages: "اللغات",
    collection: "السلسلة",
    status: "الحالة",
    network: "شبكة العرض",
    nextEpisode: "الحلقة القادمة",
    keywords: "المواضيع البارزة",
    gameFeatures: "مزايا اللعبة",
    storePrice: "السعر",
    platforms: "المنصات",
    votesCount: "صوت",
    productionDossier: "بيانات الإنتاج والأرقام",
    communityIntelligence: "خلاصة تقييمات الجمهور",
    communityPendingHint: "تحليل شامل مستخلص من المراجعات العامة",
    retry: "إعادة المحاولة",
    backHome: "العودة للرئيسية",
  },
};
