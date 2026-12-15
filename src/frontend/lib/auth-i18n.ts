import type { SupportedLanguage } from "@/lib/types";

export type AuthProfileCopy = {
  signIn: string;
  signUp: string;
  signOut: string;
  myProfile: string;
  backToDiscover: string;
  authHeadingLogin: string;
  authSubLogin: string;
  authHeadingRegister: string;
  authSubRegister: string;
  displayNameLabel: string;
  displayNamePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  confirmPasswordLabel: string;
  confirmPasswordPlaceholder: string;
  submitLogin: string;
  submitRegister: string;
  continueWithGoogle: string;
  googleNotConfiguredHint: string;
  orDivider: string;
  noAccountPrompt: string;
  haveAccountPrompt: string;
  passwordMismatchError: string;
  passwordLengthError: string;
  pendingFavoriteBanner: string;
  addToFavorites: string;
  removeFromFavorites: string;
  favorited: string;
  watchlist: string;
  completed: string;
  clearListStatus: string;
  newEpisodesBadge: string;
  personalSectionTitle: string;
  profileSubtitle: string;
  tabOverview: string;
  tabLibrary: string;
  tabEpisodes: string;
  tabHistory: string;
  tabSettings: string;
  filterAll: string;
  filterFavorites: string;
  filterWatchlist: string;
  filterCompleted: string;
  recentEpisodesTitle: string;
  upcomingEpisodesTitle: string;
  trackedSeriesTitle: string;
  airedToday: string;
  airedDaysAgo: (days: number) => string;
  airsInDays: (days: number) => string;
  emptyRecommendations: string;
  emptyLibrary: string;
  emptyEpisodes: string;
  emptyHistory: string;
  clearAllHistory: string;
  historyEnabledLabel: string;
  historyEnabledDesc: string;
  historySearchTag: string;
  historyAnalyzeTag: string;
  saveProfile: string;
  profileSaved: string;
  avatarColorLabel: string;
  changePasswordTitle: string;
  currentPasswordLabel: string;
  newPasswordLabel: string;
  updatePasswordBtn: string;
  passwordUpdated: string;
};

export const AUTH_I18N: Record<SupportedLanguage, AuthProfileCopy> = {
  tr: {
    signIn: "Giriş Yap",
    signUp: "Kayıt Ol",
    signOut: "Çıkış Yap",
    myProfile: "Profilim",
    backToDiscover: "Keşfet'e Dön",
    authHeadingLogin: "Tekrar Hoş Geldin",
    authSubLogin:
      "Favorilerini, dizi yeni bölüm bildirimlerini ve sana özel önerileri görmek için giriş yap.",
    authHeadingRegister: "Kişisel Profilini Oluştur",
    authSubRegister:
      "Film, dizi ve oyunlarını favorile; takip ettiğin dizilerin yeni bölümlerini ve kişisel önerilerini kaçırma.",
    displayNameLabel: "Görünen Ad",
    displayNamePlaceholder: "Örn. Ahmet Can",
    emailLabel: "E-posta Adresi",
    emailPlaceholder: "ornek@eposta.com",
    passwordLabel: "Şifre",
    passwordPlaceholder: "En az 8 karakter",
    confirmPasswordLabel: "Şifre Tekrar",
    confirmPasswordPlaceholder: "Şifreni tekrar gir",
    submitLogin: "Oturum Aç",
    submitRegister: "Hesap Oluştur",
    continueWithGoogle: "Google ile Devam Et",
    googleNotConfiguredHint:
      "Google girişini aktif etmek için .env dosyasına GOOGLE_CLIENT_ID değerini yapıştırın.",
    orDivider: "veya e-posta ile",
    noAccountPrompt: "Hesabın yok mu?",
    haveAccountPrompt: "Zaten hesabın var mı?",
    passwordMismatchError: "Şifreler birbiriyle eşleşmiyor.",
    passwordLengthError: "Şifre en az 8 karakter olmalıdır.",
    pendingFavoriteBanner:
      "Giriş yaptığında veya kayıt olduğunda bu yapım otomatik olarak listenize eklenecek:",
    addToFavorites: "Favorilere Ekle",
    removeFromFavorites: "Favorilerden Çıkar",
    favorited: "Favorilerde",
    watchlist: "Sonra İzle / Oyna",
    completed: "İzledim / Bitirdim",
    clearListStatus: "Listeden Kaldır",
    newEpisodesBadge: "Yeni bölüm bildirimi",
    personalSectionTitle: "Sana Özel Keşif",
    profileSubtitle:
      "Favorilerin, izleme/oynama listelerin, dizi yeni bölüm takibin ve kişisel önerilerin",
    tabOverview: "Sana Özel",
    tabLibrary: "Listelerim & Favoriler",
    tabEpisodes: "Yeni Bölümler",
    tabHistory: "Arama & İnceleme Geçmişi",
    tabSettings: "Profil Ayarları",
    filterAll: "Tümü",
    filterFavorites: "Favorilerim",
    filterWatchlist: "Sonra İzle / Oyna",
    filterCompleted: "Tamamlananlar",
    recentEpisodesTitle: "Son Yayınlanan Yeni Bölümler",
    upcomingEpisodesTitle: "Yaklaşan Bölümler",
    trackedSeriesTitle: "Takip Ettiğim Tüm Diziler",
    airedToday: "Bugün yayınlandı",
    airedDaysAgo: (d) => `${d} gün önce yayınlandı`,
    airsInDays: (d) => (d === 0 ? "Bugün yayınlanıyor" : `${d} gün sonra yeni bölüm`),
    emptyRecommendations:
      "Henüz sana özel öneri oluşturacak favori veya arama kaydın yok. Ana sayfadan birkaç film, dizi veya oyun favorileyerek başla!",
    emptyLibrary: "Bu filtrede henüz kayıtlı bir film, dizi veya oyun bulunmuyor.",
    emptyEpisodes:
      "Henüz favorilediğin veya listene eklediğin bir dizi yok. Bir diziyi favorilediğinde yeni bölümleri burada otomatik takip edilir.",
    emptyHistory: "Henüz kayıtlı bir arama veya analiz geçmişin bulunmuyor.",
    clearAllHistory: "Tüm Geçmişi Temizle",
    historyEnabledLabel: "Arama ve İnceleme Geçmişini Kaydet",
    historyEnabledDesc:
      "Açık olduğunda aramaların ve incelediğin yapımlar sana özel önerileri güçlendirmek için kaydedilir.",
    historySearchTag: "Arama",
    historyAnalyzeTag: "İncelendi",
    saveProfile: "Değişiklikleri Kaydet",
    profileSaved: "Profil bilgilerin güncellendi.",
    avatarColorLabel: "Profil Rengi",
    changePasswordTitle: "Şifre Güncelle",
    currentPasswordLabel: "Mevcut Şifre",
    newPasswordLabel: "Yeni Şifre",
    updatePasswordBtn: "Şifreyi Güncelle",
    passwordUpdated: "Şifren başarıyla güncellendi.",
  },
  en: {
    signIn: "Sign In",
    signUp: "Sign Up",
    signOut: "Sign Out",
    myProfile: "My Profile",
    backToDiscover: "Back to Discover",
    authHeadingLogin: "Welcome Back",
    authSubLogin:
      "Sign in to access your favorites, new episode alerts, and personalized recommendations.",
    authHeadingRegister: "Create Your Personal Profile",
    authSubRegister:
      "Save favorite movies, series, and games; track new episodes and get tailored picks.",
    displayNameLabel: "Display Name",
    displayNamePlaceholder: "e.g. Alex Mercer",
    emailLabel: "Email Address",
    emailPlaceholder: "you@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "At least 8 characters",
    confirmPasswordLabel: "Confirm Password",
    confirmPasswordPlaceholder: "Re-enter your password",
    submitLogin: "Sign In",
    submitRegister: "Create Account",
    continueWithGoogle: "Continue with Google",
    googleNotConfiguredHint:
      "Paste GOOGLE_CLIENT_ID into your .env file to activate Google Sign-In.",
    orDivider: "or with email",
    noAccountPrompt: "Don't have an account?",
    haveAccountPrompt: "Already have an account?",
    passwordMismatchError: "Passwords do not match.",
    passwordLengthError: "Password must be at least 8 characters.",
    pendingFavoriteBanner:
      "Once you sign in or register, this title will automatically be saved to your list:",
    addToFavorites: "Add to Favorites",
    removeFromFavorites: "Remove from Favorites",
    favorited: "Favorited",
    watchlist: "Watch / Play Later",
    completed: "Completed",
    clearListStatus: "Clear Status",
    newEpisodesBadge: "New episode alert",
    personalSectionTitle: "For You",
    profileSubtitle:
      "Your favorites, watchlists, new series episode tracker, and tailored picks",
    tabOverview: "For You",
    tabLibrary: "Favorites & Lists",
    tabEpisodes: "New Episodes",
    tabHistory: "Search & View History",
    tabSettings: "Profile Settings",
    filterAll: "All",
    filterFavorites: "Favorites",
    filterWatchlist: "Watch / Play Later",
    filterCompleted: "Completed",
    recentEpisodesTitle: "Recently Aired Episodes",
    upcomingEpisodesTitle: "Upcoming Episodes",
    trackedSeriesTitle: "All Tracked Series",
    airedToday: "Aired today",
    airedDaysAgo: (d) => `Aired ${d}d ago`,
    airsInDays: (d) => (d === 0 ? "Airing today" : `Airs in ${d}d`),
    emptyRecommendations:
      "Favorite a few movies, series, or games or run a search to unlock personalized recommendations!",
    emptyLibrary: "No saved movies, series, or games match this filter yet.",
    emptyEpisodes:
      "Favorite or watchlist any TV series to automatically track its new and upcoming episodes here.",
    emptyHistory: "No search or analysis history recorded yet.",
    clearAllHistory: "Clear All History",
    historyEnabledLabel: "Save Search & Analysis History",
    historyEnabledDesc:
      "When enabled, your searches and analyzed titles help personalize your recommendations.",
    historySearchTag: "Search",
    historyAnalyzeTag: "Analyzed",
    saveProfile: "Save Changes",
    profileSaved: "Profile updated.",
    avatarColorLabel: "Avatar Color",
    changePasswordTitle: "Update Password",
    currentPasswordLabel: "Current Password",
    newPasswordLabel: "New Password",
    updatePasswordBtn: "Update Password",
    passwordUpdated: "Password updated successfully.",
  },
  zh: {
    signIn: "登录",
    signUp: "注册",
    signOut: "退出登录",
    myProfile: "我的主页",
    backToDiscover: "返回发现页",
    authHeadingLogin: "欢迎回来",
    authSubLogin: "登录以查看收藏、剧集更新提醒和专属推荐。",
    authHeadingRegister: "创建个人档案",
    authSubRegister: "收藏喜爱的电影、剧集与游戏，追踪最新剧集并获取个性化推荐。",
    displayNameLabel: "昵称",
    displayNamePlaceholder: "例如：小明",
    emailLabel: "电子邮箱",
    emailPlaceholder: "you@example.com",
    passwordLabel: "密码",
    passwordPlaceholder: "至少 8 个字符",
    confirmPasswordLabel: "确认密码",
    confirmPasswordPlaceholder: "再次输入密码",
    submitLogin: "登录",
    submitRegister: "创建账号",
    continueWithGoogle: "通过 Google 继续",
    googleNotConfiguredHint: "请在 .env 中填入 GOOGLE_CLIENT_ID 以启用 Google 登录。",
    orDivider: "或使用邮箱",
    noAccountPrompt: "还没有账号？",
    haveAccountPrompt: "已有账号？",
    passwordMismatchError: "两次输入的密码不一致。",
    passwordLengthError: "密码至少需要 8 个字符。",
    pendingFavoriteBanner: "登录或注册后，该作品将自动加入你的收藏列表：",
    addToFavorites: "加入收藏",
    removeFromFavorites: "取消收藏",
    favorited: "已收藏",
    watchlist: "稍后观看 / 游玩",
    completed: "已看完 / 已通关",
    clearListStatus: "清除状态",
    newEpisodesBadge: "新剧集提醒",
    personalSectionTitle: "为你精选",
    profileSubtitle: "你的收藏列表、剧集更新追踪与个性化推荐",
    tabOverview: "为你推荐",
    tabLibrary: "收藏与清单",
    tabEpisodes: "最新剧集",
    tabHistory: "搜索与浏览记录",
    tabSettings: "个人设置",
    filterAll: "全部",
    filterFavorites: "我的收藏",
    filterWatchlist: "待看 / 待玩",
    filterCompleted: "已完成",
    recentEpisodesTitle: "近期更新剧集",
    upcomingEpisodesTitle: "即将播出剧集",
    trackedSeriesTitle: "追踪中的全部剧集",
    airedToday: "今日已播",
    airedDaysAgo: (d) => `${d} 天前播出`,
    airsInDays: (d) => (d === 0 ? "今日播出" : `${d} 天后播出`),
    emptyRecommendations: "收藏几部电影、剧集或游戏后，即可开启专属推荐！",
    emptyLibrary: "当前筛选下暂无内容。",
    emptyEpisodes: "收藏任意剧集后，这里会自动追踪最新与即将播出的剧集。",
    emptyHistory: "暂无搜索或分析历史记录。",
    clearAllHistory: "清空全部历史",
    historyEnabledLabel: "保存搜索与浏览历史",
    historyEnabledDesc: "开启后将根据你的搜索和分析记录优化推荐结果。",
    historySearchTag: "搜索",
    historyAnalyzeTag: "已分析",
    saveProfile: "保存更改",
    profileSaved: "个人资料已更新。",
    avatarColorLabel: "头像颜色",
    changePasswordTitle: "修改密码",
    currentPasswordLabel: "当前密码",
    newPasswordLabel: "新密码",
    updatePasswordBtn: "更新密码",
    passwordUpdated: "密码已成功更新。",
  },
  hi: {
    signIn: "साइन इन",
    signUp: "पंजीकरण करें",
    signOut: "साइन आउट",
    myProfile: "मेरी प्रोफ़ाइल",
    backToDiscover: "डिस्कवर पर वापस जाएँ",
    authHeadingLogin: "वापसी पर स्वागत है",
    authSubLogin:
      "अपनी पसंदीदा सूची, नए एपिसोड अलर्ट और व्यक्तिगत सुझाव देखने के लिए साइन इन करें।",
    authHeadingRegister: "अपनी व्यक्तिगत प्रोफ़ाइल बनाएँ",
    authSubRegister:
      "फ़िल्में, सीरीज़ और गेम पसंदीदा में जोड़ें; नए एपिसोड और सुझाव पाएँ।",
    displayNameLabel: "प्रदर्शित नाम",
    displayNamePlaceholder: "उदा. आरव",
    emailLabel: "ईमेल पता",
    emailPlaceholder: "you@example.com",
    passwordLabel: "पासवर्ड",
    passwordPlaceholder: "कम से कम 8 अक्षर",
    confirmPasswordLabel: "पासवर्ड की पुष्टि करें",
    confirmPasswordPlaceholder: "पासवर्ड दोबारा दर्ज करें",
    submitLogin: "साइन इन करें",
    submitRegister: "खाता बनाएँ",
    continueWithGoogle: "Google के साथ जारी रखें",
    googleNotConfiguredHint:
      "Google लॉगिन सक्रिय करने के लिए .env में GOOGLE_CLIENT_ID जोड़ें।",
    orDivider: "या ईमेल से",
    noAccountPrompt: "खाता नहीं है?",
    haveAccountPrompt: "पहले से खाता है?",
    passwordMismatchError: "पासवर्ड मेल नहीं खाते।",
    passwordLengthError: "पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।",
    pendingFavoriteBanner:
      "साइन इन या पंजीकरण करते ही यह शीर्षक आपकी सूची में स्वतः जुड़ जाएगा:",
    addToFavorites: "पसंदीदा में जोड़ें",
    removeFromFavorites: "पसंदीदा से हटाएँ",
    favorited: "पसंदीदा",
    watchlist: "बाद में देखें / खेलें",
    completed: "पूर्ण किया",
    clearListStatus: "स्थिति हटाएँ",
    newEpisodesBadge: "नया एपिसोड अलर्ट",
    personalSectionTitle: "आपके लिए",
    profileSubtitle: "आपकी पसंदीदा सूची, नए एपिसोड ट्रैकर और व्यक्तिगत सुझाव",
    tabOverview: "आपके लिए",
    tabLibrary: "पसंदीदा और सूचियाँ",
    tabEpisodes: "नए एपिसोड",
    tabHistory: "खोज व इतिहास",
    tabSettings: "प्रोफ़ाइल सेटिंग्स",
    filterAll: "सभी",
    filterFavorites: "पसंदीदा",
    filterWatchlist: "बाद में देखें / खेलें",
    filterCompleted: "पूर्ण",
    recentEpisodesTitle: "हाल ही में प्रसारित एपिसोड",
    upcomingEpisodesTitle: "आगामी एपिसोड",
    trackedSeriesTitle: "ट्रैक की गई सभी सीरीज़",
    airedToday: "आज प्रसारित",
    airedDaysAgo: (d) => `${d} दिन पहले प्रसारित`,
    airsInDays: (d) => (d === 0 ? "आज प्रसारित होगा" : `${d} दिन में नया एपिसोड`),
    emptyRecommendations:
      "व्यक्तिगत सुझाव पाने के लिए कुछ फ़िल्में, सीरीज़ या गेम पसंदीदा में जोड़ें!",
    emptyLibrary: "इस फ़िल्टर में अभी कोई सामग्री सहेजी नहीं गई है।",
    emptyEpisodes:
      "किसी सीरीज़ को पसंदीदा में जोड़ें ताकि उसके नए एपिसोड यहाँ ट्रैक हो सकें।",
    emptyHistory: "अभी कोई खोज या विश्लेषण इतिहास नहीं है।",
    clearAllHistory: "सारा इतिहास साफ़ करें",
    historyEnabledLabel: "खोज और विश्लेषण इतिहास सहेजें",
    historyEnabledDesc: "चालू रहने पर आपकी खोजें बेहतर सुझाव देने में मदद करती हैं।",
    historySearchTag: "खोज",
    historyAnalyzeTag: "विश्लेषित",
    saveProfile: "परिवर्तन सहेजें",
    profileSaved: "प्रोफ़ाइल अपडेट हो गई।",
    avatarColorLabel: "अवतार रंग",
    changePasswordTitle: "पासवर्ड बदलें",
    currentPasswordLabel: "वर्तमान पासवर्ड",
    newPasswordLabel: "नया पासवर्ड",
    updatePasswordBtn: "पासवर्ड अपडेट करें",
    passwordUpdated: "पासवर्ड सफलतापूर्वक अपडेट हो गया।",
  },
  es: {
    signIn: "Iniciar Sesión",
    signUp: "Registrarse",
    signOut: "Cerrar Sesión",
    myProfile: "Mi Perfil",
    backToDiscover: "Volver a Explorar",
    authHeadingLogin: "Bienvenido de Nuevo",
    authSubLogin:
      "Inicia sesión para ver tus favoritos, alertas de nuevos episodios y recomendaciones.",
    authHeadingRegister: "Crea Tu Perfil Personal",
    authSubRegister:
      "Guarda películas, series y juegos favoritos; sigue nuevos episodios y recibe recomendaciones.",
    displayNameLabel: "Nombre Visible",
    displayNamePlaceholder: "Ej. Sofía Martín",
    emailLabel: "Correo Electrónico",
    emailPlaceholder: "tu@correo.com",
    passwordLabel: "Contraseña",
    passwordPlaceholder: "Mínimo 8 caracteres",
    confirmPasswordLabel: "Confirmar Contraseña",
    confirmPasswordPlaceholder: "Repite tu contraseña",
    submitLogin: "Iniciar Sesión",
    submitRegister: "Crear Cuenta",
    continueWithGoogle: "Continuar con Google",
    googleNotConfiguredHint:
      "Pega GOOGLE_CLIENT_ID en tu archivo .env para activar el inicio con Google.",
    orDivider: "o con correo",
    noAccountPrompt: "¿No tienes cuenta?",
    haveAccountPrompt: "¿Ya tienes cuenta?",
    passwordMismatchError: "Las contraseñas no coinciden.",
    passwordLengthError: "La contraseña debe tener al menos 8 caracteres.",
    pendingFavoriteBanner:
      "Al iniciar sesión o registrarte, este título se añadirá automáticamente a tu lista:",
    addToFavorites: "Añadir a Favoritos",
    removeFromFavorites: "Quitar de Favoritos",
    favorited: "En Favoritos",
    watchlist: "Ver / Jugar Después",
    completed: "Completado",
    clearListStatus: "Quitar Estado",
    newEpisodesBadge: "Alerta de nuevo episodio",
    personalSectionTitle: "Para Ti",
    profileSubtitle:
      "Tus favoritos, listas, seguimiento de episodios y recomendaciones personalizadas",
    tabOverview: "Para Ti",
    tabLibrary: "Favoritos y Listas",
    tabEpisodes: "Nuevos Episodios",
    tabHistory: "Historial",
    tabSettings: "Ajustes de Perfil",
    filterAll: "Todos",
    filterFavorites: "Favoritos",
    filterWatchlist: "Ver / Jugar Después",
    filterCompleted: "Completados",
    recentEpisodesTitle: "Episodios Emitidos Recientemente",
    upcomingEpisodesTitle: "Próximos Episodios",
    trackedSeriesTitle: "Todas las Series Seguidas",
    airedToday: "Emitido hoy",
    airedDaysAgo: (d) => `Emitido hace ${d}d`,
    airsInDays: (d) => (d === 0 ? "Se emite hoy" : `Nuevo episodio en ${d}d`),
    emptyRecommendations:
      "¡Añade películas, series o juegos a tus favoritos para recibir recomendaciones personalizadas!",
    emptyLibrary: "Aún no hay títulos guardados en este filtro.",
    emptyEpisodes:
      "Marca una serie como favorita para seguir automáticamente sus nuevos episodios aquí.",
    emptyHistory: "Aún no hay historial de búsquedas o análisis.",
    clearAllHistory: "Borrar Todo el Historial",
    historyEnabledLabel: "Guardar Historial de Búsqueda y Análisis",
    historyEnabledDesc:
      "Cuando está activo, tus búsquedas ayudan a mejorar tus recomendaciones personales.",
    historySearchTag: "Búsqueda",
    historyAnalyzeTag: "Analizado",
    saveProfile: "Guardar Cambios",
    profileSaved: "Perfil actualizado.",
    avatarColorLabel: "Color de Avatar",
    changePasswordTitle: "Actualizar Contraseña",
    currentPasswordLabel: "Contraseña Actual",
    newPasswordLabel: "Nueva Contraseña",
    updatePasswordBtn: "Actualizar Contraseña",
    passwordUpdated: "Contraseña actualizada correctamente.",
  },
  ar: {
    signIn: "تسجيل الدخول",
    signUp: "إنشاء حساب",
    signOut: "تسجيل الخروج",
    myProfile: "ملفي الشخصي",
    backToDiscover: "العودة للاستكشاف",
    authHeadingLogin: "مرحباً بعودتك",
    authSubLogin:
      "سجّل الدخول للوصول إلى مفضلاتك وتنبيهات الحلقات الجديدة والتوصيات المخصصة لك.",
    authHeadingRegister: "أنشئ ملفك الشخصي",
    authSubRegister:
      "احفظ الأفلام والمسلسلات والألعاب المفضلة لديك وتابع الحلقات الجديدة والتوصيات.",
    displayNameLabel: "الاسم المعروض",
    displayNamePlaceholder: "مثال: أحمد",
    emailLabel: "البريد الإلكتروني",
    emailPlaceholder: "you@example.com",
    passwordLabel: "كلمة المرور",
    passwordPlaceholder: "8 أحرف على الأقل",
    confirmPasswordLabel: "تأكيد كلمة المرور",
    confirmPasswordPlaceholder: "أعد إدخال كلمة المرور",
    submitLogin: "تسجيل الدخول",
    submitRegister: "إنشاء الحساب",
    continueWithGoogle: "المتابعة باستخدام Google",
    googleNotConfiguredHint:
      "أضف GOOGLE_CLIENT_ID في ملف .env لتفعيل تسجيل الدخول عبر Google.",
    orDivider: "أو عبر البريد الإلكتروني",
    noAccountPrompt: "ليس لديك حساب؟",
    haveAccountPrompt: "لديك حساب بالفعل؟",
    passwordMismatchError: "كلمتا المرور غير متطابقتين.",
    passwordLengthError: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    pendingFavoriteBanner:
      "بمجرد تسجيل الدخول أو إنشاء حساب، ستُضاف هذه المادة تلقائياً إلى قائمتك:",
    addToFavorites: "إضافة إلى المفضلة",
    removeFromFavorites: "إزالة من المفضلة",
    favorited: "في المفضلة",
    watchlist: "مشاهدة / لعب لاحقاً",
    completed: "مكتمل",
    clearListStatus: "إزالة الحالة",
    newEpisodesBadge: "تنبيه حلقة جديدة",
    personalSectionTitle: "مخصص لك",
    profileSubtitle: "مفضلاتك وقوائمك ومتابعة الحلقات الجديدة والتوصيات الخاصة بك",
    tabOverview: "موصى به لك",
    tabLibrary: "المفضلة والقوائم",
    tabEpisodes: "حلقات جديدة",
    tabHistory: "سجل البحث والاستعراض",
    tabSettings: "إعدادات الملف الشخصي",
    filterAll: "الكل",
    filterFavorites: "المفضلة",
    filterWatchlist: "لاحقاً",
    filterCompleted: "المكتملة",
    recentEpisodesTitle: "حلقات عُرضت مؤخراً",
    upcomingEpisodesTitle: "حلقات قادمة",
    trackedSeriesTitle: "جميع المسلسلات المتابعة",
    airedToday: "عُرضت اليوم",
    airedDaysAgo: (d) => `عُرضت قبل ${d} يوم`,
    airsInDays: (d) => (d === 0 ? "تُعرض اليوم" : `حلقة جديدة خلال ${d} يوم`),
    emptyRecommendations:
      "أضف بعض الأفلام أو المسلسلات أو الألعاب إلى المفضلة لتفعيل التوصيات المخصصة لك!",
    emptyLibrary: "لا توجد عناوين محفوظة ضمن هذا التصنيف بعد.",
    emptyEpisodes:
      "أضف أي مسلسل إلى المفضلة لمتابعة حلقاته الجديدة والقادمة تلقائياً هنا.",
    emptyHistory: "لا يوجد سجل بحث أو تحليل حتى الآن.",
    clearAllHistory: "مسح السجل بالكامل",
    historyEnabledLabel: "حفظ سجل البحث والتحليل",
    historyEnabledDesc:
      "عند التفعيل، تساعد عمليات البحث والعناوين التي استعرضتها في تحسين توصياتك.",
    historySearchTag: "بحث",
    historyAnalyzeTag: "تم تحليله",
    saveProfile: "حفظ التغييرات",
    profileSaved: "تم تحديث الملف الشخصي.",
    avatarColorLabel: "لون الصورة الرمزية",
    changePasswordTitle: "تحديث كلمة المرور",
    currentPasswordLabel: "كلمة المرور الحالية",
    newPasswordLabel: "كلمة المرور الجديدة",
    updatePasswordBtn: "تحديث كلمة المرور",
    passwordUpdated: "تم تحديث كلمة المرور بنجاح.",
  },
};
