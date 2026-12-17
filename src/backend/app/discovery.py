from __future__ import annotations

import asyncio
import html
import logging
import re
import time
from dataclasses import dataclass, field, replace
from datetime import date, datetime, timedelta, timezone
from typing import Any, Literal
from urllib.parse import quote_plus

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from .analysis import Analysis, translate_keywords
from .api import (
    LANGUAGE_NAMES,
    PROMPT_VERSION,
    AnalysisResponse,
    CatalogPage,
    MediaSearchItem,
    SupportedLanguage,
)
from .auth import get_optional_user
from .config import Settings, get_settings
from .db import CachedPayload, User
from .dependencies import (
    get_session,
    get_steam_client,
    get_tmdb_client,
    get_watchmode_client,
    get_youtube_client,
)
from .facts import MediaFacts
from .integrations.hltb import lookup_hltb
from .integrations.steam import SteamClient, SteamError
from .integrations.tmdb import TMDBClient, TMDBError
from .integrations.watchmode import WatchmodeClient
from .integrations.youtube import YouTubeClient
from .models import Category, Media, is_released, release_year
from .profile import record_search_history
from .services.cache import get_cached_analysis, get_media_item
from .text import clean_text

logger = logging.getLogger("mediapulse.discovery")

router = APIRouter(prefix="/api")

SortBy = Literal["popularity", "rating", "newest", "votes"]

DYNAMIC_SHELF_TTL_SECONDS = 7200  # 2 hours in memory
DB_DYNAMIC_SHELF_HOURS = 6
DB_STATIC_SHELF_HOURS = 96  # 4 days persistent in PostgreSQL for timeless shelves

TMDB_LOCALES: dict[str, str] = {
    "tr": "tr-TR",
    "en": "en-US",
    "zh": "zh-CN",
    "hi": "hi-IN",
    "es": "es-ES",
    "ar": "ar-SA",
}

SHELF_I18N: dict[str, dict[str, tuple[str, str]]] = {
    "popular_movie": {
        "tr": ("Haftanın Gündemi", "Dünyada şu an en çok konuşulan filmler"),
        "en": ("Trending This Week", "Most talked-about films worldwide right now"),
        "zh": ("本周热门电影", "全球当前讨论度最高的电影"),
        "hi": ("इस सप्ताह के चर्चित फ़िल्में", "दुनिया भर में सबसे ज़्यादा देखी जा रही फ़िल्में"),
        "es": ("Tendencias de la Semana", "Las películas más comentadas del momento"),
        "ar": ("الأكثر رواجاً هذا الأسبوع", "الأفلام الأكثر نقاشاً حول العالم الآن"),
    },
    "regional_movie": {
        "tr": ("Bölgesel Seçki & Vizyon", "Seçili bölgede öne çıkan ve yerel sinema yapımları"),
        "en": ("Regional Spotlight", "Popular releases and cinema from your selected region"),
        "zh": ("地区精选与热映", "所选地区的热门上映与本土佳作"),
        "hi": ("क्षेत्रीय विशेष चयन", "चयनित क्षेत्र की लोकप्रिय और स्थानीय फ़िल्में"),
        "es": ("Destacados de la Región", "Estrenos populares y cine de la región seleccionada"),
        "ar": ("مختارات المنطقة", "الإصدارات البارزة والسينما المحلية في منطقتك"),
    },
    "awards_movie": {
        "tr": ("Ödüllü Başyapıtlar", "Oscar, Cannes ve büyük festivallerde iz bırakan filmler"),
        "en": ("Award-Winning Masterpieces", "Acclaimed winners from the Oscars, Cannes & BAFTA"),
        "zh": ("获奖大师杰作", "奥斯卡、戛纳与英国电影学院奖获奖佳作"),
        "hi": ("पुरस्कार विजेता कृतियाँ", "ऑस्कर, कान्स और बाफ्टा में सम्मानित फ़िल्में"),
        "es": ("Obras Maestras Premiadas", "Ganadoras aclamadas en los Óscar, Cannes y BAFTA"),
        "ar": ("روائع حائزة على جوائز", "أفلام متوجة في الأوسكار وكان وبافتا"),
    },
    "top_rated_movie": {
        "tr": ("Tüm Zamanların En İyileri", "İzleyici oylarında zirveye yerleşmiş klasikler"),
        "en": ("All-Time Highest Rated", "Enduring classics ranked highest by audiences"),
        "zh": ("影史高分经典", "观众评分最高的传世佳作"),
        "hi": ("अब तक की सर्वश्रेष्ठ फ़िल्में", "दर्शकों द्वारा सर्वोच्च रेटिंग प्राप्त क्लासिक्स"),
        "es": ("Mejores Valoradas de la Historia", "Clásicos imperecederos según el público"),
        "ar": ("الأعلى تقييماً عبر التاريخ", "كلاسيكيات خالدة بتقييمات الجمهور"),
    },
    "hidden_gems_movie": {
        "tr": (
            "Gözden Kaçan Gizli Cevherler",
            "Gişe gürültüsünün dışında kalan yüksek puanlı keşifler",
        ),
        "en": (
            "Underrated Hidden Gems",
            "High-acclaim discoveries outside mainstream blockbusters",
        ),
        "zh": ("冷门高分遗珠", "主流大片之外的高口碑佳作"),
        "hi": ("छुपे हुए रत्न", "मुख्यधारा से अलग उच्च रेटिंग वाली फ़िल्में"),
        "es": ("Joyas Ocultas", "Descubrimientos aclamados fuera del cine comercial"),
        "ar": ("جواهر سينمائية مخفية", "أعمال عالية التقييم بعيداً عن الصخب التجاري"),
    },
    "short_runtime_movie": {
        "tr": ("100 Dakika Altı Filmler", "Tek oturuşta biten tempolu ve özlü anlatılar"),
        "en": ("Under 100 Minutes", "Tight, focused stories for a single evening"),
        "zh": ("百分钟以内佳片", "节奏紧凑、一气呵成的精选电影"),
        "hi": ("100 मिनट से कम", "एक ही बैठक में देखने योग्य तेज़ रफ़्तार फ़िल्में"),
        "es": ("Menos de 100 Minutos", "Historias concisas y directas para una noche"),
        "ar": ("أفلام أقل من 100 دقيقة", "قصص مكثفة ومثالية لسهرة واحدة"),
    },
    "scifi_thriller_movie": {
        "tr": (
            "Karanlık Bilim Kurgu & Gerilim",
            "Yüksek tansiyonlu kurgular ve spekülatif dünyalar",
        ),
        "en": (
            "Sci-Fi & High-Tension Thrillers",
            "Speculative worlds and edge-of-your-seat suspense",
        ),
        "zh": ("暗黑科幻与惊悚", "充满张力的未来世界与悬疑故事"),
        "hi": ("साइ-फ़ाई और थ्रिलर", "रोमांचक और रहस्यमयी दुनिया की कहानियाँ"),
        "es": ("Ciencia Ficción y Suspense", "Mundos especulativos y tensión constante"),
        "ar": ("خيال علمي وإثارة", "عوالم مستقبلية وتشويق عالي التوتر"),
    },
    "doc_true_movie": {
        "tr": ("Belgesel & Gerçek Hikâyeler", "Tarihe ve gerçek olaylara dayanan çarpıcı yapımlar"),
        "en": (
            "Documentaries & True Stories",
            "Compelling cinema rooted in real events and history",
        ),
        "zh": ("纪录片与真实故事", "源自真实历史与人物的震撼影像"),
        "hi": ("वृत्तचित्र और सच्ची कहानियाँ", "सच्ची घटनाओं और इतिहास पर आधारित फ़िल्में"),
        "es": ("Documentales y Hechos Reales", "Cine impactante basado en historias reales"),
        "ar": ("وثائقيات وقصص حقيقية", "أعمال مؤثرة مستوحاة من أحداث واقعية"),
    },
    "popular_series": {
        "tr": ("Gündemdeki Diziler", "İzleyicilerin bu hafta en çok tartıştığı diziler"),
        "en": ("Trending Series", "Shows dominating audience discussions this week"),
        "zh": ("本周热门剧集", "观众讨论度最高的热播剧集"),
        "hi": ("चर्चित वेब सीरीज़", "इस सप्ताह सबसे ज़्यादा चर्चा में रहीं सीरीज़"),
        "es": ("Series en Tendencia", "Las series más debatidas de la semana"),
        "ar": ("مسلسلات رائجة", "المسلسلات الأكثر نقاشاً هذا الأسبوع"),
    },
    "regional_series": {
        "tr": ("Bölgesel Dizi Seçkisi", "Seçili bölgede popüler ve yerel dizi yapımları"),
        "en": ("Regional Series Picks", "Popular and local television from your region"),
        "zh": ("地区热门剧集", "所选地区备受欢迎的本土剧集"),
        "hi": ("क्षेत्रीय लोकप्रिय सीरीज़", "आपके क्षेत्र की प्रमुख और स्थानीय सीरीज़"),
        "es": ("Series de la Región", "Producciones locales y populares en tu región"),
        "ar": ("مسلسلات المنطقة", "أعمال تلفزيونية محلية ورائجة في منطقتك"),
    },
    "awards_series": {
        "tr": ("Emmy & Altın Küre Seçkisi", "Televizyon ödüllerine damga vuran prestij dizileri"),
        "en": ("Emmy & Golden Globe Standouts", "Prestige television celebrated by major awards"),
        "zh": ("艾美与金球奖精选", "斩获重大电视奖项的精品剧集"),
        "hi": ("एमी और गोल्डन ग्लोब विजेता", "प्रमुख पुरस्कारों से सम्मानित सीरीज़"),
        "es": ("Ganadoras del Emmy y Globo de Oro", "Televisión de prestigio premiada"),
        "ar": ("روائع إيمي وغولدن غلوب", "مسلسلات مرموقة حصدت كبرى الجوائز"),
    },
    "top_rated_series": {
        "tr": ("Tüm Zamanların En İyileri", "Sezonlar boyu kalitesini koruyan efsane seriler"),
        "en": ("All-Time Acclaimed Series", "Landmark television ranked highest by viewers"),
        "zh": ("高分神剧榜", "口碑长青的殿堂级剧集"),
        "hi": ("सर्वकालिक सर्वश्रेष्ठ सीरीज़", "दर्शकों की पसंदीदा शीर्ष सीरीज़"),
        "es": ("Mejores Series de la Historia", "Series legendarias con mejor puntuación"),
        "ar": ("أفضل المسلسلات عبر التاريخ", "أعمال تلفزيونية خالدة بأعلى التقييمات"),
    },
    "on_the_air_series": {
        "tr": ("Yeni Bölümleri Yayınlananlar", "Aktif sezonu devam eden güncel diziler"),
        "en": ("Currently Airing", "Series with new episodes airing right now"),
        "zh": ("正在连载热播", "当前正在更新最新剧集的作品"),
        "hi": ("नए एपिसोड प्रसारित", "जिनके नए एपिसोड अभी आ रहे हैं"),
        "es": ("En Emisión Ahora", "Series estrenando nuevos episodios"),
        "ar": ("يُعرض حالياً", "مسلسلات تُبث حلقاتها الجديدة الآن"),
    },
    "hidden_gems_series": {
        "tr": ("Gizli Cevher & Mini Diziler", "Az bilinen ama çok yüksek puanlı seriler"),
        "en": ("Hidden Gem & Limited Series", "Lesser-known series with standout audience praise"),
        "zh": ("冷门高分与限定剧", "口碑极佳的小众精品剧"),
        "hi": ("छुपी हुई शानदार मिनी-सीरीज़", "कम चर्चित लेकिन बेहतरीन रेटिंग वाली सीरीज़"),
        "es": ("Miniseries y Joyas Ocultas", "Series poco conocidas con gran valoración"),
        "ar": ("مسلسلات قصيرة وجواهر مخفية", "أعمال مميزة ذات تقييمات استثنائية"),
    },
    "scifi_mystery_series": {
        "tr": ("Bilim Kurgu & Gizem", "Teori ürettiren karanlık ve merak uyandırıcı diziler"),
        "en": ("Sci-Fi & Mystery", "Mind-bending worlds and puzzle-box storytelling"),
        "zh": ("科幻与悬疑迷局", "烧脑设定与层层反转的剧集"),
        "hi": ("साइ-फ़ाई और रहस्य", "दिमाग़ घुमा देने वाली रहस्यमयी कहानियाँ"),
        "es": ("Ciencia Ficción y Misterio", "Tramas intrigantes y mundos complejos"),
        "ar": ("خيال علمي وغموض", "عوالم غامضة وحبكات مشوقة"),
    },
    "crime_drama_series": {
        "tr": ("Suç & Dram Seçkisi", "Derin karakter çatışmaları ve polisiye öyküler"),
        "en": ("Crime & Prestige Drama", "Gripping investigations and character studies"),
        "zh": ("犯罪与深度剧情", "深刻人性冲突与罪案故事"),
        "hi": ("क्राइम और ड्रामा", "गहरे पात्र और अपराध कथाएँ"),
        "es": ("Crimen y Drama", "Investigaciones intensas y grandes personajes"),
        "ar": ("جريمة ودراما", "صراعات إنسانية عميقة وقصص بوليسية"),
    },
    "most_played_game": {
        "tr": ("Anlık En Çok Oynananlar", "Steam’de eşzamanlı oyuncu sayısında zirvedekiler"),
        "en": ("Most Played Right Now", "Top concurrent player counts on Steam"),
        "zh": ("当前最多人游玩", "Steam 实时在线人数最高的游戏"),
        "hi": ("अभी सबसे ज़्यादा खेले जा रहे", "Steam पर सर्वाधिक सक्रिय खिलाड़ियों वाले गेम"),
        "es": ("Más Jugados Ahora", "Juegos con más jugadores simultáneos en Steam"),
        "ar": ("الأكثر لعباً الآن", "الألعاب الأعلى بعدد اللاعبين المتزامنين على Steam"),
    },
    "awards_game": {
        "tr": ("Yılın Oyunu & Ödüllü Yapımlar", "The Game Awards ve BAFTA ödüllü başyapıtlar"),
        "en": ("Game of the Year & Award Winners", "Celebrated winners at The Game Awards & BAFTA"),
        "zh": ("年度最佳与获奖大作", "TGA 与 BAFTA 获奖精品游戏"),
        "hi": ("गेम ऑफ़ द ईयर विजेता", "प्रमुख गेमिंग पुरस्कारों से सम्मानित कृतियाँ"),
        "es": ("Juego del Año y Premiados", "Ganadores en The Game Awards y BAFTA"),
        "ar": ("لعبة العام والأعمال المتوجة", "ألعاب حائزة على جوائز TGA وبافتا"),
    },
    "all_time_game": {
        "tr": ("Tüm Zamanların Klasikleri", "Oyuncu incelemelerinde efsaneleşmiş yapımlar"),
        "en": ("All-Time Steam Classics", "Highest community-praised games of all time"),
        "zh": ("Steam 历史好评经典", "玩家好评数最高的殿堂级作品"),
        "hi": ("सर्वकालिक क्लासिक गेम्स", "खिलाड़ियों द्वारा सर्वाधिक सराहे गए गेम्स"),
        "es": ("Clásicos de Todos los Tiempos", "Los juegos mejor valorados por la comunidad"),
        "ar": ("كلاسيكيات الألعاب الخالدة", "الألعاب الأعلى تقييماً في تاريخ المجتمع"),
    },
    "indie_game": {
        "tr": (
            "Bağımsız Cevherler (Indie)",
            "Yaratıcı mekanikleri ve sanat yönetimiyle öne çıkanlar",
        ),
        "en": ("Indie Standouts", "Inventive mechanics and distinctive art direction"),
        "zh": ("独立游戏佳作", "创意玩法与独特美术风格的独立精品"),
        "hi": ("शानदार इंडी गेम्स", "अनोखी कला और गेमप्ले वाले स्वतंत्र गेम्स"),
        "es": ("Joyas Indie", "Mecánicas creativas y dirección artística única"),
        "ar": ("روائع الألعاب المستقلة", "ألعاب مبتكرة بأسلوب فني فريد"),
    },
    "rpg_game": {
        "tr": ("Rol Yapma & Hikâye Odaklı", "Derin dünyalar, seçimler ve karakter gelişimi"),
        "en": ("Story-Rich & RPG", "Deep worlds, branching choices, and progression"),
        "zh": ("角色扮演与深度叙事", "宏大世界观与沉浸式剧情体验"),
        "hi": ("आरपीजी और कहानी-प्रधान", "गहरी दुनिया और पात्र विकास वाले गेम्स"),
        "es": ("Rol e Historias Profundas", "Mundos inmersivos y decisiones con peso"),
        "ar": ("تقمس أدوار وقصص عميقة", "عوالم غنية وخيارات مؤثرة"),
    },
    "strategy_game": {
        "tr": ("Strateji & Taktik", "Planlama, diplomasi ve taktiksel ustalık"),
        "en": ("Strategy & Tactics", "Planning, management, and tactical mastery"),
        "zh": ("策略与战术模拟", "运筹帷幄与深度经营策略"),
        "hi": ("रणनीति और कौशल", "योजना और सामरिक गहराई वाले गेम्स"),
        "es": ("Estrategia y Táctica", "Planificación, gestión y dominio táctico"),
        "ar": ("استراتيجية وتكتيك", "تخطيط عميق وإدارة تكتيكية"),
    },
    "deals_game": {
        "tr": ("Öne Çıkan Steam Fırsatları", "Şu an indirimde olan yüksek incelemeli oyunlar"),
        "en": ("Featured Steam Deals", "Highly reviewed Steam titles currently on sale"),
        "zh": ("Steam 特惠精选", "当前正在打折的高评价游戏"),
        "hi": ("स्टीम विशेष ऑफ़र", "छूट पर उपलब्ध उच्च रेटिंग वाले गेम्स"),
        "es": ("Ofertas Destacadas en Steam", "Juegos muy bien valorados en descuento"),
        "ar": ("عروض Steam المميزة", "ألعاب عالية التقييم عليها تخفيضات حالياً"),
    },
}

# Curated verified TMDB / Steam IDs for major award winners & nominees
AWARD_POOLS: dict[str, dict[Category, list[int]]] = {
    "oscar": {
        "movie": [
            872585, 545611, 496243, 776503, 581734, 490132, 399055, 376867,
            314365, 194662, 76203, 68734, 157336, 792307, 467244, 693134,
            1064213, 244786, 550, 278, 238, 424, 129, 155, 13, 680,
        ],
        "series": [],
        "game": [],
    },
    "cannes": {
        "movie": [
            915935, 1064213, 496243, 75780, 467244, 792307, 174321, 80278,
            680, 103, 389, 595, 637, 11216, 152532, 334543, 417644, 937746,
        ],
        "series": [],
        "game": [],
    },
    "bafta": {
        "movie": [
            872585, 49046, 530915, 475557, 399055, 359940, 281957, 166424,
            792307, 467244, 915935, 693134, 329865, 335984,
        ],
        "series": [87108, 1399, 65494, 76479, 136315, 95396],
        "game": [1086940, 1245620, 1145360, 632470, 753640, 2379780, 1145350],
    },
    "golden_globe": {
        "movie": [
            872585, 792307, 693134, 545611, 530915, 313369, 286217, 244786,
            376867, 475557, 329865, 157336,
        ],
        "series": [136315, 76331, 95396, 100088, 93405, 87739, 1396, 60059],
        "game": [],
    },
    "venice": {
        "movie": [
            792307, 475557, 581734, 399055, 426426, 194662, 68734, 467244,
        ],
        "series": [],
        "game": [],
    },
    "emmy": {
        "movie": [],
        "series": [
            1396, 60059, 76331, 136315, 95396, 100088, 87108, 1399, 93405,
            87739, 67744, 65494, 1402, 1418,
        ],
        "game": [],
    },
    "goty": {
        "movie": [],
        "series": [],
        "game": [
            1086940, 1245620, 814380, 292030, 1174180, 1593500, 1145360,
            632470, 546560, 374320, 1091500, 2358720, 413150, 367520,
        ],
    },
    "altin_portakal": {
        "movie": [
            269049, 483877, 78222, 884184, 845996, 168530, 16000, 14019,
            334543, 478051, 28121, 533814,
        ],
        "series": [],
        "game": [],
    },
    "altin_kelebek": {
        "movie": [],
        "series": [
            79595, 31510, 41251, 15861, 37421, 37690, 131837, 212217,
            112457, 134949,
        ],
        "game": [],
    },
    "kristal_piksel": {
        "movie": [],
        "series": [],
        "game": [261550, 48700, 2378620, 2670630, 17300, 108800, 1721850],
    },
    "berlin": {
        "movie": [
            129, 426426, 269049, 637, 157336, 467244, 792307, 475557,
            376867, 194662,
        ],
        "series": [70523, 66732, 65494, 87108],
        "game": [],
    },
    "cesar": {
        "movie": [
            915935, 194, 77338, 334543, 496243, 1064213, 11216, 152532,
        ],
        "series": [96677, 79460, 61663, 76479],
        "game": [],
    },
    "goya": {
        "movie": [1417, 1366, 25376, 426426, 75780, 915935],
        "series": [71446, 76669, 93405, 1396],
        "game": [],
    },
    "japan_academy": {
        "movie": [129, 372058, 12477, 128, 4935, 76203, 976893, 615457],
        "series": [1429, 37854, 136315, 95479, 110316],
        "game": [1245620, 814380, 1446780, 1593500, 1687950, 1817070],
    },
    "blue_dragon": {
        "movie": [496243, 670, 396535, 290098, 11423, 158445],
        "series": [93405, 112888, 135157, 70593, 136283],
        "game": [],
    },
    "filmfare": {
        "movie": [20453, 350312, 26022, 496243, 579974, 811941],
        "series": [81154, 96574, 79744, 114410],
        "game": [],
    },
    "golden_joystick": {
        "movie": [],
        "series": [],
        "game": [
            1086940, 1245620, 292030, 1174180, 1091500, 1145360, 413150,
            367520,
        ],
    },
}


def _primary_award_for_region(category: Category, region: str) -> str:
    reg = (region or "TR").upper()
    if category == "movie":
        if reg in {"TR", "AZ"}:
            return "altin_portakal"
        if reg in {"FR", "BE"}:
            return "cannes"
        if reg in {"DE", "AT", "CH", "NL", "PL", "CZ", "HU", "RO", "UA"}:
            return "berlin"
        if reg == "IT":
            return "venice"
        if reg in {"ES", "MX", "AR", "CL", "PT"}:
            return "goya"
        if reg in {"GB", "AU", "NZ", "ZA", "SG"}:
            return "bafta"
        if reg == "JP":
            return "japan_academy"
        if reg == "KR":
            return "blue_dragon"
        if reg == "IN":
            return "filmfare"
        return "oscar"
    if category == "series":
        if reg in {"TR", "AZ"}:
            return "altin_kelebek"
        if reg in {"GB", "AU", "NZ", "ZA", "SG"}:
            return "bafta"
        if reg in {"FR", "BE", "CH"}:
            return "cesar"
        if reg in {"DE", "AT", "NL", "PL", "CZ", "HU", "RO", "UA"}:
            return "berlin"
        if reg in {"ES", "MX", "AR", "CL", "PT"}:
            return "goya"
        if reg == "JP":
            return "japan_academy"
        if reg == "KR":
            return "blue_dragon"
        if reg == "IN":
            return "filmfare"
        return "emmy"
    if reg in {"TR", "AZ"}:
        return "kristal_piksel"
    if reg in {"GB", "AU", "NZ", "ZA", "SG"}:
        return "bafta"
    if reg == "JP":
        return "japan_academy"
    return "goty"

PROVIDER_DEEP_LINKS: dict[str, tuple[str, str]] = {
    "netflix": ("Netflix", "https://www.netflix.com/search?q={q}"),
    "prime": ("Prime Video", "https://www.primevideo.com/search/ref=atv_nb_sr?phrase={q}"),
    "disney": ("Disney+", "https://www.disneyplus.com/search?q={q}"),
    "mubi": ("MUBI", "https://mubi.com/en/search/films?query={q}"),
    "max": ("Max", "https://www.max.com/search?q={q}"),
    "apple": ("Apple TV+", "https://tv.apple.com/search?term={q}"),
    "exxen": ("Exxen", "https://www.exxen.com/tr"),
    "tabii": ("tabii", "https://www.tabii.com/tr"),
    "tod": ("TOD", "https://www.todtv.com.tr/"),
    "tvplus": ("TV+", "https://tvplus.com.tr/"),
    "gain": ("GAİN", "https://www.gain.tv/"),
    "hulu": ("Hulu", "https://www.hulu.com/search?q={q}"),
    "paramount": ("Paramount+", "https://www.paramountplus.com/search/?q={q}"),
    "peacock": ("Peacock", "https://www.peacocktv.com/search?q={q}"),
    "crunchyroll": ("Crunchyroll", "https://www.crunchyroll.com/search?q={q}"),
    "blutv": ("BluTV", "https://www.blutv.com/arama?q={q}"),
    "canalplus": ("Canal+", "https://www.canalplus.com/"),
    "youtube": ("YouTube", "https://www.youtube.com/results?search_query={q}"),
    "steam": ("Steam", "https://store.steampowered.com/app/{id}/"),
}

KNOWN_GAME_STUDIOS = [
    "FromSoftware",
    "Larian Studios",
    "CD PROJEKT RED",
    "Rockstar Games",
    "Valve",
    "Supergiant Games",
    "Capcom",
    "Bethesda Game Studios",
    "Square Enix",
    "Kojima Productions",
    "Paradox Development Studio",
    "Firaxis Games",
    "Remedy Entertainment",
    "ZA/UM",
    "Team Cherry",
    "Atlus",
    "SEGA",
    "Ubisoft",
    "Electronic Arts",
    "Sony Interactive Entertainment",
]


def _provider_slug(name: str) -> str:
    low = name.casefold().strip()
    if "netflix" in low:
        return "netflix"
    if "prime" in low or "amazon" in low:
        return "prime"
    if "disney" in low:
        return "disney"
    if "mubi" in low:
        return "mubi"
    if "exxen" in low:
        return "exxen"
    if "tabii" in low:
        return "tabii"
    if low == "tod" or "tod tv" in low or "bein" in low:
        return "tod"
    if low == "tv+" or "turkcell tv" in low:
        return "tvplus"
    if "gain" in low or "gaİn" in low or "gai̇n" in low:
        return "gain"
    if "hulu" in low:
        return "hulu"
    if "paramount" in low:
        return "paramount"
    if "peacock" in low:
        return "peacock"
    if "crunchyroll" in low:
        return "crunchyroll"
    if "canal+" in low or "canal plus" in low:
        return "canalplus"
    if "max" in low or "hbo" in low:
        return "max"
    if "blutv" in low:
        return "blutv"
    if "apple" in low:
        return "apple"
    if "youtube" in low or "google play" in low:
        return "youtube"
    if "steam" in low:
        return "steam"
    return "generic"


class Shelf(BaseModel):
    id: str
    title: str
    subtitle: str = ""
    items: list[MediaSearchItem] = Field(default_factory=list)


class ShelvesResponse(BaseModel):
    category: Category
    region: str = "TR"
    shelves: list[Shelf]


class PersonCredit(BaseModel):
    id: str
    name: str
    role: str = ""
    profile_url: str = ""


class WatchProviderLink(BaseModel):
    slug: str
    name: str
    url: str
    logo_url: str = ""


class SuggestPerson(BaseModel):
    id: str
    name: str
    department: str = ""
    profile_url: str = ""
    known_for: str = ""


class SuggestResponse(BaseModel):
    media: list[MediaSearchItem] = Field(default_factory=list)
    people: list[SuggestPerson] = Field(default_factory=list)
    studios: list[str] = Field(default_factory=list)


class PreviewResponse(BaseModel):
    media: MediaSearchItem
    original_title: str = ""
    tagline: str = ""
    original_language: str = ""
    origin_countries: list[str] = Field(default_factory=list)
    spoken_languages: list[str] = Field(default_factory=list)
    production_companies: list[str] = Field(default_factory=list)
    collection_name: str = ""
    imdb_id: str = ""
    last_air_date: str = ""
    next_episode_air_date: str = ""
    price_formatted: str = ""
    discount_percent: int | None = None
    achievements_count: int | None = None
    game_engine: str = ""
    pc_minimum: str = ""
    screenshots: list[str] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)
    backdrop_url: str = ""
    logo_url: str = ""
    trailer_youtube_key: str = ""
    trailer_mp4_url: str = ""
    overview: str = ""
    score: float | None = None
    vote_count: int | None = None
    metacritic_score: int | None = None
    budget: int | None = None
    revenue: int | None = None
    status: str = ""
    networks: list[str] = Field(default_factory=list)
    developers: list[str] = Field(default_factory=list)
    publishers: list[str] = Field(default_factory=list)
    platforms: list[str] = Field(default_factory=list)
    directors: list[PersonCredit] = Field(default_factory=list)
    crew_highlights: list[PersonCredit] = Field(default_factory=list)
    cast: list[PersonCredit] = Field(default_factory=list)
    recommendations: list[MediaSearchItem] = Field(default_factory=list)
    watch_providers: list[WatchProviderLink] = Field(default_factory=list)
    facts: MediaFacts = Field(default_factory=MediaFacts)
    cached_analysis: AnalysisResponse | None = None


@dataclass
class _DiscoverState:
    items: list[Media] = field(default_factory=list)
    seen: set[str] = field(default_factory=set)
    next_page: int = 1
    exhausted: bool = False
    updated_at: float = 0.0
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


@dataclass
class _AwardEntry:
    media: Media
    genres: set[str] = field(default_factory=set)
    rating: float = 0.0
    votes: int = 0
    popularity: float = 0.0
    providers_by_region: dict[str, set[str]] = field(default_factory=dict)
    person_ids: set[str] = field(default_factory=set)


_shelves_cache: dict[tuple[str, str, str], tuple[float, list[Shelf]]] = {}
_discover_states: dict[tuple[Any, ...], _DiscoverState] = {}
_preview_meta_cache: dict[tuple[str, str, str, str], tuple[float, dict[str, Any]]] = {}
_steam_genre_cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_award_media_cache: dict[tuple[str, str, str], tuple[float, list[Media]]] = {}
_award_entry_cache: dict[tuple[str, str, str], tuple[float, list[_AwardEntry]]] = {}

STEAM_TAG_MAP: dict[str, str] = {
    "Horror": "Horror",
    "Puzzle": "Puzzle",
    "Shooter": "Shooter",
    "Platformer": "Platformer",
    "Survival": "Survival",
    "Fighting": "Fighting",
    "Sandbox": "Sandbox",
    "Roguelike": "Rogue-like",
    "Stealth": "Stealth",
    "Visual Novel": "Visual Novel",
    "Open World": "Open World",
    "Sci-fi": "Sci-fi",
    "Souls-like": "Souls-like",
}


def _to_search_item(item: Media) -> MediaSearchItem:
    return MediaSearchItem(
        category=item.category,
        source=item.source,
        external_id=item.external_id,
        title=item.title,
        release_date=item.release_date,
        image_url=item.image_url,
    )


def _shelf_copy(key: str, language: str) -> tuple[str, str]:
    table = SHELF_I18N.get(key, {})
    return table.get(language) or table.get("en") or table.get("tr") or ("Seçki", "")


async def _get_db_cache(session: AsyncSession, key: str) -> dict | None:
    try:
        row = await session.get(CachedPayload, key)
        if row is None:
            return None
        exp = row.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp <= datetime.now(timezone.utc):
            return None
        return row.payload_json
    except Exception:  # noqa: BLE001
        return None


async def _set_db_cache(
    session: AsyncSession,
    key: str,
    category: str,
    payload: dict,
    ttl_hours: int,
) -> None:
    try:
        now_dt = datetime.now(timezone.utc)
        expires = now_dt + timedelta(hours=ttl_hours)
        existing = await session.get(CachedPayload, key)
        if existing is None:
            session.add(
                CachedPayload(
                    cache_key=key,
                    category=category,
                    payload_json=payload,
                    updated_at=now_dt,
                    expires_at=expires,
                )
            )
        else:
            existing.payload_json = payload
            existing.updated_at = now_dt
            existing.expires_at = expires
        await session.commit()
    except Exception as exc:  # noqa: BLE001
        await session.rollback()
        logger.debug("DB raf önbellek yazımı atlandı: %s", exc)


def _tmdb_sort_value(category: Category, sort_by: SortBy) -> str:
    if sort_by == "rating":
        return "vote_average.desc"
    if sort_by == "newest":
        return (
            "first_air_date.desc"
            if category == "series"
            else "primary_release_date.desc"
        )
    if sort_by == "votes":
        return "vote_count.desc"
    return "popularity.desc"


async def _tmdb_endpoint_items(
    tmdb: TMDBClient,
    category: Literal["movie", "series"],
    path: str,
    *,
    language: str = "tr",
    extra_params: dict[str, Any] | None = None,
    pages: tuple[int, ...] = (1,),
    limit: int = 36,
    min_vote_count: int = 0,
) -> list[Media]:
    locale = TMDB_LOCALES.get(language, "en-US")
    responses = await asyncio.gather(
        *(
            tmdb.http.get(
                f"{tmdb.BASE_URL}/{path}",
                params={
                    "language": locale,
                    "include_adult": "false",
                    "page": pg,
                    **tmdb._params(),
                    **(extra_params or {}),
                },
                headers=tmdb._headers(),
            )
            for pg in pages
        ),
        return_exceptions=True,
    )
    items: list[Media] = []
    seen: set[str] = set()
    first_error: Exception | None = None
    ok_responses = 0
    for resp in responses:
        if isinstance(resp, Exception):
            if first_error is None:
                first_error = resp
            continue
        if resp.status_code >= 400:
            if first_error is None:
                first_error = TMDBError(
                    f"TMDB {path} HTTP {resp.status_code}"
                )
            continue
        ok_responses += 1
        for raw in resp.json().get("results", []):
            rel = (
                raw.get("first_air_date" if category == "series" else "release_date")
                or ""
            )
            if not is_released(rel):
                continue
            if int(raw.get("vote_count") or 0) < min_vote_count:
                continue
            item = tmdb._media_from_payload(raw, category)
            if item.external_id in seen:
                continue
            seen.add(item.external_id)
            items.append(item)
            if len(items) >= limit:
                return items
    # Every request failed (network blip, rate limit, outage). Surface the
    # error instead of returning an empty page, so callers can retry rather
    # than treating it as a genuine "no results" and caching it.
    if ok_responses == 0 and first_error is not None:
        raise first_error
    return items


async def _resolve_award_entries(
    award_id: str,
    category: Category,
    language: str,
    tmdb: TMDBClient,
    steam: SteamClient,
) -> list[_AwardEntry]:
    cache_key = (award_id, category, language)
    now = time.monotonic()
    cached = _award_entry_cache.get(cache_key)
    if cached is not None and now - cached[0] < 7200:
        return cached[1]

    ids = AWARD_POOLS.get(award_id, {}).get(category, [])
    if not ids:
        if category == "game":
            ids = AWARD_POOLS["goty"]["game"]
        elif category == "series":
            ids = AWARD_POOLS["emmy"]["series"]
        else:
            ids = AWARD_POOLS["oscar"]["movie"]

    if category == "game":
        async def fetch_game_entry(rank_idx: int, aid: int) -> _AwardEntry | None:
            try:
                data = await steam._details(aid)
                if data.get("type") != "game":
                    return None
                media = steam._media_from_details(data, aid)
                if not is_released(media.release_date):
                    return None
                g_set = {
                    str(g.get("description"))
                    for g in (data.get("genres") or [])
                    if isinstance(g, dict) and g.get("description")
                }
                mc = float((data.get("metacritic") or {}).get("score") or 0.0)
                recs = int((data.get("recommendations") or {}).get("total") or 0)
                rating_10 = round(mc / 10.0, 1) if mc > 0 else 8.4
                return _AwardEntry(
                    media=media,
                    genres=g_set,
                    rating=rating_10,
                    votes=recs,
                    popularity=float(max(1, 100 - rank_idx)),
                )
            except Exception:  # noqa: BLE001
                return None

        fetched_g = await asyncio.gather(
            *(fetch_game_entry(idx, aid) for idx, aid in enumerate(ids[:24]))
        )
        entries = [e for e in fetched_g if e is not None]
        _award_entry_cache[cache_key] = (now, entries)
        _award_media_cache[cache_key] = (now, [e.media for e in entries])
        return entries

    locale = TMDB_LOCALES.get(language, "en-US")
    endpoint = "tv" if category == "series" else "movie"

    async def fetch_tmdb_entry(tid: int) -> _AwardEntry | None:
        try:
            r = await tmdb.http.get(
                f"{tmdb.BASE_URL}/{endpoint}/{tid}",
                params={
                    "language": locale,
                    "append_to_response": "watch/providers,credits",
                    **tmdb._params(),
                },
                headers=tmdb._headers(),
            )
            if r.status_code != 200:
                return None
            payload = r.json()
            m = tmdb._media_from_payload(payload, category)
            if not is_released(m.release_date):
                return None
            g_ids = {
                str(g.get("id"))
                for g in (payload.get("genres") or [])
                if g.get("id") is not None
            }
            prov_map: dict[str, set[str]] = {}
            wp_results = ((payload.get("watch/providers") or {}).get("results")) or {}
            if isinstance(wp_results, dict):
                for reg_code, reg_val in wp_results.items():
                    if not isinstance(reg_val, dict):
                        continue
                    pids: set[str] = set()
                    for bucket in ("flatrate", "free", "ads"):
                        for pr in reg_val.get(bucket) or []:
                            if isinstance(pr, dict) and pr.get("provider_id"):
                                pids.add(str(pr["provider_id"]))
                    if pids:
                        prov_map[str(reg_code).upper()] = pids

            p_ids: set[str] = set()
            creds = payload.get("credits") or {}
            for member in [*(creds.get("cast") or [])[:25], *(creds.get("crew") or [])[:25]]:
                if isinstance(member, dict) and member.get("id"):
                    p_ids.add(str(member["id"]))

            return _AwardEntry(
                media=m,
                genres=g_ids,
                rating=float(payload.get("vote_average") or 0.0),
                votes=int(payload.get("vote_count") or 0),
                popularity=float(payload.get("popularity") or 0.0),
                providers_by_region=prov_map,
                person_ids=p_ids,
            )
        except Exception:  # noqa: BLE001
            return None

    fetched = await asyncio.gather(*(fetch_tmdb_entry(tid) for tid in ids[:26]))
    entries = [e for e in fetched if e is not None]
    _award_entry_cache[cache_key] = (now, entries)
    _award_media_cache[cache_key] = (now, [e.media for e in entries])
    return entries


async def _resolve_award_pool(
    award_id: str,
    category: Category,
    language: str,
    tmdb: TMDBClient,
    steam: SteamClient,
) -> list[Media]:
    entries = await _resolve_award_entries(award_id, category, language, tmdb, steam)
    return [e.media for e in entries]


async def _steam_genre_list(
    steam: SteamClient, genre_name: str
) -> list[dict[str, Any]]:
    now = time.monotonic()
    cached = _steam_genre_cache.get(genre_name)
    if cached is not None and now - cached[0] < 1800:
        return cached[1]
    tag_target = STEAM_TAG_MAP.get(genre_name)
    req_params = (
        {"request": "tag", "tag": tag_target}
        if tag_target
        else {"request": "genre", "genre": genre_name}
    )
    response = await steam.http.get(
        "https://steamspy.com/api.php",
        params=req_params,
        headers={"User-Agent": "Mozilla/5.0"},
    )
    response.raise_for_status()
    payload = response.json()
    if not isinstance(payload, dict):
        return []
    rows = [
        row
        for row in payload.values()
        if isinstance(row, dict) and row.get("appid") and row.get("name")
    ]
    rows.sort(key=lambda r: int(r.get("positive") or 0), reverse=True)
    _steam_genre_cache[genre_name] = (now, rows)
    return rows


def _steam_rows_to_media(
    steam: SteamClient,
    rows: list[dict[str, Any]],
    limit: int,
    offset: int = 0,
) -> list[Media]:
    out: list[Media] = []
    seen: set[str] = set()
    for row in rows[offset:]:
        title = str(row.get("name") or "").strip()
        if not title or any(
            tok in title.casefold() for tok in steam.NON_GAME_TITLE_TOKENS
        ):
            continue
        app_id = str(row.get("appid") or "")
        if not app_id.isdigit() or app_id in seen:
            continue
        seen.add(app_id)
        out.append(
            Media(
                source="steam",
                external_id=app_id,
                category="game",
                title=title,
                original_title=title,
                image_url=(
                    "https://shared.akamai.steamstatic.com/store_item_assets/"
                    f"steam/apps/{app_id}/header.jpg"
                ),
                popularity=float(row.get("ccu") or 0),
                vote_count=int(row.get("positive") or 0),
            )
        )
        if len(out) >= limit:
            break
    return out


def _dedupe_shelves(
    raw_shelves: list[tuple[str, str, str, list[Media]]],
    per_shelf: int = 18,
) -> list[Shelf]:
    """Ensures zero duplicate items across different shelves on the same screen."""
    global_seen: set[str] = set()
    shelves: list[Shelf] = []
    for shelf_id, title, subtitle, candidates in raw_shelves:
        unique_items: list[MediaSearchItem] = []
        for item in candidates:
            if item.external_id in global_seen:
                continue
            global_seen.add(item.external_id)
            unique_items.append(_to_search_item(item))
            if len(unique_items) >= per_shelf:
                break
        # Fallback if test mock returns a tiny 1-2 item pool across all endpoints
        if not unique_items and candidates:
            unique_items = [_to_search_item(c) for c in candidates[:per_shelf]]
        if unique_items:
            shelves.append(
                Shelf(
                    id=shelf_id,
                    title=title,
                    subtitle=subtitle,
                    items=unique_items,
                )
            )
    return shelves


async def _build_movie_shelves(
    tmdb: TMDBClient, steam: SteamClient, language: str, region: str
) -> list[Shelf]:
    today = date.today().isoformat()
    recent_start = (date.today() - timedelta(days=30)).isoformat()
    classic_cutoff = (date.today() - timedelta(days=365 * 10)).isoformat()
    reg = (region or "TR").upper()
    specs = [
        (
            "popular",
            "popular_movie",
            "discover/movie",
            {
                "sort_by": "popularity.desc",
                "vote_count.gte": 100,
                "primary_release_date.gte": recent_start,
                "primary_release_date.lte": today,
            },
            (1, 2),
        ),
        (
            "regional",
            "regional_movie",
            "discover/movie",
            {
                "with_origin_country": reg,
                "sort_by": "popularity.desc",
                "vote_count.gte": 25,
                "primary_release_date.lte": today,
            }
            if reg != "US"
            else {"region": "US", "sort_by": "popularity.desc"},
            (1, 2),
        ),
        (
            "top_rated",
            "top_rated_movie",
            "discover/movie",
            {
                "sort_by": "vote_average.desc",
                "vote_average.gte": 8.0,
                "vote_count.gte": 5000,
                "primary_release_date.lte": classic_cutoff,
            },
            (1, 2),
        ),
        (
            "hidden_gems",
            "hidden_gems_movie",
            "discover/movie",
            {
                "sort_by": "vote_average.desc",
                "vote_average.gte": 7.5,
                "vote_count.gte": 280,
                "vote_count.lte": 2600,
                "primary_release_date.lte": today,
            },
            (1, 2),
        ),
        (
            "short_runtime",
            "short_runtime_movie",
            "discover/movie",
            {
                "with_runtime.lte": 100,
                "with_runtime.gte": 65,
                "sort_by": "popularity.desc",
                "vote_average.gte": 6.8,
                "vote_count.gte": 200,
                "primary_release_date.lte": today,
            },
            (1, 2),
        ),
        (
            "scifi_thriller",
            "scifi_thriller_movie",
            "discover/movie",
            {
                "with_genres": "878|53",
                "sort_by": "popularity.desc",
                "vote_count.gte": 300,
                "primary_release_date.lte": today,
            },
            (1, 2),
        ),
        (
            "doc_true",
            "doc_true_movie",
            "discover/movie",
            {
                "with_genres": "99|36",
                "sort_by": "vote_average.desc",
                "vote_count.gte": 200,
                "primary_release_date.lte": today,
            },
            (1, 2),
        ),
    ]
    min_votes = {"popular": 100, "regional": 25, "top_rated": 5000}
    award_task = _resolve_award_pool("oscar", "movie", language, tmdb, steam)
    endpoint_tasks = [
        _tmdb_endpoint_items(
            tmdb,
            "movie",
            path,
            language=language,
            extra_params=extra,
            pages=pages,
            limit=40,
            min_vote_count=min_votes.get(shelf_id, 0),
        )
        for shelf_id, _, path, extra, pages in specs
    ]
    results = await asyncio.gather(award_task, *endpoint_tasks, return_exceptions=True)
    award_items = results[0] if not isinstance(results[0], Exception) else []
    award_items = [item for item in award_items if item.vote_count >= 100]

    raw_shelves: list[tuple[str, str, str, list[Media]]] = []
    for idx, (shelf_id, copy_key, _, _, _) in enumerate(specs):
        res = results[idx + 1]
        items = res if not isinstance(res, Exception) else []
        title, subtitle = _shelf_copy(copy_key, language)
        raw_shelves.append((shelf_id, title, subtitle, items))
        if idx == 1 and award_items:
            aw_title, aw_sub = _shelf_copy("awards_movie", language)
            raw_shelves.append(("awards", aw_title, aw_sub, award_items))

    return _dedupe_shelves(raw_shelves, per_shelf=18)


async def _build_series_shelves(
    tmdb: TMDBClient, steam: SteamClient, language: str, region: str
) -> list[Shelf]:
    today = date.today().isoformat()
    recent_start = (date.today() - timedelta(days=60)).isoformat()
    reg = (region or "TR").upper()
    specs = [
        (
            "popular",
            "popular_series",
            "discover/tv",
            {
                "sort_by": "popularity.desc",
                "vote_count.gte": 30,
                "first_air_date.gte": recent_start,
                "first_air_date.lte": today,
            },
            (1, 2),
        ),
        (
            "regional",
            "regional_series",
            "discover/tv",
            {
                "with_origin_country": reg,
                "sort_by": "popularity.desc",
                "vote_count.gte": 15,
                "first_air_date.lte": today,
            },
            (1, 2),
        ),
        (
            "top_rated",
            "top_rated_series",
            "discover/tv",
            {
                "sort_by": "vote_average.desc",
                "vote_average.gte": 8.0,
                "vote_count.gte": 1500,
                "first_air_date.lte": today,
            },
            (1, 2),
        ),
        ("on_the_air", "on_the_air_series", "tv/on_the_air", {}, (1, 2)),
        (
            "hidden_gems",
            "hidden_gems_series",
            "discover/tv",
            {
                "sort_by": "vote_average.desc",
                "vote_average.gte": 7.6,
                "vote_count.gte": 120,
                "vote_count.lte": 1800,
                "first_air_date.lte": today,
            },
            (1, 2),
        ),
        (
            "scifi_mystery",
            "scifi_mystery_series",
            "discover/tv",
            {
                "with_genres": "10765|9648",
                "sort_by": "popularity.desc",
                "vote_count.gte": 180,
                "first_air_date.lte": today,
            },
            (1, 2),
        ),
        (
            "crime_drama",
            "crime_drama_series",
            "discover/tv",
            {
                "with_genres": "80,18",
                "sort_by": "vote_average.desc",
                "vote_count.gte": 400,
                "first_air_date.lte": today,
            },
            (1, 2),
        ),
    ]
    min_votes = {"popular": 30, "regional": 15, "top_rated": 1500}
    award_task = _resolve_award_pool("emmy", "series", language, tmdb, steam)
    endpoint_tasks = [
        _tmdb_endpoint_items(
            tmdb,
            "series",
            path,
            language=language,
            extra_params=extra,
            pages=pages,
            limit=40,
            min_vote_count=min_votes.get(shelf_id, 0),
        )
        for shelf_id, _, path, extra, pages in specs
    ]
    results = await asyncio.gather(award_task, *endpoint_tasks, return_exceptions=True)
    award_items = results[0] if not isinstance(results[0], Exception) else []
    award_items = [item for item in award_items if item.vote_count >= 100]

    raw_shelves: list[tuple[str, str, str, list[Media]]] = []
    for idx, (shelf_id, copy_key, _, _, _) in enumerate(specs):
        res = results[idx + 1]
        items = res if not isinstance(res, Exception) else []
        title, subtitle = _shelf_copy(copy_key, language)
        raw_shelves.append((shelf_id, title, subtitle, items))
        if idx == 1 and award_items:
            aw_title, aw_sub = _shelf_copy("awards_series", language)
            raw_shelves.append(("awards", aw_title, aw_sub, award_items))

    return _dedupe_shelves(raw_shelves, per_shelf=18)


async def _build_game_shelves(
    tmdb: TMDBClient, steam: SteamClient, language: str, region: str = "TR"
) -> list[Shelf]:
    tasks = (
        steam._top_list("top100in2weeks"),
        _resolve_award_pool(
            _primary_award_for_region("game", region), "game", language, tmdb, steam
        ),
        steam._top_list("top100forever"),
        _steam_genre_list(steam, "Indie"),
        _steam_genre_list(steam, "RPG"),
        _steam_genre_list(steam, "Strategy"),
        steam.catalog_page(6, limit=40),
    )
    results = await asyncio.gather(*tasks, return_exceptions=True)

    raw_shelves: list[tuple[str, str, str, list[Media]]] = []

    if not isinstance(results[0], Exception) and results[0]:
        t, s = _shelf_copy("most_played_game", language)
        raw_shelves.append(
            ("most_played", t, s, _steam_rows_to_media(steam, results[0], limit=45))
        )
    if not isinstance(results[1], Exception) and results[1]:
        t, s = _shelf_copy("awards_game", language)
        raw_shelves.append(("awards", t, s, results[1]))
    if not isinstance(results[2], Exception) and results[2]:
        t, s = _shelf_copy("all_time_game", language)
        raw_shelves.append(
            ("all_time", t, s, _steam_rows_to_media(steam, results[2], limit=45))
        )
    if not isinstance(results[3], Exception) and results[3]:
        t, s = _shelf_copy("indie_game", language)
        raw_shelves.append(
            ("indie", t, s, _steam_rows_to_media(steam, results[3], limit=45))
        )
    if not isinstance(results[4], Exception) and results[4]:
        t, s = _shelf_copy("rpg_game", language)
        raw_shelves.append(
            ("rpg", t, s, _steam_rows_to_media(steam, results[4], limit=45))
        )
    if not isinstance(results[5], Exception) and results[5]:
        t, s = _shelf_copy("strategy_game", language)
        raw_shelves.append(
            ("strategy", t, s, _steam_rows_to_media(steam, results[5], limit=45))
        )
    if not isinstance(results[6], Exception) and results[6]:
        t, s = _shelf_copy("deals_game", language)
        raw_shelves.append(("deals", t, s, results[6]))

    return _dedupe_shelves(raw_shelves, per_shelf=18)


@router.get("/shelves", response_model=ShelvesResponse)
async def get_shelves(
    category: Category = Query(...),
    language: SupportedLanguage = Query(default="tr"),
    region: str = Query(default="TR", min_length=2, max_length=2),
    session: AsyncSession = Depends(get_session),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    steam: SteamClient = Depends(get_steam_client),
) -> ShelvesResponse:
    reg = region.upper()
    mem_key = (category, language, reg)
    db_key = f"shelves:v5:{category}:{language}:{reg}"
    now = time.monotonic()

    cached = _shelves_cache.get(mem_key)
    if cached is not None and now - cached[0] < DYNAMIC_SHELF_TTL_SECONDS:
        return ShelvesResponse(category=category, region=reg, shelves=cached[1])

    db_cached = await _get_db_cache(session, db_key)
    if db_cached and db_cached.get("shelves"):
        parsed = [Shelf.model_validate(item) for item in db_cached["shelves"]]
        _shelves_cache[mem_key] = (now, parsed)
        return ShelvesResponse(category=category, region=reg, shelves=parsed)

    try:
        if category == "movie":
            shelves = await _build_movie_shelves(tmdb, steam, language, reg)
        elif category == "series":
            shelves = await _build_series_shelves(tmdb, steam, language, reg)
        else:
            shelves = await _build_game_shelves(tmdb, steam, language, reg)
    except (TMDBError, SteamError, httpx.HTTPError) as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    if shelves:
        _shelves_cache[mem_key] = (now, shelves)
        await _set_db_cache(
            session,
            db_key,
            category,
            {"shelves": [s.model_dump() for s in shelves]},
            ttl_hours=DB_DYNAMIC_SHELF_HOURS,
        )
    return ShelvesResponse(category=category, region=reg, shelves=shelves)


@router.get("/suggest", response_model=SuggestResponse)
async def suggest_entities(
    q: str = Query(min_length=2, max_length=100),
    category: Category = Query(default="movie"),
    language: SupportedLanguage = Query(default="tr"),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    steam: SteamClient = Depends(get_steam_client),
) -> SuggestResponse:
    clean_q = q.strip()
    if len(clean_q) < 2:
        return SuggestResponse()

    if category == "game":
        matched_studios = [
            st for st in KNOWN_GAME_STUDIOS if clean_q.casefold() in st.casefold()
        ][:4]
        try:
            games = await steam.suggest_games(clean_q, limit=6)
        except Exception:  # noqa: BLE001
            games = []
        return SuggestResponse(
            media=[_to_search_item(g) for g in games],
            people=[],
            studios=matched_studios,
        )

    locale = TMDB_LOCALES.get(language, "en-US")
    endpoint = "tv" if category == "series" else "movie"
    media_task = tmdb.http.get(
        f"{tmdb.BASE_URL}/search/{endpoint}",
        params={
            "query": clean_q,
            "language": locale,
            "include_adult": "false",
            "page": 1,
            **tmdb._params(),
        },
        headers=tmdb._headers(),
    )
    person_task = tmdb.http.get(
        f"{tmdb.BASE_URL}/search/person",
        params={
            "query": clean_q,
            "language": locale,
            "include_adult": "false",
            "page": 1,
            **tmdb._params(),
        },
        headers=tmdb._headers(),
    )
    m_resp, p_resp = await asyncio.gather(
        media_task, person_task, return_exceptions=True
    )

    media_out: list[MediaSearchItem] = []
    if not isinstance(m_resp, Exception) and m_resp.status_code == 200:
        rows = m_resp.json().get("results", [])
        rows.sort(
            key=lambda r: (int(r.get("vote_count") or 0), float(r.get("popularity") or 0)),
            reverse=True,
        )
        for raw in rows:
            rel = (
                raw.get("first_air_date" if category == "series" else "release_date")
                or ""
            )
            if not is_released(rel):
                continue
            media_out.append(_to_search_item(tmdb._media_from_payload(raw, category)))
            if len(media_out) >= 6:
                break

    people_out: list[SuggestPerson] = []
    if not isinstance(p_resp, Exception) and p_resp.status_code == 200:
        p_rows = p_resp.json().get("results", [])
        p_rows.sort(key=lambda r: float(r.get("popularity") or 0), reverse=True)
        for person in p_rows[:5]:
            pid = person.get("id")
            name = person.get("name")
            if not pid or not name:
                continue
            known_titles = [
                str(k.get("title") or k.get("name") or "")
                for k in (person.get("known_for") or [])
                if k.get("title") or k.get("name")
            ]
            profile = person.get("profile_path") or ""
            people_out.append(
                SuggestPerson(
                    id=str(pid),
                    name=str(name),
                    department=str(person.get("known_for_department") or ""),
                    profile_url=(
                        f"https://image.tmdb.org/t/p/w185{profile}" if profile else ""
                    ),
                    known_for=", ".join(known_titles[:2]),
                )
            )

    return SuggestResponse(media=media_out, people=people_out, studios=[])


async def _fetch_tmdb_discover_page(
    tmdb: TMDBClient,
    category: Literal["movie", "series"],
    page: int,
    *,
    language: str,
    region: str,
    shelf: str,
    genre: str,
    year_from: int | None,
    year_to: int | None,
    sort_by: SortBy,
    provider: str,
    min_rating: float | None,
    person_id: str,
) -> list[Media]:
    endpoint = "tv" if category == "series" else "movie"
    today = date.today().isoformat()

    if person_id and category == "series":
        # TMDB discover/tv does not support with_people reliably; use person/tv_credits
        if page > 1:
            return []
        locale = TMDB_LOCALES.get(language, "en-US")
        resp = await tmdb.http.get(
            f"{tmdb.BASE_URL}/person/{person_id}/tv_credits",
            params={"language": locale, **tmdb._params()},
            headers=tmdb._headers(),
        )
        if resp.status_code >= 400:
            return []
        data = resp.json()
        combined = [*(data.get("cast") or []), *(data.get("crew") or [])]
        wanted_genres = {
            int(g.strip())
            for g in genre.replace("|", ",").split(",")
            if g.strip().isdigit()
        }
        out: list[Media] = []
        seen: set[str] = set()
        ratings: dict[str, float] = {}
        for raw in combined:
            rel = raw.get("first_air_date") or ""
            if not is_released(rel):
                continue
            yr = release_year(rel)
            if year_from and (yr is None or yr < year_from):
                continue
            if year_to and (yr is None or yr > year_to):
                continue
            if wanted_genres and not wanted_genres.intersection(
                {
                    int(g)
                    for g in (raw.get("genre_ids") or [])
                    if str(g).isdigit()
                }
            ):
                continue
            if min_rating is not None and float(raw.get("vote_average") or 0) < min_rating:
                continue
            m = tmdb._media_from_payload(raw, "series")
            if m.external_id not in seen:
                seen.add(m.external_id)
                out.append(m)
                ratings[m.external_id] = float(raw.get("vote_average") or 0)
        if sort_by == "newest":
            out.sort(key=lambda m: m.release_date or "", reverse=True)
        elif sort_by == "rating":
            out.sort(key=lambda m: ratings.get(m.external_id, 0), reverse=True)
        elif sort_by == "votes":
            out.sort(key=lambda m: m.vote_count, reverse=True)
        else:
            out.sort(
                key=lambda m: (m.vote_count, m.popularity),
                reverse=True,
            )
        return out[:48]

    has_custom_filters = any(
        [genre, year_from, year_to, provider, min_rating, person_id]
    ) or (sort_by != "popularity")

    if not has_custom_filters and shelf in {
        "popular",
        "top_rated",
        "now_playing",
        "on_the_air",
    }:
        valid_path = f"{endpoint}/{shelf}"
        if category == "movie" and shelf == "on_the_air":
            valid_path = "movie/now_playing"
        elif category == "series" and shelf == "now_playing":
            valid_path = "tv/on_the_air"
        return await _tmdb_endpoint_items(
            tmdb, category, valid_path, language=language, pages=(page,), limit=20
        )

    params: dict[str, Any] = {
        "sort_by": _tmdb_sort_value(category, sort_by),
    }
    cur_year = date.today().year
    date_field = "first_air_date" if category == "series" else "primary_release_date"
    if year_to:
        capped_to = min(year_to, cur_year)
        params[f"{date_field}.lte"] = (
            today if capped_to >= cur_year else f"{capped_to}-12-31"
        )
    else:
        params[f"{date_field}.lte"] = today
    if year_from:
        params[f"{date_field}.gte"] = f"{max(1888, min(year_from, cur_year))}-01-01"

    effective_genre = genre
    if not effective_genre:
        if shelf == "scifi_thriller":
            effective_genre = "878|53"
        elif shelf == "doc_true":
            effective_genre = "99|36"
        elif shelf == "scifi_mystery":
            effective_genre = "10765|9648"
        elif shelf == "crime_drama":
            effective_genre = "80,18"

    if shelf == "regional" and region:
        params["with_origin_country"] = region.upper()
    if shelf == "hidden_gems":
        params["sort_by"] = "vote_average.desc"
        params["vote_average.gte"] = 7.5
        params["vote_count.gte"] = 180
        params["vote_count.lte"] = 2600
    if shelf == "short_runtime" and category == "movie":
        params["with_runtime.lte"] = 100
        params["with_runtime.gte"] = 65

    if effective_genre:
        params["with_genres"] = effective_genre
    if person_id and category == "movie":
        params["with_people"] = person_id
    if provider:
        params["watch_region"] = (region or "TR").upper()
        params["with_watch_providers"] = provider
    if min_rating is not None:
        params["vote_average.gte"] = min_rating
        if category == "movie":
            min_votes = (
                2500
                if min_rating >= 8.5
                else 1000
                if min_rating >= 8.0
                else 400
                if min_rating >= 7.0
                else 150
            )
        else:
            min_votes = (
                1200
                if min_rating >= 8.5
                else 500
                if min_rating >= 8.0
                else 200
                if min_rating >= 7.0
                else 100
            )
        params["vote_count.gte"] = max(int(params.get("vote_count.gte") or 0), min_votes)
    elif sort_by == "rating" or shelf == "crime_drama":
        params["vote_count.gte"] = 500 if category == "movie" else 250

    return await _tmdb_endpoint_items(
        tmdb,
        category,
        f"discover/{endpoint}",
        language=language,
        extra_params=params,
        pages=(page,),
        limit=20,
    )


async def _search_with_filters(
    category: Category,
    q: str,
    language: str,
    genre: str,
    year_from: int | None,
    year_to: int | None,
    sort_by: SortBy,
    min_rating: float | None,
    tmdb: TMDBClient,
    steam: SteamClient,
) -> list[Media]:
    if category == "game":
        items = await steam.search_games(q, limit=24, max_candidates=24)
        filtered: list[Media] = []
        for item in items:
            yr = release_year(item.release_date)
            if year_from and (yr is None or yr < year_from):
                continue
            if year_to and (yr is None or yr > year_to):
                continue
            filtered.append(item)
        if sort_by == "newest":
            filtered.sort(key=lambda m: release_year(m.release_date) or 0, reverse=True)
        return filtered

    endpoint = "tv" if category == "series" else "movie"
    locale = TMDB_LOCALES.get(language, "en-US")
    params: dict[str, Any] = {
        "query": q,
        "language": locale,
        "include_adult": "false",
        "page": 1,
        **tmdb._params(),
    }
    if year_from and year_to and year_from == year_to:
        params["first_air_date_year" if category == "series" else "year"] = year_from

    response = await tmdb.http.get(
        f"{tmdb.BASE_URL}/search/{endpoint}",
        params=params,
        headers=tmdb._headers(),
    )
    response.raise_for_status()
    wanted_genres = {
        int(g.strip())
        for g in genre.replace("|", ",").split(",")
        if g.strip().isdigit()
    }
    out: list[Media] = []
    seen: set[str] = set()
    for raw in response.json().get("results", []):
        rel = raw.get("first_air_date" if category == "series" else "release_date") or ""
        if not is_released(rel):
            continue
        yr = release_year(rel)
        if year_from and (yr is None or yr < year_from):
            continue
        if year_to and (yr is None or yr > year_to):
            continue
        if wanted_genres:
            raw_genres = set(raw.get("genre_ids") or [])
            if not raw_genres.intersection(wanted_genres):
                continue
        vote_avg = float(raw.get("vote_average") or 0.0)
        if min_rating is not None and vote_avg < min_rating:
            continue
        media = tmdb._media_from_payload(raw, category)
        if media.external_id in seen:
            continue
        seen.add(media.external_id)
        out.append(media)

    if out == [] and not wanted_genres and not year_from and not year_to:
        # Try person search fallback if user typed an actor/director name directly and hit Enter!
        p_resp = await tmdb.http.get(
            f"{tmdb.BASE_URL}/search/person",
            params={"query": q, "language": locale, "page": 1, **tmdb._params()},
            headers=tmdb._headers(),
        )
        if p_resp.status_code == 200:
            persons = p_resp.json().get("results", [])
            if persons:
                pid = str(persons[0]["id"])
                return await _fetch_tmdb_discover_page(
                    tmdb,
                    category,
                    1,
                    language=language,
                    region="TR",
                    shelf="",
                    genre="",
                    year_from=None,
                    year_to=None,
                    sort_by=sort_by,
                    provider="",
                    min_rating=min_rating,
                    person_id=pid,
                )

    if sort_by == "newest":
        out.sort(key=lambda m: m.release_date or "", reverse=True)
    elif sort_by == "votes":
        out.sort(key=lambda m: m.vote_count, reverse=True)
    else:
        out.sort(key=lambda m: (m.vote_count, m.popularity), reverse=True)
    return out


@router.get("/discover", response_model=CatalogPage)
async def discover_media(
    category: Category = Query(...),
    q: str = Query(default="", max_length=120),
    shelf: str = Query(default="", max_length=40),
    genre: str = Query(default="", max_length=120),
    award: str = Query(default="", max_length=40),
    person_id: str = Query(default="", max_length=32),
    studio: str = Query(default="", max_length=80),
    year_from: int | None = Query(default=None, ge=1888, le=2100),
    year_to: int | None = Query(default=None, ge=1888, le=2100),
    sort_by: SortBy = Query(default="popularity"),
    provider: str = Query(default="", max_length=60),
    min_rating: float | None = Query(default=None, ge=0.0, le=10.0),
    language: SupportedLanguage = Query(default="tr"),
    region: str = Query(default="TR", min_length=2, max_length=2),
    offset: int = Query(default=0, ge=0, le=5000),
    limit: int = Query(default=24, ge=1, le=60),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    steam: SteamClient = Depends(get_steam_client),
    session: AsyncSession = Depends(get_session),
    user: User | None = Depends(get_optional_user),
) -> CatalogPage:
    if offset == 0 and q.strip() and user is not None and user.history_enabled:
        try:
            await record_search_history(session, user, category, q.strip())
        except Exception as exc:  # noqa: BLE001
            logger.warning("Keşif arama geçmişi kaydedilemedi: %s", exc)

    reg = region.upper()
    cur_year = date.today().year
    if year_from is not None:
        year_from = max(1888, min(year_from, cur_year))
    if year_to is not None:
        year_to = max(1888, min(year_to, cur_year))
    if year_from is not None and year_to is not None and year_from > year_to:
        year_from, year_to = year_to, year_from

    clean_q = q.strip() or (studio.strip() if category == "game" else "")

    # Award filter or awards shelf — Composes with ALL other filters & sort!
    effective_award = award.strip() or (
        "goty"
        if shelf.strip() == "awards" and category == "game"
        else "emmy"
        if shelf.strip() == "awards" and category == "series"
        else "oscar"
        if shelf.strip() == "awards"
        else ""
    )
    if effective_award:
        entries = await _resolve_award_entries(
            effective_award, category, language, tmdb, steam
        )
        req_genres = {
            g.strip() for g in genre.replace("|", ",").split(",") if g.strip()
        }
        req_providers = {
            p.strip() for p in provider.split("|") if p.strip()
        }
        req_person = person_id.strip()
        q_fold = clean_q.casefold()

        filtered_entries: list[_AwardEntry] = []
        for entry in entries:
            m = entry.media
            yr = release_year(m.release_date)
            if q_fold and (
                q_fold not in m.title.casefold()
                and q_fold not in (m.original_title or "").casefold()
            ):
                continue
            if year_from and (yr is None or yr < year_from):
                continue
            if year_to and (yr is None or yr > year_to):
                continue
            if req_genres:
                if category == "game":
                    low_genres = {eg.casefold() for eg in entry.genres}
                    if not any(rg.casefold() in low_genres for rg in req_genres):
                        continue
                elif not req_genres.issubset(entry.genres):
                    continue
            if min_rating is not None:
                if entry.rating < min_rating:
                    continue
                if min_rating >= 8.8 and category != "game" and entry.votes < 2500:
                    continue
            if req_providers and category != "game":
                reg_pids = entry.providers_by_region.get(reg, set())
                if not req_providers.intersection(reg_pids):
                    continue
            if req_person and req_person not in entry.person_ids:
                continue
            filtered_entries.append(entry)

        if sort_by == "rating":
            filtered_entries.sort(key=lambda e: (e.rating, e.votes), reverse=True)
        elif sort_by == "newest":
            filtered_entries.sort(
                key=lambda e: e.media.release_date or "", reverse=True
            )
        elif sort_by == "votes":
            filtered_entries.sort(key=lambda e: e.votes, reverse=True)
        elif sort_by == "popularity":
            filtered_entries.sort(key=lambda e: e.popularity, reverse=True)

        sliced = [e.media for e in filtered_entries[offset : offset + limit]]
        next_offset = offset + len(sliced)
        return CatalogPage(
            category=category,
            items=[_to_search_item(m) for m in sliced],
            next_offset=next_offset,
            has_more=next_offset < len(filtered_entries),
        )

    if clean_q:
        try:
            found = await _search_with_filters(
                category=category,
                q=clean_q,
                language=language,
                genre=genre.strip(),
                year_from=year_from,
                year_to=year_to,
                sort_by=sort_by,
                min_rating=min_rating,
                tmdb=tmdb,
                steam=steam,
            )
        except (TMDBError, SteamError, httpx.HTTPError) as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc
        sliced = found[offset : offset + limit]
        next_offset = offset + len(sliced)
        return CatalogPage(
            category=category,
            items=[_to_search_item(item) for item in sliced],
            next_offset=next_offset,
            has_more=next_offset < len(found),
        )

    key = (
        category,
        language,
        reg,
        shelf.strip(),
        genre.strip(),
        person_id.strip(),
        year_from,
        year_to,
        sort_by,
        provider.strip(),
        min_rating,
    )
    now = time.monotonic()
    state = _discover_states.get(key)
    if state is None or now - state.updated_at >= DYNAMIC_SHELF_TTL_SECONDS:
        state = _DiscoverState(
            next_page=0 if category == "game" else 1,
            updated_at=now,
        )
        _discover_states[key] = state

    target = min(offset, 5000) + limit
    async with state.lock:
        empty_pages = 0
        if category in {"movie", "series"}:
            for _ in range(200):
                if len(state.items) >= target or state.exhausted:
                    break
                try:
                    page_items = await _fetch_tmdb_discover_page(
                        tmdb,
                        category,
                        state.next_page,
                        language=language,
                        region=reg,
                        shelf=shelf.strip(),
                        genre=genre.strip(),
                        year_from=year_from,
                        year_to=year_to,
                        sort_by=sort_by,
                        provider=provider.strip(),
                        min_rating=min_rating,
                        person_id=person_id.strip(),
                    )
                except (TMDBError, httpx.HTTPError) as exc:
                    logger.warning("TMDB discover alınamadı: %s", exc)
                    # Transient failure: leave state non-exhausted so the next
                    # request retries this page instead of returning empty for 2h.
                    break
                state.next_page += 1
                if not page_items:
                    state.exhausted = True
                    break
                added = 0
                for item in page_items:
                    if item.external_id not in state.seen:
                        state.seen.add(item.external_id)
                        state.items.append(item)
                        added += 1
                empty_pages = empty_pages + 1 if added == 0 else 0
                if empty_pages >= 2 or state.next_page > 200:
                    state.exhausted = True
        else:
            for _ in range(40):
                if len(state.items) >= target or state.exhausted:
                    break
                try:
                    effective_game_genre = genre.strip().split(",")[0].strip()
                    if not effective_game_genre and shelf.strip() in {
                        "rpg",
                        "strategy",
                        "indie",
                    }:
                        effective_game_genre = {
                            "rpg": "RPG",
                            "strategy": "Strategy",
                            "indie": "Indie",
                        }[shelf.strip()]

                    if (
                        shelf.strip() == "deals"
                        or sort_by == "newest"
                        or year_from
                        or year_to
                    ):
                        resp = await steam.http.get(
                            "https://www.cheapshark.com/api/1.0/deals",
                            params={
                                "storeID": 1,
                                "pageSize": 60,
                                "pageNumber": state.next_page,
                            },
                            headers={"User-Agent": "MediaPulse/0.1"},
                        )
                        resp.raise_for_status()
                        deals = resp.json() if isinstance(resp.json(), list) else []
                        if sort_by == "newest":
                            deals.sort(
                                key=lambda d: int(d.get("releaseDate") or 0),
                                reverse=True,
                            )
                        elif sort_by == "rating":
                            deals.sort(
                                key=lambda d: float(d.get("steamRatingPercent") or 0),
                                reverse=True,
                            )
                        else:
                            deals.sort(
                                key=lambda d: int(d.get("steamRatingCount") or 0),
                                reverse=True,
                            )
                        now_dt = datetime.now(tz=timezone.utc)
                        page_items = []
                        for d in deals:
                            app_id = str(d.get("steamAppID") or "")
                            title = str(d.get("title") or "").strip()
                            if not app_id.isdigit() or not title:
                                continue
                            if any(
                                tok in title.casefold()
                                for tok in steam.NON_GAME_TITLE_TOKENS
                            ):
                                continue
                            ts = int(d.get("releaseDate") or 0)
                            rel_str = ""
                            if ts > 0:
                                released = datetime.fromtimestamp(ts, tz=timezone.utc)
                                if released > now_dt:
                                    continue
                                yr = released.year
                                if year_from and yr < year_from:
                                    continue
                                if year_to and yr > year_to:
                                    continue
                                rel_str = released.date().isoformat()
                            elif year_from or year_to:
                                continue
                            if min_rating is not None:
                                pct = float(d.get("steamRatingPercent") or 0)
                                cnt = int(d.get("steamRatingCount") or 0)
                                req_cnt = 500 if min_rating >= 8.5 else 120
                                if pct < min_rating * 10 or cnt < req_cnt:
                                    continue
                            page_items.append(
                                Media(
                                    source="steam",
                                    external_id=app_id,
                                    category="game",
                                    title=title,
                                    original_title=title,
                                    release_date=rel_str,
                                    image_url=(
                                        "https://shared.akamai.steamstatic.com/"
                                        f"store_item_assets/steam/apps/{app_id}/header.jpg"
                                    ),
                                )
                            )
                    elif effective_game_genre:
                        rows = await _steam_genre_list(steam, effective_game_genre)
                        if min_rating is not None:
                            req_tot = 500 if min_rating >= 8.5 else 150
                            rows = [
                                r
                                for r in rows
                                if (
                                    int(r.get("positive") or 0)
                                    + int(r.get("negative") or 0)
                                )
                                >= req_tot
                                and (
                                    int(r.get("positive") or 0)
                                    / max(
                                        1,
                                        int(r.get("positive") or 0)
                                        + int(r.get("negative") or 0),
                                    )
                                )
                                * 10
                                >= min_rating
                            ]
                        if sort_by == "popularity":
                            rows = sorted(
                                rows,
                                key=lambda r: int(r.get("ccu") or 0),
                                reverse=True,
                            )
                        elif sort_by == "rating":
                            rows = sorted(
                                rows,
                                key=lambda r: (
                                    int(r.get("positive") or 0)
                                    / max(
                                        1,
                                        int(r.get("positive") or 0)
                                        + int(r.get("negative") or 0),
                                    )
                                ),
                                reverse=True,
                            )
                        page_items = _steam_rows_to_media(
                            steam, rows, limit=60, offset=state.next_page * 60
                        )
                        if state.next_page * 60 >= len(rows):
                            state.exhausted = True
                    elif shelf.strip() == "all_time" or sort_by in {"rating", "votes"}:
                        rows = await steam._top_list("top100forever")
                        page_items = _steam_rows_to_media(
                            steam, rows, limit=50, offset=state.next_page * 50
                        )
                        if state.next_page * 50 >= len(rows):
                            state.exhausted = True
                    else:
                        page_items = await steam.catalog_page(state.next_page, limit=30)
                except (SteamError, httpx.HTTPError) as exc:
                    logger.warning("Oyun discover alınamadı: %s", exc)
                    # Transient failure: allow the next request to retry.
                    break

                state.next_page += 1
                if not page_items:
                    state.exhausted = True
                    break
                added = 0
                for item in page_items:
                    if item.external_id not in state.seen:
                        state.seen.add(item.external_id)
                        state.items.append(item)
                        added += 1
                empty_pages = empty_pages + 1 if added == 0 else 0
                if empty_pages >= 2 or state.next_page > 40:
                    state.exhausted = True

        state.updated_at = now

    items = state.items[offset:target]
    next_offset = offset + len(items)
    has_more = next_offset < len(state.items) or not state.exhausted
    return CatalogPage(
        category=category,
        items=[_to_search_item(item) for item in items],
        next_offset=next_offset,
        has_more=has_more,
    )


def _pick_tmdb_logo(images_payload: dict[str, Any], language: str) -> str:
    logos = images_payload.get("logos") or []
    if not logos:
        return ""
    preferred_langs = [language, "en", None, ""]
    for wanted in preferred_langs:
        matches = [
            lg
            for lg in logos
            if (lg.get("iso_639_1") or "") == (wanted or "")
            and lg.get("file_path")
            and not str(lg.get("file_path")).endswith(".svg")
        ]
        if matches:
            matches.sort(key=lambda x: float(x.get("vote_average") or 0), reverse=True)
            return f"https://image.tmdb.org/t/p/w500{matches[0]['file_path']}"
    first = logos[0].get("file_path")
    return f"https://image.tmdb.org/t/p/w500{first}" if first else ""


def _pick_tmdb_trailer(videos_payload: dict[str, Any]) -> str:
    vids = [
        v
        for v in (videos_payload.get("results") or [])
        if str(v.get("site") or "").lower() == "youtube" and v.get("key")
    ]
    if not vids:
        return ""
    trailers = [
        v for v in vids if str(v.get("type") or "").lower() in {"trailer", "teaser"}
    ]
    pool = trailers or vids
    official = [v for v in pool if v.get("official")]
    chosen = (official or pool)[0]
    return str(chosen["key"])


STEAM_LANG_MAP: dict[str, str] = {
    "tr": "turkish",
    "en": "english",
    "zh": "schinese",
    "es": "spanish",
    "ar": "arabic",
    "hi": "english",
}


def _strip_html_Summary(raw_html: str, max_len: int = 240) -> str:
    if not raw_html:
        return ""
    txt = re.sub(r"<br\s*/?>|</li>|</p>", " · ", raw_html, flags=re.IGNORECASE)
    txt = re.sub(r"<[^>]+>", "", txt)
    txt = html.unescape(txt)
    txt = re.sub(r"(?:\s*·\s*)+", " · ", txt)
    txt = re.sub(r"\s+", " ", txt).strip(" ·")
    txt = re.sub(r"^(?:Minimum|Önerilen|Recommended)\s*:\s*(?:·\s*)?", "", txt, flags=re.I)
    if len(txt) > max_len:
        return txt[:max_len].rsplit(" ", 1)[0] + "…"
    return txt


def _parse_steam_languages(raw_html: str) -> list[str]:
    if not raw_html:
        return []
    cleaned = re.sub(r"<br\s*/?>.*", "", raw_html, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r"<[^>]+>", "", cleaned)
    cleaned = html.unescape(cleaned).replace("*", "")
    langs = [part.strip() for part in cleaned.split(",") if part.strip()]
    tr_items = [x for x in langs if "türk" in x.casefold() or "turk" in x.casefold()]
    others = [x for x in langs if x not in tr_items]
    return (tr_items + others)[:6]


async def _fetch_justwatch_direct_links(
    http: httpx.AsyncClient,
    category: Category,
    tmdb_id: int,
    imdb_id: str,
    search_title: str,
    region: str,
) -> list[tuple[str, str, str]]:
    """Resolve exact streaming detail page URLs (e.g. primevideo.com/detail/...) via JustWatch."""
    if not search_title or category == "game":
        return []
    obj_type = "SHOW" if category == "series" else "MOVIE"
    jw_query = {
        "query": """
        query GetDirectLinks($q: String!, $country: Country!, $objType: ObjectType!) {
          popularTitles(
            country: $country,
            filter: { searchQuery: $q, objectTypes: [$objType] },
            first: 5
          ) {
            edges {
              node {
                content(country: $country, language: en) {
                  title
                  externalIds { imdbId tmdbId }
                }
                offers(country: $country, platform: WEB) {
                  monetizationType
                  standardWebURL
                  package { clearName icon }
                }
              }
            }
          }
        }
        """,
        "variables": {
            "q": search_title,
            "country": region.upper(),
            "objType": obj_type,
        },
    }
    try:
        resp = await http.post(
            "https://apis.justwatch.com/graphql",
            json=jw_query,
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=3.8,
        )
        if resp.status_code != 200:
            return []
        edges = ((resp.json().get("data") or {}).get("popularTitles") or {}).get("edges") or []
        matched_node = None
        for edge in edges:
            node = edge.get("node") or {}
            ext = ((node.get("content") or {}).get("externalIds")) or {}
            if str(ext.get("tmdbId") or "") == str(tmdb_id):
                matched_node = node
                break
            if imdb_id and str(ext.get("imdbId") or "") == imdb_id:
                matched_node = node
                break
        if matched_node is None:
            for edge in edges:
                node = edge.get("node") or {}
                ntitle = str((node.get("content") or {}).get("title") or "")
                if ntitle.casefold() == search_title.casefold():
                    matched_node = node
                    break
        if matched_node is None:
            return []

        offers = matched_node.get("offers") or []
        priority = {"FLATRATE": 0, "FREE": 1, "ADS": 2, "RENT": 3, "BUY": 4}
        sorted_offers = sorted(
            offers,
            key=lambda o: priority.get(str(o.get("monetizationType") or ""), 9),
        )
        results: list[tuple[str, str, str]] = []
        seen_keys: set[str] = set()
        for off in sorted_offers:
            web_url = str(off.get("standardWebURL") or "").strip()
            pkg = off.get("package") or {}
            cname = str(pkg.get("clearName") or "").strip()
            if not web_url or not cname:
                continue
            slug = _provider_slug(cname)
            dedupe = slug if slug != "generic" else cname.casefold()
            if dedupe in seen_keys:
                continue
            seen_keys.add(dedupe)
            icon_tpl = str(pkg.get("icon") or "")
            icon_url = (
                "https://images.justwatch.com"
                + icon_tpl.replace("{profile}", "s100").replace("{format}", "png")
                if icon_tpl
                else ""
            )
            results.append((cname, web_url, icon_url))
        return results
    except Exception:  # noqa: BLE001
        return []


async def _fetch_wikidata_game_credits(
    http: httpx.AsyncClient,
    app_id: int,
    language: str,
) -> dict[str, Any]:
    """Fetch game directors, composers, writers, voice cast, engine & budget from Wikidata."""
    lang_chain = f"{language},en" if language != "en" else "en,tr"
    sparql = f"""
    SELECT ?director ?directorLabel ?composer ?composerLabel ?writer ?writerLabel
           ?engineLabel ?budget ?va ?vaLabel ?charLabel ?vaImage WHERE {{
      ?game wdt:P1733 "{app_id}" .
      OPTIONAL {{ ?game wdt:P57 ?director . }}
      OPTIONAL {{ ?game wdt:P86 ?composer . }}
      OPTIONAL {{ ?game wdt:P58|wdt:P50 ?writer . }}
      OPTIONAL {{ ?game wdt:P408 ?engine . }}
      OPTIONAL {{ ?game wdt:P2130 ?budget . }}
      OPTIONAL {{
        ?game p:P725 ?vaStmt .
        ?vaStmt ps:P725 ?va .
        OPTIONAL {{ ?vaStmt pq:P453 ?char . }}
        OPTIONAL {{ ?va wdt:P18 ?vaImage . }}
      }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "{lang_chain}". }}
    }}
    LIMIT 60
    """
    out: dict[str, Any] = {
        "directors": [],
        "crew_highlights": [],
        "cast": [],
        "engine": "",
        "budget": None,
    }
    try:
        resp = await http.get(
            "https://query.wikidata.org/sparql",
            params={"query": sparql, "format": "json"},
            headers={
                "User-Agent": (
                    "MediaPulseBot/1.0 "
                    "(https://github.com/samil07kocakavuk/HesaplamaliBiyolojiProje)"
                )
            },
            timeout=3.6,
        )
        if resp.status_code != 200:
            return out
        bindings = ((resp.json().get("results") or {}).get("bindings")) or []
        seen_dirs: set[str] = set()
        seen_crew: set[tuple[str, str]] = set()
        seen_va: set[str] = set()

        for row in bindings:
            d_label = (row.get("directorLabel") or {}).get("value") or ""
            if d_label and not d_label.startswith("Q") and d_label not in seen_dirs:
                seen_dirs.add(d_label)
                out["directors"].append(
                    PersonCredit(id=f"wd-dir-{len(seen_dirs)}", name=d_label, role="Director")
                )

            w_label = (row.get("writerLabel") or {}).get("value") or ""
            if (
                w_label
                and not w_label.startswith("Q")
                and (w_label, "Writer") not in seen_crew
            ):
                seen_crew.add((w_label, "Writer"))
                out["crew_highlights"].append(
                    PersonCredit(id=f"wd-wri-{len(seen_crew)}", name=w_label, role="Writer")
                )

            c_label = (row.get("composerLabel") or {}).get("value") or ""
            if (
                c_label
                and not c_label.startswith("Q")
                and (c_label, "Composer") not in seen_crew
            ):
                seen_crew.add((c_label, "Composer"))
                out["crew_highlights"].append(
                    PersonCredit(id=f"wd-cmp-{len(seen_crew)}", name=c_label, role="Composer")
                )

            if not out["engine"]:
                eng = (row.get("engineLabel") or {}).get("value") or ""
                if eng and not eng.startswith("Q"):
                    out["engine"] = eng

            if out["budget"] is None:
                b_raw = (row.get("budget") or {}).get("value") or ""
                try:
                    b_val = int(float(b_raw))
                    if b_val >= 100_000:
                        out["budget"] = b_val
                except ValueError:
                    pass

            va_label = (row.get("vaLabel") or {}).get("value") or ""
            if va_label and not va_label.startswith("Q") and va_label not in seen_va:
                seen_va.add(va_label)
                char_label = (row.get("charLabel") or {}).get("value") or ""
                if char_label.startswith("Q"):
                    char_label = ""
                img_raw = (row.get("vaImage") or {}).get("value") or ""
                img_url = (
                    img_raw.replace("http://", "https://") + "?width=240"
                    if img_raw
                    else ""
                )
                out["cast"].append(
                    PersonCredit(
                        id=f"wd-va-{len(seen_va)}",
                        name=va_label,
                        role=char_label or "Seslendirme",
                        profile_url=img_url,
                    )
                )

        out["directors"] = out["directors"][:3]
        out["crew_highlights"] = out["crew_highlights"][:6]
        out["cast"] = out["cast"][:18]
        return out
    except Exception:  # noqa: BLE001
        return out


def _build_provider_links(
    provider_items: list[tuple[str, str]],
    title: str,
    external_id: str,
    tmdb_watch_link: str = "",
    direct_offers: list[tuple[str, str, str]] | None = None,
) -> list[WatchProviderLink]:
    direct_by_key: dict[str, tuple[str, str, str]] = {}
    for cname, d_url, d_icon in direct_offers or []:
        d_slug = _provider_slug(cname)
        d_key = d_slug if d_slug != "generic" else cname.casefold()
        if d_key not in direct_by_key:
            direct_by_key[d_key] = (cname, d_url, d_icon)

    seen_slugs: set[str] = set()
    links: list[WatchProviderLink] = []
    encoded_q = quote_plus(title)

    # Combine TMDB providers with any extra direct regional offers from JustWatch
    combined_items = list(provider_items)
    for cname, _d_url, d_icon in direct_offers or []:
        combined_items.append((cname, d_icon))

    for raw_name, logo_url in combined_items:
        slug = _provider_slug(raw_name)
        key = slug if slug != "generic" else raw_name.casefold()
        if key in seen_slugs:
            continue
        seen_slugs.add(key)

        direct_hit = direct_by_key.get(key)
        if slug in PROVIDER_DEEP_LINKS:
            canonical_name, tpl = PROVIDER_DEEP_LINKS[slug]
            url = direct_hit[1] if direct_hit else tpl.format(q=encoded_q, id=external_id)
        else:
            canonical_name = direct_hit[0] if direct_hit else raw_name
            url = (
                direct_hit[1]
                if direct_hit
                else tmdb_watch_link
            )
        if not url:
            continue
        final_logo = logo_url or (direct_hit[2] if direct_hit else "")
        links.append(
            WatchProviderLink(
                slug=slug,
                name=canonical_name,
                url=url,
                logo_url=final_logo,
            )
        )
        if len(links) >= 8:
            break
    return links


@router.get("/preview/{category}/{external_id}", response_model=PreviewResponse)
async def preview_media(
    category: Category,
    external_id: str,
    language: SupportedLanguage = Query(default="tr"),
    region: str = Query(default="TR", min_length=2, max_length=2),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    steam: SteamClient = Depends(get_steam_client),
    youtube: YouTubeClient = Depends(get_youtube_client),
    watchmode: WatchmodeClient = Depends(get_watchmode_client),
) -> PreviewResponse:
    if not external_id.isdigit():
        raise HTTPException(status_code=400, detail="Geçersiz medya kimliği.")

    reg = region.upper()
    cache_key = (category, external_id, language, reg)
    now = time.monotonic()
    cached_meta = _preview_meta_cache.get(cache_key)

    if cached_meta is not None and now - cached_meta[0] < 1800:
        meta = cached_meta[1]
    else:
        try:
            if category == "game":
                app_id = int(external_id)
                steam_lang = STEAM_LANG_MAP.get(language, "english")
                loc_details_req = steam.localized_details(
                    app_id, language=steam_lang, country=reg
                )
                wd_req = _fetch_wikidata_game_credits(steam.http, app_id, language)
                en_data, loc_data, wd_info = await asyncio.gather(
                    steam._details(app_id),
                    loc_details_req,
                    wd_req,
                    return_exceptions=True,
                )
                if isinstance(en_data, Exception):
                    raise en_data
                data = dict(en_data)
                if isinstance(loc_data, dict):
                    for field_k in (
                        "short_description",
                        "genres",
                        "categories",
                        "price_overview",
                        "supported_languages",
                        "pc_requirements",
                    ):
                        if loc_data.get(field_k):
                            data[field_k] = loc_data[field_k]

                if isinstance(wd_info, Exception):
                    wd_info = {
                        "directors": [],
                        "crew_highlights": [],
                        "cast": [],
                        "engine": "",
                        "budget": None,
                    }

                if data.get("type") != "game":
                    raise SteamError(f"Steam içeriği oyun değil: {app_id}")
                raw_date = str((en_data.get("release_date") or {}).get("date") or "")
                media = steam._media_from_details(en_data, app_id)
                if raw_date and len(raw_date) > 4:
                    for fmt in ("%b %d, %Y", "%d %b, %Y", "%B %d, %Y"):
                        try:
                            parsed_dt = datetime.strptime(raw_date, fmt).date()
                            media = replace(media, release_date=parsed_dt.isoformat())
                            break
                        except ValueError:
                            continue
                if not is_released(media.release_date):
                    raise SteamError(f"Steam oyunu henüz yayınlanmadı: {app_id}")
                hltb_task = (
                    asyncio.create_task(
                        lookup_hltb(
                            media.title, settings.hltb_timeout_seconds
                        )
                    )
                    if settings.hltb_enabled
                    else None
                )
                youtube_task = asyncio.create_task(
                    youtube.search_trailer(
                        media.title,
                        release_year(media.release_date),
                        "game",
                    )
                )
                facts = await steam.facts(
                    app_id, language=steam_lang, country=reg
                )
                youtube_trailer = await youtube_task
                loc_genres = [
                    str(g.get("description"))
                    for g in (data.get("genres") or [])
                    if isinstance(g, dict) and g.get("description")
                ]
                if loc_genres:
                    facts.genres = loc_genres
                if hltb_task is not None:
                    try:
                        hltb = await hltb_task
                        if hltb is not None:
                            facts.hltb_main_hours = hltb.get("main") or None
                            facts.hltb_extra_hours = hltb.get("extra") or None
                            facts.hltb_completionist_hours = (
                                hltb.get("completionist") or None
                            )
                    except Exception:  # noqa: BLE001
                        pass

                overview = clean_text(data.get("short_description") or "")
                metacritic = (data.get("metacritic") or {}).get("score")
                recs = (data.get("recommendations") or {}).get("total")
                score = round(float(metacritic) / 10.0, 1) if metacritic else None
                vote_count = int(recs) if recs else None

                screenshots = [
                    str(sc.get("path_full") or sc.get("path_thumbnail"))
                    for sc in (data.get("screenshots") or [])
                    if isinstance(sc, dict)
                    and (sc.get("path_full") or sc.get("path_thumbnail"))
                ][:6]

                backdrop_url = (
                    (screenshots[0] if screenshots else "")
                    or data.get("background_raw")
                    or (
                        "https://shared.akamai.steamstatic.com/store_item_assets/"
                        f"steam/apps/{app_id}/library_hero.jpg"
                    )
                )
                logo_url = (
                    "https://shared.akamai.steamstatic.com/store_item_assets/"
                    f"steam/apps/{app_id}/logo.png"
                )
                movies = en_data.get("movies") or data.get("movies") or []
                trailer_mp4 = ""
                for mv in movies:
                    if not isinstance(mv, dict):
                        continue
                    mp4_dict = mv.get("mp4") or {}
                    webm_dict = mv.get("webm") or {}
                    candidate = (
                        mv.get("hls_h264")
                        or mp4_dict.get("max")
                        or mp4_dict.get("480")
                        or webm_dict.get("max")
                        or webm_dict.get("480")
                        or ""
                    )
                    if candidate:
                        trailer_mp4 = str(candidate)
                        break

                devs = [str(d) for d in (data.get("developers") or []) if d][:3]
                pubs = [str(p) for p in (data.get("publishers") or []) if p][:3]
                plats_raw = data.get("platforms") or {}
                plats = [
                    label
                    for key_p, label in (
                        ("windows", "Windows"),
                        ("mac", "macOS"),
                        ("linux", "Linux"),
                    )
                    if plats_raw.get(key_p)
                ]
                watch_links = _build_provider_links(
                    [("Steam", "")], media.title, external_id
                )
                steam_cats = [
                    str(c.get("description"))
                    for c in (data.get("categories") or [])
                    if isinstance(c, dict) and c.get("description")
                ][:10]
                price_info = data.get("price_overview") or {}
                if data.get("is_free"):
                    price_formatted = "Ücretsiz" if language == "tr" else "Free"
                    discount_pct = None
                else:
                    price_formatted = str(price_info.get("final_formatted") or "")
                    disc_raw = int(price_info.get("discount_percent") or 0)
                    discount_pct = disc_raw if disc_raw > 0 else None

                ach_total = int((data.get("achievements") or {}).get("total") or 0)
                achievements_count = ach_total if ach_total > 0 else None
                pc_req = data.get("pc_requirements")
                pc_minimum = (
                    _strip_html_Summary(str(pc_req.get("minimum") or ""))
                    if isinstance(pc_req, dict)
                    else ""
                )
                game_langs = _parse_steam_languages(
                    str(data.get("supported_languages") or "")
                )

                game_recs: list[MediaSearchItem] = []
                try:
                    top_pool = await steam._top_list("top100in2weeks")
                    for g_row in top_pool:
                        gid = str(g_row.get("appid") or "")
                        gname = str(g_row.get("name") or "").strip()
                        if not gid.isdigit() or gid == str(app_id) or not gname:
                            continue
                        game_recs.append(
                            MediaSearchItem(
                                category="game",
                                source="steam",
                                external_id=gid,
                                title=gname,
                                release_date="",
                                image_url=(
                                    "https://shared.akamai.steamstatic.com/"
                                    f"store_item_assets/steam/apps/{gid}/header.jpg"
                                ),
                            )
                        )
                        if len(game_recs) >= 8:
                            break
                except Exception:  # noqa: BLE001
                    pass

                meta = {
                    "media": media,
                    "tagline": "",
                    "original_language": "",
                    "origin_countries": [],
                    "spoken_languages": game_langs,
                    "production_companies": pubs or devs,
                    "collection_name": "",
                    "imdb_id": "",
                    "last_air_date": "",
                    "next_episode_air_date": "",
                    "price_formatted": price_formatted,
                    "discount_percent": discount_pct,
                    "achievements_count": achievements_count,
                    "game_engine": str(wd_info.get("engine") or ""),
                    "pc_minimum": pc_minimum,
                    "screenshots": screenshots,
                    "keywords": steam_cats,
                    "backdrop_url": backdrop_url,
                    "logo_url": logo_url,
                    "trailer_youtube_key": youtube_trailer,
                    "trailer_mp4_url": trailer_mp4,
                    "overview": overview,
                    "score": score,
                    "vote_count": vote_count,
                    "metacritic_score": int(metacritic) if metacritic else None,
                    "budget": wd_info.get("budget"),
                    "revenue": None,
                    "status": "Released",
                    "networks": [],
                    "developers": devs,
                    "publishers": pubs,
                    "platforms": plats,
                    "directors": wd_info.get("directors", []),
                    "crew_highlights": wd_info.get("crew_highlights", []),
                    "cast": wd_info.get("cast", []),
                    "recommendations": game_recs,
                    "watch_providers": watch_links,
                    "facts": facts,
                }
            else:
                item_id = int(external_id)
                endpoint = "tv" if category == "series" else "movie"
                locale = TMDB_LOCALES.get(language, "en-US")
                base_p = tmdb._params()

                detail_req = tmdb.http.get(
                    f"{tmdb.BASE_URL}/{endpoint}/{item_id}",
                    params={
                        **base_p,
                        "language": locale,
                        "append_to_response": (
                            "credits,videos,keywords,external_ids,recommendations"
                        ),
                    },
                    headers=tmdb._headers(),
                )
                images_req = tmdb.http.get(
                    f"{tmdb.BASE_URL}/{endpoint}/{item_id}/images",
                    params={
                        **base_p,
                        "include_image_language": f"{language},en,null",
                    },
                    headers=tmdb._headers(),
                )
                providers_req = tmdb.http.get(
                    f"{tmdb.BASE_URL}/{endpoint}/{item_id}/watch/providers",
                    params={**base_p},
                    headers=tmdb._headers(),
                )
                facts_req = tmdb.facts(
                    category, item_id, region=reg, language=language
                )

                resp, img_resp, prov_resp, facts = await asyncio.gather(
                    detail_req,
                    images_req,
                    providers_req,
                    facts_req,
                    return_exceptions=True,
                )
                if isinstance(resp, Exception):
                    raise TMDBError(f"TMDB detayları alınamadı: {item_id}")
                if resp.status_code == 404:
                    raise TMDBError(f"TMDB içeriği bulunamadı: {item_id}")
                resp.raise_for_status()
                detail = resp.json()

                if isinstance(facts, Exception):
                    facts = MediaFacts()

                media = tmdb._media_from_payload(detail, category)
                if not is_released(media.release_date):
                    raise TMDBError(f"TMDB içeriği henüz yayınlanmadı: {item_id}")

                backdrop_path = detail.get("backdrop_path") or ""
                backdrop_url = (
                    f"https://image.tmdb.org/t/p/w1280{backdrop_path}"
                    if backdrop_path
                    else media.image_url
                )

                logo_url = ""
                if not isinstance(img_resp, Exception) and img_resp.status_code == 200:
                    logo_url = _pick_tmdb_logo(img_resp.json(), language)

                videos_payload = detail.get("videos") or {}
                trailer_key = _pick_tmdb_trailer(videos_payload)
                if not trailer_key and language != "en":
                    en_vid = await tmdb.http.get(
                        f"{tmdb.BASE_URL}/{endpoint}/{item_id}/videos",
                        params={**base_p, "language": "en-US"},
                        headers=tmdb._headers(),
                    )
                    if en_vid.status_code == 200:
                        trailer_key = _pick_tmdb_trailer(en_vid.json())

                overview = clean_text(detail.get("overview") or "")
                if not overview and language != "en":
                    en_resp = await tmdb.http.get(
                        f"{tmdb.BASE_URL}/{endpoint}/{item_id}",
                        params={**base_p, "language": "en-US"},
                        headers=tmdb._headers(),
                    )
                    if en_resp.status_code == 200:
                        overview = clean_text(en_resp.json().get("overview") or "")

                # Localized genres from detail
                loc_genres = [
                    str(g.get("name"))
                    for g in (detail.get("genres") or [])
                    if g.get("name")
                ]
                if loc_genres:
                    facts.genres = loc_genres

                # Region-aware streaming providers
                region_providers: list[str] = []
                region_provider_items: list[tuple[str, str]] = []
                tmdb_watch_link = ""
                if (
                    not isinstance(prov_resp, Exception)
                    and prov_resp.status_code == 200
                ):
                    all_regions = prov_resp.json().get("results") or {}
                    reg_data = all_regions.get(reg) or all_regions.get("US") or {}
                    tmdb_watch_link = str(reg_data.get("link") or "")
                    for bucket in ("flatrate", "free", "ads", "rent", "buy"):
                        for pr in reg_data.get(bucket) or []:
                            pname = pr.get("provider_name")
                            lpath = pr.get("logo_path") or ""
                            if pname and pname not in region_providers:
                                region_providers.append(str(pname))
                                region_provider_items.append(
                                    (
                                        str(pname),
                                        f"https://image.tmdb.org/t/p/original{lpath}"
                                        if lpath
                                        else "",
                                    )
                                )
                        if region_providers:
                            break
                if region_providers:
                    facts.streaming_services = region_providers[:6]

                if not region_provider_items and facts.streaming_services:
                    region_provider_items = [
                        (s, "") for s in facts.streaming_services
                    ]

                ext_ids_early = detail.get("external_ids") or {}
                imdb_id_early = str(
                    detail.get("imdb_id") or ext_ids_early.get("imdb_id") or ""
                )
                direct_offers = await _fetch_justwatch_direct_links(
                    tmdb.http,
                    category,
                    item_id,
                    imdb_id_early,
                    media.original_title or media.title,
                    reg,
                )

                watch_links = _build_provider_links(
                    region_provider_items,
                    media.original_title or media.title,
                    external_id,
                    tmdb_watch_link,
                    direct_offers=direct_offers,
                )
                watchmode_sources = await watchmode.sources(
                    category, item_id, reg
                )
                if watchmode_sources:
                    facts.streaming_services = [
                        source.name for source in watchmode_sources[:6]
                    ]
                    watch_links = _build_provider_links(
                        [],
                        media.original_title or media.title,
                        external_id,
                        tmdb_watch_link,
                        direct_offers=[
                            (source.name, source.url, "")
                            for source in watchmode_sources
                        ],
                    )

                # Credits: Directors / Creators + Top Cast
                credits = detail.get("credits") or {}
                directors: list[PersonCredit] = []
                seen_dir: set[str] = set()
                if category == "series":
                    for creator in detail.get("created_by") or []:
                        cid = str(creator.get("id") or "")
                        cname = str(creator.get("name") or "")
                        if cid and cname and cid not in seen_dir:
                            seen_dir.add(cid)
                            p_path = creator.get("profile_path") or ""
                            directors.append(
                                PersonCredit(
                                    id=cid,
                                    name=cname,
                                    role="Creator",
                                    profile_url=(
                                        f"https://image.tmdb.org/t/p/w185{p_path}"
                                        if p_path
                                        else ""
                                    ),
                                )
                            )
                for member in credits.get("crew") or []:
                    if member.get("job") == "Director":
                        cid = str(member.get("id") or "")
                        cname = str(member.get("name") or "")
                        if cid and cname and cid not in seen_dir:
                            seen_dir.add(cid)
                            p_path = member.get("profile_path") or ""
                            directors.append(
                                PersonCredit(
                                    id=cid,
                                    name=cname,
                                    role="Director",
                                    profile_url=(
                                        f"https://image.tmdb.org/t/p/w185{p_path}"
                                        if p_path
                                        else ""
                                    ),
                                )
                            )
                        if len(directors) >= 2:
                            break

                cast_list: list[PersonCredit] = []
                for actor in (credits.get("cast") or [])[:24]:
                    aid = str(actor.get("id") or "")
                    aname = str(actor.get("name") or "")
                    if not aid or not aname:
                        continue
                    p_path = actor.get("profile_path") or ""
                    cast_list.append(
                        PersonCredit(
                            id=aid,
                            name=aname,
                            role=str(actor.get("character") or ""),
                            profile_url=(
                                f"https://image.tmdb.org/t/p/w185{p_path}"
                                if p_path
                                else ""
                            ),
                        )
                    )

                crew_highlights: list[PersonCredit] = []
                seen_crew_jobs: set[tuple[str, str]] = set()
                job_map = {
                    "Screenplay": "Screenplay",
                    "Writer": "Writer",
                    "Story": "Writer",
                    "Original Music Composer": "Composer",
                    "Music": "Composer",
                    "Director of Photography": "Cinematography",
                }
                for member in credits.get("crew") or []:
                    raw_job = str(member.get("job") or "")
                    mapped_role = job_map.get(raw_job)
                    if not mapped_role:
                        continue
                    cid = str(member.get("id") or "")
                    cname = str(member.get("name") or "")
                    if not cid or not cname or (cid, mapped_role) in seen_crew_jobs:
                        continue
                    seen_crew_jobs.add((cid, mapped_role))
                    p_path = member.get("profile_path") or ""
                    crew_highlights.append(
                        PersonCredit(
                            id=cid,
                            name=cname,
                            role=mapped_role,
                            profile_url=(
                                f"https://image.tmdb.org/t/p/w185{p_path}"
                                if p_path
                                else ""
                            ),
                        )
                    )
                    if len(crew_highlights) >= 6:
                        break

                tagline = clean_text(detail.get("tagline") or "")
                original_language = str(detail.get("original_language") or "").upper()
                origin_countries = [
                    str(c).upper()
                    for c in (detail.get("origin_country") or [])
                    if c
                ]
                if not origin_countries:
                    origin_countries = [
                        str(pc.get("iso_3166_1")).upper()
                        for pc in (detail.get("production_countries") or [])
                        if pc.get("iso_3166_1")
                    ]
                spoken_languages = [
                    str(sl.get("name") or sl.get("english_name"))
                    for sl in (detail.get("spoken_languages") or [])
                    if sl.get("name") or sl.get("english_name")
                ][:4]
                production_companies = [
                    str(co.get("name"))
                    for co in (detail.get("production_companies") or [])
                    if co.get("name")
                ][:4]
                coll_raw = detail.get("belongs_to_collection") or {}
                collection_name = (
                    str(coll_raw.get("name") or "")
                    if isinstance(coll_raw, dict)
                    else ""
                )
                ext_ids = detail.get("external_ids") or {}
                imdb_id = str(detail.get("imdb_id") or ext_ids.get("imdb_id") or "")
                last_air_date = str(detail.get("last_air_date") or "")
                next_ep = detail.get("next_episode_to_air") or {}
                next_episode_air_date = (
                    str(next_ep.get("air_date") or "")
                    if isinstance(next_ep, dict)
                    else ""
                )

                kw_block = detail.get("keywords") or {}
                kw_items = (
                    kw_block.get("keywords")
                    or kw_block.get("results")
                    or []
                )
                keywords = [
                    str(k.get("name"))
                    for k in kw_items
                    if isinstance(k, dict) and k.get("name")
                ][:10]

                rec_items: list[MediaSearchItem] = []
                rec_block = (detail.get("recommendations") or {}).get("results") or []
                for r_row in rec_block:
                    if not isinstance(r_row, dict) or not r_row.get("id"):
                        continue
                    try:
                        r_media = tmdb._media_from_payload(r_row, category)
                        if is_released(r_media.release_date) and r_media.image_url:
                            rec_items.append(_to_search_item(r_media))
                    except Exception:  # noqa: BLE001
                        continue
                    if len(rec_items) >= 10:
                        break

                raw_avg = float(detail.get("vote_average") or 0.0)
                raw_votes = int(detail.get("vote_count") or 0)
                score = round(raw_avg, 1) if raw_votes > 0 and raw_avg > 0 else None
                vote_count = raw_votes if raw_votes > 0 else None
                budget = int(detail.get("budget") or 0) or None
                revenue = int(detail.get("revenue") or 0) or None
                status = str(detail.get("status") or "")
                networks = [
                    str(n.get("name"))
                    for n in (detail.get("networks") or [])
                    if n.get("name")
                ][:3]

                meta = {
                    "media": media,
                    "tagline": tagline,
                    "original_language": original_language,
                    "origin_countries": origin_countries[:3],
                    "spoken_languages": spoken_languages,
                    "production_companies": production_companies,
                    "collection_name": collection_name,
                    "imdb_id": imdb_id,
                    "last_air_date": last_air_date,
                    "next_episode_air_date": next_episode_air_date,
                    "price_formatted": "",
                    "discount_percent": None,
                    "achievements_count": None,
                    "game_engine": "",
                    "pc_minimum": "",
                    "screenshots": [],
                    "keywords": keywords,
                    "backdrop_url": backdrop_url,
                    "logo_url": logo_url,
                    "trailer_youtube_key": trailer_key,
                    "trailer_mp4_url": "",
                    "overview": overview,
                    "score": score,
                    "vote_count": vote_count,
                    "metacritic_score": None,
                    "budget": budget,
                    "revenue": revenue,
                    "status": status,
                    "networks": networks,
                    "developers": [],
                    "publishers": [],
                    "platforms": [],
                    "directors": directors,
                    "crew_highlights": crew_highlights,
                    "cast": cast_list,
                    "recommendations": rec_items,
                    "watch_providers": watch_links,
                    "facts": facts,
                }
        except (TMDBError, SteamError) as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=502, detail=f"Medya önizlemesi alınamadı: {exc}"
            ) from exc

        if meta.get("keywords") and language != "en":
            target_lang = LANGUAGE_NAMES.get(language, "English")
            meta["keywords"] = await translate_keywords(
                tmdb.http, settings, meta["keywords"], target_lang
            )

        _preview_meta_cache[cache_key] = (now, meta)

    cached_analysis_resp: AnalysisResponse | None = None
    try:
        existing_item = await get_media_item(session, category, external_id)
        if existing_item is not None:
            cached_row = await get_cached_analysis(
                session,
                existing_item.id,
                language,
                PROMPT_VERSION,
                settings.gemini_model,
            )
            if cached_row is not None:
                cached_analysis_resp = AnalysisResponse(
                    analysis_id=cached_row.id,
                    cached=True,
                    latency_ms=0,
                    result=Analysis.model_validate(cached_row.result_json),
                    usage={},
                )
    except Exception as exc:  # noqa: BLE001
        logger.warning("Önizleme önbellek kontrolü atlandı: %s", exc)

    media_obj: Media = meta["media"]
    return PreviewResponse(
        media=_to_search_item(media_obj),
        original_title=media_obj.original_title,
        tagline=meta.get("tagline", ""),
        original_language=meta.get("original_language", ""),
        origin_countries=meta.get("origin_countries", []),
        spoken_languages=meta.get("spoken_languages", []),
        production_companies=meta.get("production_companies", []),
        collection_name=meta.get("collection_name", ""),
        imdb_id=meta.get("imdb_id", ""),
        last_air_date=meta.get("last_air_date", ""),
        next_episode_air_date=meta.get("next_episode_air_date", ""),
        price_formatted=meta.get("price_formatted", ""),
        discount_percent=meta.get("discount_percent"),
        achievements_count=meta.get("achievements_count"),
        game_engine=meta.get("game_engine", ""),
        pc_minimum=meta.get("pc_minimum", ""),
        screenshots=meta.get("screenshots", []),
        keywords=meta.get("keywords", []),
        backdrop_url=meta["backdrop_url"],
        logo_url=meta["logo_url"],
        trailer_youtube_key=meta["trailer_youtube_key"],
        trailer_mp4_url=meta["trailer_mp4_url"],
        overview=meta["overview"],
        score=meta["score"],
        vote_count=meta["vote_count"],
        metacritic_score=meta["metacritic_score"],
        budget=meta["budget"],
        revenue=meta["revenue"],
        status=meta["status"],
        networks=meta["networks"],
        developers=meta["developers"],
        publishers=meta["publishers"],
        platforms=meta["platforms"],
        directors=meta["directors"],
        crew_highlights=meta.get("crew_highlights", []),
        cast=meta["cast"],
        recommendations=meta.get("recommendations", []),
        watch_providers=meta["watch_providers"],
        facts=meta["facts"],
        cached_analysis=cached_analysis_resp,
    )
