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

function retryDelay(attempt: number, response: Response, base: number): number {
  const retryAfter = Number(response.headers.get("retry-after"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 5000);
  }
  return Math.min(base * 2 ** attempt + Math.random() * 150, 4000);
}

/** Retries transient network/5xx/429 failures without retrying 4xx responses. */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  { attempts = 3, baseDelayMs = 350 }: RetryOptions = {},
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(input, init);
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
      await sleep(
        Math.min(baseDelayMs * 2 ** attempt + Math.random() * 150, 4000),
        init.signal,
      );
    }
  }
  throw lastError instanceof Error ? lastError : new Error("İstek başarısız.");
}
