import type { Ctx } from "./context";

export class ChessApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Extra response fields (e.g. the current `match` on a stale move). */
    readonly body: Record<string, unknown> = {},
  ) {
    super(`${message} [${status} ${code}]`);
  }
}

export interface RequestOptions {
  method?: string;
  token?: string;
  body?: unknown;
  /** Pre-encoded form body; wins over `body`. */
  rawBody?: string;
  headers?: Record<string, string>;
}

/**
 * JSON request helper. Error messages never include the URL (Firebase URLs carry
 * the API key) or any token. One retry on network errors and 5xx.
 */
export async function requestJson(
  ctx: Ctx,
  url: string,
  label: string,
  options: RequestOptions = {},
): Promise<Record<string, unknown>> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await ctx.fetch(url, {
        method: options.method ?? "GET",
        headers: {
          ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
          ...options.headers,
        },
        body:
          options.rawBody ??
          (options.body === undefined ? undefined : JSON.stringify(options.body)),
      });
      const text = await response.text();
      let json: Record<string, unknown> = {};
      try {
        json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        json = {};
      }
      if (response.ok) return json;
      const nested = json.error;
      const detail =
        nested && typeof nested === "object" ? (nested as Record<string, unknown>) : undefined;
      const failure = new ChessApiError(
        response.status,
        typeof detail?.code === "string" ? detail.code : `http_${response.status}`,
        `${label} failed: ${typeof detail?.message === "string" ? detail.message : typeof nested === "string" ? nested : "request rejected"}`,
        json,
      );
      if (response.status >= 500 && attempt < 2) {
        lastError = failure;
        await ctx.sleep(400);
        continue;
      }
      throw failure;
    } catch (cause) {
      if (cause instanceof ChessApiError) throw cause;
      lastError = new Error(`${label} failed: network error`);
      if (attempt < 2) await ctx.sleep(400);
    }
  }
  throw lastError;
}
