import type { Ctx } from "./context";

export class LudoApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(`${message} [${status} ${code}]`);
  }
}

export interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  /** Pre-encoded body (form posts); wins over `body`. */
  rawBody?: string;
  /** Extra attempts after a network error or 5xx. Safe only for idempotent calls. */
  retries?: number;
}

/**
 * JSON request helper. Error messages never include the request URL (Firebase
 * URLs carry the API key in the query string) or any request/response token.
 */
export async function requestJson(
  ctx: Ctx,
  url: string,
  label: string,
  options: RequestOptions = {},
): Promise<unknown> {
  const attempts = (options.retries ?? 0) + 1;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await ctx.fetch(url, {
        method: options.method ?? "GET",
        headers: {
          ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
          ...options.headers,
        },
        body:
          options.rawBody ??
          (options.body === undefined ? undefined : JSON.stringify(options.body)),
      });
      const text = await response.text();
      let json: unknown = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }
      if (response.ok) return json;
      const error = describeError(json);
      const failure = new LudoApiError(
        response.status,
        error.code ?? `http_${response.status}`,
        `${label} failed: ${error.message ?? "request rejected"}`,
      );
      if (response.status >= 500 && attempt < attempts) {
        lastError = failure;
        await ctx.sleep(400 * attempt);
        continue;
      }
      throw failure;
    } catch (cause) {
      if (cause instanceof LudoApiError) throw cause;
      lastError = new Error(`${label} failed: network error`);
      if (attempt < attempts) await ctx.sleep(400 * attempt);
    }
  }
  throw lastError;
}

function describeError(json: unknown): { code?: string; message?: string } {
  if (!json || typeof json !== "object") return {};
  const body = json as Record<string, unknown>;
  const nested = body.error;
  if (nested && typeof nested === "object") {
    const error = nested as Record<string, unknown>;
    return {
      code: typeof error.code === "string" ? error.code : undefined,
      message: typeof error.message === "string" ? error.message : undefined,
    };
  }
  if (typeof nested === "string") return { message: nested };
  return {};
}
