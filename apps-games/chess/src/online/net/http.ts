import type { WireMatch } from "../wire";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** An error answer of the API, or a network failure (`status` 0). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** The current match the server attached, e.g. on a stale move. */
    readonly match: WireMatch | null = null,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }
}

export interface HttpDeps {
  readonly base: string;
  readonly fetch: FetchLike;
  /** The Bearer token to send, or null for an unauthenticated call. */
  readonly token: () => Promise<string | null>;
  /** Called after a 401 so the caller can refresh; the request is then retried once. */
  readonly onUnauthorized?: () => Promise<boolean>;
  readonly timeoutMs?: number;
}

export interface Http {
  request<T>(method: string, path: string, body?: unknown, auth?: boolean): Promise<T>;
}

const DEFAULT_TIMEOUT_MS = 12_000;

const parseError = async (response: Response): Promise<ApiError> => {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const record = (typeof payload === "object" && payload !== null ? payload : {}) as {
    error?: unknown;
    match?: WireMatch;
  };
  const detail =
    typeof record.error === "object" && record.error !== null
      ? (record.error as { code?: unknown; message?: unknown })
      : {};
  const code = typeof detail.code === "string" ? detail.code : `http_${response.status}`;
  const message =
    typeof detail.message === "string"
      ? detail.message
      : typeof record.error === "string"
        ? record.error
        : `Request failed with status ${response.status}`;
  return new ApiError(response.status, code, message, record.match ?? null);
};

export const createHttp = (deps: HttpDeps): Http => {
  const attempt = async <T>(
    method: string,
    path: string,
    body: unknown,
    auth: boolean,
  ): Promise<{ ok: true; value: T } | { ok: false; error: ApiError }> => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth) {
      const token = await deps.token();
      if (token !== null) headers.Authorization = `Bearer ${token}`;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    try {
      const response = await deps.fetch(`${deps.base}${path}`, {
        method,
        headers,
        signal: controller.signal,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (!response.ok) return { ok: false, error: await parseError(response) };
      return { ok: true, value: (await response.json()) as T };
    } catch (error) {
      const aborted = error instanceof Error && error.name === "AbortError";
      return {
        ok: false,
        error: new ApiError(
          0,
          aborted ? "network_timeout" : "network_error",
          aborted ? "The server took too long to answer" : "The server could not be reached",
        ),
      };
    } finally {
      clearTimeout(timer);
    }
  };
  return {
    async request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
      let result = await attempt<T>(method, path, body, auth);
      if (!result.ok && result.error.status === 401 && auth && deps.onUnauthorized) {
        if (await deps.onUnauthorized()) result = await attempt<T>(method, path, body, auth);
      }
      if (!result.ok) throw result.error;
      return result.value;
    },
  };
};
