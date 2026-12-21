type RetryOptions = {
  attempts?: number;
  baseDelayMs?: number;
};

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function sleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  const timer = window.setTimeout(() => {
    signal?.removeEventListener("abort", onAbort);
    resolve();
  }, ms);
  const onAbort = () => {
    window.clearTimeout(timer);
    reject(new DOMException("Aborted", "AbortError"));
  };
  signal?.addEventListener("abort", onAbort, { once: true });
  return promise;
}

function jitterMs(maxMs: number): number {
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return (buf[0] / 0x100000000) * maxMs;
  }
  return 0;
}

function computeBackoffMs(attempt: number, baseMs: number): number {
  return Math.min(baseMs * 2 ** attempt + jitterMs(150), 4000);
}

function retryDelay(attempt: number, response: Response, base: number): number {
  const retryAfter = Number(response.headers.get("retry-after"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 5000);
  }
  return computeBackoffMs(attempt, base);
}

export const AUTH_TOKEN_STORAGE_KEY = "mediapulse_auth_token";

export function getStoredAuthToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setStoredAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token && token.trim()) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim());
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function withOptionalAuthHeaders(
  input: RequestInfo | URL,
  init: RequestInit,
): RequestInit {
  const urlStr =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
  if (!urlStr.includes("/api/")) {
    return init;
  }
  const token = getStoredAuthToken();
  if (!token) {
    return init;
  }
  const headers = new Headers(init.headers);
  if (!headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return { ...init, headers };
}

/** Retries transient network/5xx/429 failures without retrying 4xx responses. */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  { attempts = 3, baseDelayMs = 350 }: RetryOptions = {},
): Promise<Response> {
  const requestInit = withOptionalAuthHeaders(input, init);
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(input, requestInit);
      if (!RETRYABLE_STATUS.has(response.status) || attempt === attempts - 1) {
        return response;
      }
      await response.text().catch(() => "");
      await sleep(retryDelay(attempt, response, baseDelayMs), init.signal);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      lastError = error;
      if (attempt === attempts - 1) throw error;
      await sleep(computeBackoffMs(attempt, baseDelayMs), init.signal);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("İstek başarısız.");
}
