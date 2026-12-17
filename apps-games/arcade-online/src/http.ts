export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** An error answer of the API, or a network failure (`status` 0). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** The parsed JSON body of the error answer, e.g. the cloud save attached to a 409. */
    readonly body: unknown = null,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  /** Worth retrying later: no network, a timeout, rate limiting or a server fault. */
  get isTransient(): boolean {
    return this.status === 0 || this.status === 429 || this.status >= 500;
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
  /**
   * `auth`: true (default) signs with the session's token, false sends none, a string sends that
   * Bearer token as it is (no refresh and no retry after a 401).
   */
  request<T>(method: string, path: string, body?: unknown, auth?: boolean | string): Promise<T>;
}

const DEFAULT_TIMEOUT_MS = 12_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseError = async (response: Response): Promise<ApiError> => {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const record = isRecord(payload) ? payload : {};
  const detail = isRecord(record.error) ? record.error : {};
  const code = typeof detail.code === "string" ? detail.code : `http_${response.status}`;
  const message =
    typeof detail.message === "string"
      ? detail.message
      : typeof record.error === "string"
        ? record.error
        : `Request failed with status ${response.status}`;
  return new ApiError(response.status, code, message, payload);
};

export const createHttp = (deps: HttpDeps): Http => {
  const attempt = async <T>(
    method: string,
    path: string,
    body: unknown,
    auth: boolean | string,
  ): Promise<{ ok: true; value: T } | { ok: false; error: ApiError }> => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (typeof auth === "string") {
      headers.Authorization = `Bearer ${auth}`;
    } else if (auth) {
      let token: string | null;
      try {
        token = await deps.token();
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof ApiError
              ? error
              : new ApiError(0, "network_error", "The server could not be reached"),
        };
      }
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
      // An empty or non-JSON success body (a 204) reads as null; the typed api layer judges it.
      const value = (await response.json().catch(() => null)) as T;
      return { ok: true, value };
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
    async request<T>(
      method: string,
      path: string,
      body?: unknown,
      auth: boolean | string = true,
    ): Promise<T> {
      let result = await attempt<T>(method, path, body, auth);
      if (!result.ok && result.error.status === 401 && auth === true && deps.onUnauthorized) {
        if (await deps.onUnauthorized()) result = await attempt<T>(method, path, body, auth);
      }
      if (!result.ok) throw result.error;
      return result.value;
    },
  };
};
