"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import {
  fetchWithRetry,
  getStoredAuthToken,
  setStoredAuthToken,
} from "@/lib/api";
import type {
  AuthConfigResponse,
  AuthResponse,
  AvatarColor,
  Category,
  EpisodesTrackerResponse,
  LibraryEntry,
  LibraryUpsertResponse,
  ListStatus,
  Media,
  PendingMediaAction,
  SupportedLanguage,
  UserProfile,
} from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const ENV_GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? "";
const PENDING_ACTION_KEY = "mediapulse_pending_action";

export function mediaLibraryKey(
  category: Category,
  externalId: string,
): string {
  return `${category}:${externalId}`;
}

export function avatarColorClasses(color: AvatarColor | string): string {
  switch (color) {
    case "emerald":
      return "bg-emerald-600 text-white";
    case "amber":
      return "bg-amber-500 text-zinc-950";
    case "rose":
      return "bg-rose-600 text-white";
    case "cyan":
      return "bg-cyan-600 text-white";
    case "violet":
      return "bg-violet-600 text-white";
    case "indigo":
    default:
      return "bg-indigo-600 text-white";
  }
}

export function userInitials(name: string, email: string): string {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function readPendingAction(): PendingMediaAction | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_ACTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingMediaAction;
    if (!parsed?.media?.external_id || !parsed?.media?.category) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePendingAction(action: PendingMediaAction | null): void {
  if (typeof window === "undefined") return;
  try {
    if (action) {
      window.sessionStorage.setItem(PENDING_ACTION_KEY, JSON.stringify(action));
    } else {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

type AuthContextValue = {
  user: UserProfile | null;
  authLoading: boolean;
  googleEnabled: boolean;
  googleClientId: string;
  libraryMap: Record<string, LibraryEntry>;
  libraryVersion: number;
  episodeBadgeCount: number;
  pendingAction: PendingMediaAction | null;
  clearPendingAction: () => void;
  login: (email: string, password: string) => Promise<string>;
  register: (payload: {
    email: string;
    password: string;
    display_name?: string;
    preferred_language?: SupportedLanguage;
  }) => Promise<string>;
  loginWithGoogle: (payload: {
    id_token?: string;
    access_token?: string;
  }) => Promise<string>;
  logout: () => void;
  updateProfile: (patch: {
    display_name?: string;
    avatar_color?: AvatarColor;
    preferred_language?: SupportedLanguage;
    history_enabled?: boolean;
  }) => Promise<UserProfile>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  toggleFavorite: (
    media: Media,
    returnPath?: string,
  ) => Promise<"added" | "removed" | "redirected">;
  updateListStatus: (
    media: Media,
    status: ListStatus,
    returnPath?: string,
  ) => Promise<"updated" | "redirected">;
  refreshLibrary: () => Promise<void>;
  refreshEpisodesBadge: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [googleClientId, setGoogleClientId] =
    useState<string>(ENV_GOOGLE_CLIENT_ID);
  const [libraryMap, setLibraryMap] = useState<Record<string, LibraryEntry>>(
    {},
  );
  const [libraryVersion, setLibraryVersion] = useState(0);
  const [episodeBadgeCount, setEpisodeBadgeCount] = useState(0);
  const [pendingAction, setPendingAction] =
    useState<PendingMediaAction | null>(null);

  const refreshLibrary = useCallback(async () => {
    const token = getStoredAuthToken();
    if (!token) {
      setLibraryMap({});
      return;
    }
    try {
      const res = await fetchWithRetry(`${API_URL}/api/profile/library`);
      if (!res.ok) return;
      const items = (await res.json()) as LibraryEntry[];
      const nextMap: Record<string, LibraryEntry> = {};
      for (const item of items) {
        nextMap[mediaLibraryKey(item.category, item.external_id)] = item;
      }
      setLibraryMap(nextMap);
      setLibraryVersion((v) => v + 1);
    } catch {
      // Non-fatal background sync failure
    }
  }, []);

  const refreshEpisodesBadge = useCallback(async () => {
    const token = getStoredAuthToken();
    if (!token) {
      setEpisodeBadgeCount(0);
      return;
    }
    try {
      const res = await fetchWithRetry(`${API_URL}/api/profile/episodes`);
      if (!res.ok) return;
      const data = (await res.json()) as EpisodesTrackerResponse;
      setEpisodeBadgeCount(data.badge_count ?? 0);
    } catch {
      // Non-fatal background sync failure
    }
  }, []);

  // Initial hydration: Google config + stored JWT + pending favorite action
  useEffect(() => {
    setPendingAction(readPendingAction());

    void (async () => {
      try {
        const cfgRes = await fetchWithRetry(`${API_URL}/api/auth/config`, {}, {
          attempts: 1,
        });
        if (cfgRes.ok) {
          const cfg = (await cfgRes.json()) as AuthConfigResponse;
          if (cfg.google_client_id?.trim()) {
            setGoogleClientId(cfg.google_client_id.trim());
          }
        }
      } catch {
        // Fallback to NEXT_PUBLIC_GOOGLE_CLIENT_ID if backend unreachable
      }
    })();

    const token = getStoredAuthToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }

    void (async () => {
      try {
        const meRes = await fetchWithRetry(`${API_URL}/api/auth/me`, {}, {
          attempts: 2,
        });
        if (!meRes.ok) {
          if (meRes.status === 401) {
            setStoredAuthToken(null);
            setUser(null);
          }
          return;
        }
        const profile = (await meRes.json()) as UserProfile;
        setUser(profile);
        await Promise.all([refreshLibrary(), refreshEpisodesBadge()]);
      } catch {
        // Keep token on transient offline error
      } finally {
        setAuthLoading(false);
      }
    })();
  }, [refreshEpisodesBadge, refreshLibrary]);

  const clearPendingAction = useCallback(() => {
    writePendingAction(null);
    setPendingAction(null);
  }, []);

  const completeAuthenticatedSession = useCallback(
    async (authData: AuthResponse): Promise<string> => {
      setStoredAuthToken(authData.access_token);
      setUser(authData.user);

      const pending = readPendingAction();
      let returnTo = "/";
      if (pending?.media) {
        returnTo = pending.return_to || "/";
        try {
          await fetchWithRetry(`${API_URL}/api/profile/library`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              category: pending.media.category,
              source: pending.media.source,
              external_id: pending.media.external_id,
              title: pending.media.title,
              release_date: pending.media.release_date ?? "",
              image_url: pending.media.image_url ?? "",
              is_favorite: pending.is_favorite ?? true,
              ...(pending.list_status
                ? { list_status: pending.list_status }
                : {}),
            }),
          });
        } catch {
          // Non-fatal if pending item sync fails
        } finally {
          writePendingAction(null);
          setPendingAction(null);
        }
      }

      await Promise.all([refreshLibrary(), refreshEpisodesBadge()]);
      return returnTo;
    },
    [refreshEpisodesBadge, refreshLibrary],
  );

  const login = useCallback(
    async (email: string, password: string): Promise<string> => {
      const res = await fetchWithRetry(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as AuthResponse & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "Giriş yapılamadı.");
      }
      return completeAuthenticatedSession(data);
    },
    [completeAuthenticatedSession],
  );

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      display_name?: string;
      preferred_language?: SupportedLanguage;
    }): Promise<string> => {
      const res = await fetchWithRetry(`${API_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as AuthResponse & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "Kayıt oluşturulamadı.");
      }
      return completeAuthenticatedSession(data);
    },
    [completeAuthenticatedSession],
  );

  const loginWithGoogle = useCallback(
    async (payload: {
      id_token?: string;
      access_token?: string;
    }): Promise<string> => {
      const res = await fetchWithRetry(`${API_URL}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as AuthResponse & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "Google ile giriş yapılamadı.");
      }
      return completeAuthenticatedSession(data);
    },
    [completeAuthenticatedSession],
  );

  const logout = useCallback(() => {
    setStoredAuthToken(null);
    setUser(null);
    setLibraryMap({});
    setEpisodeBadgeCount(0);
    setLibraryVersion((v) => v + 1);
  }, []);

  const updateProfile = useCallback(
    async (patch: {
      display_name?: string;
      avatar_color?: AvatarColor;
      preferred_language?: SupportedLanguage;
      history_enabled?: boolean;
    }): Promise<UserProfile> => {
      const res = await fetchWithRetry(`${API_URL}/api/auth/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as UserProfile & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "Profil güncellenemedi.");
      }
      setUser(data);
      return data;
    },
    [],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<void> => {
      const res = await fetchWithRetry(`${API_URL}/api/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      const data = (await res.json()) as AuthResponse & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "Şifre güncellenemedi.");
      }
      setStoredAuthToken(data.access_token);
      setUser(data.user);
    },
    [],
  );

  const toggleFavorite = useCallback(
    async (
      media: Media,
      returnPath?: string,
    ): Promise<"added" | "removed" | "redirected"> => {
      if (!user || !getStoredAuthToken()) {
        const action: PendingMediaAction = {
          media,
          is_favorite: true,
          return_to:
            returnPath ??
            (typeof window !== "undefined"
              ? `${window.location.pathname}${window.location.search}`
              : "/"),
        };
        writePendingAction(action);
        setPendingAction(action);
        router.push("/auth?mode=login&reason=favorite");
        return "redirected";
      }

      const key = mediaLibraryKey(media.category, media.external_id);
      const existing = libraryMap[key];
      const nextFav = !(existing?.is_favorite ?? false);

      const res = await fetchWithRetry(`${API_URL}/api/profile/library`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: media.category,
          source: media.source,
          external_id: media.external_id,
          title: media.title,
          release_date: media.release_date ?? "",
          image_url: media.image_url ?? "",
          is_favorite: nextFav,
        }),
      });
      const data = (await res.json()) as LibraryUpsertResponse & {
        detail?: string;
      };
      if (!res.ok) {
        throw new Error(data.detail ?? "Favori işlemi başarısız.");
      }

      setLibraryMap((prev) => {
        const copy = { ...prev };
        if (data.removed || !data.item) {
          delete copy[key];
        } else {
          copy[key] = data.item;
        }
        return copy;
      });
      setLibraryVersion((v) => v + 1);

      if (media.category === "series") {
        void refreshEpisodesBadge();
      }
      return nextFav ? "added" : "removed";
    },
    [libraryMap, refreshEpisodesBadge, router, user],
  );

  const updateListStatus = useCallback(
    async (
      media: Media,
      status: ListStatus,
      returnPath?: string,
    ): Promise<"updated" | "redirected"> => {
      if (!user || !getStoredAuthToken()) {
        const action: PendingMediaAction = {
          media,
          is_favorite: false,
          list_status: status === "none" ? "watchlist" : status,
          return_to:
            returnPath ??
            (typeof window !== "undefined"
              ? `${window.location.pathname}${window.location.search}`
              : "/"),
        };
        writePendingAction(action);
        setPendingAction(action);
        router.push("/auth?mode=login&reason=favorite");
        return "redirected";
      }

      const key = mediaLibraryKey(media.category, media.external_id);
      const existing = libraryMap[key];
      const res = await fetchWithRetry(`${API_URL}/api/profile/library`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: media.category,
          source: media.source,
          external_id: media.external_id,
          title: media.title,
          release_date: media.release_date ?? "",
          image_url: media.image_url ?? "",
          is_favorite: existing?.is_favorite ?? false,
          list_status: status,
        }),
      });
      const data = (await res.json()) as LibraryUpsertResponse & {
        detail?: string;
      };
      if (!res.ok) {
        throw new Error(data.detail ?? "Liste durumu güncellenemedi.");
      }

      setLibraryMap((prev) => {
        const copy = { ...prev };
        if (data.removed || !data.item) {
          delete copy[key];
        } else {
          copy[key] = data.item;
        }
        return copy;
      });
      setLibraryVersion((v) => v + 1);

      if (media.category === "series") {
        void refreshEpisodesBadge();
      }
      return "updated";
    },
    [libraryMap, refreshEpisodesBadge, router, user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      googleEnabled: Boolean(googleClientId),
      googleClientId,
      libraryMap,
      libraryVersion,
      episodeBadgeCount,
      pendingAction,
      clearPendingAction,
      login,
      register,
      loginWithGoogle,
      logout,
      updateProfile,
      changePassword,
      toggleFavorite,
      updateListStatus,
      refreshLibrary,
      refreshEpisodesBadge,
    }),
    [
      authLoading,
      changePassword,
      clearPendingAction,
      episodeBadgeCount,
      googleClientId,
      libraryMap,
      libraryVersion,
      login,
      loginWithGoogle,
      logout,
      pendingAction,
      refreshEpisodesBadge,
      refreshLibrary,
      register,
      toggleFavorite,
      updateListStatus,
      updateProfile,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
