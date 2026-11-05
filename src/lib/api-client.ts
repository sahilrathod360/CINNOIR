export class ApiClientError extends Error {
  readonly status?: number;
  readonly retryable: boolean;

  constructor(message: string, options: { status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = options.status;
    this.retryable = options.retryable ?? false;
  }
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

const pendingRequests = new Map<string, Promise<unknown>>();

const getRequestKey = (input: RequestInfo | URL, init?: RequestInit) =>
  `${typeof input === "string" ? input : input.toString()}|${init?.method || "GET"}|${init?.body || ""}`;

const isRetryableStatus = (status: number) => status === 408 || status === 425 || status === 429 || status >= 500;

export async function requestJson<T>(
  input: RequestInfo | URL,
  options: RequestOptions = {}
): Promise<T> {
  const { timeoutMs = 10_000, retries = 2, retryDelayMs = 250, signal, ...requestInit } = options;
  const key = getRequestKey(input, requestInit);
  const existing = pendingRequests.get(key);
  if (existing) return existing as Promise<T>;

  const request = (async () => {
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const controller = new AbortController();
      const abortFromCaller = () => controller.abort();
      signal?.addEventListener("abort", abortFromCaller, { once: true });
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(input, { ...requestInit, signal: controller.signal });
        if (!response.ok) {
          const retryable = isRetryableStatus(response.status);
          if (!retryable || attempt === retries) {
            throw new ApiClientError(`Request failed with status ${response.status}`, {
              status: response.status,
              retryable,
            });
          }
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs * 2 ** attempt));
          continue;
        }
        return (await response.json()) as T;
      } catch (error) {
        if (signal?.aborted) throw error;
        if (error instanceof ApiClientError && !error.retryable) throw error;
        if (attempt === retries) {
          throw error instanceof ApiClientError
            ? error
            : new ApiClientError("The request could not be completed.", { retryable: true });
        }
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * 2 ** attempt));
      } finally {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", abortFromCaller);
      }
    }
    throw new ApiClientError("The request could not be completed.");
  })();

  pendingRequests.set(key, request);
  try {
    return await request;
  } finally {
    pendingRequests.delete(key);
  }
}
