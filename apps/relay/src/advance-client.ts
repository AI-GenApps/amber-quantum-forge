import {
  type AdvanceRequest,
  API_ADVANCE_PATH,
  signatureHeaders,
  signRequest,
} from "@repo/match-core";
import type { AdvanceClient, AdvanceOutcome } from "./scheduler-ports";

/// Relay to API: `POST /api/games/internal/advance`, HMAC signed. The API's advance is idempotent,
/// so a retried request is safe.

export interface HttpAdvanceClientOptions {
  /** API origin, e.g. `https://api.example.com`. */
  baseUrl: string;
  hmacSecret: string;
  /** Budget for one call. Default 10 s. */
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_RETRY_AFTER_MS = 120_000;

function retryAfterMs(response: Response): number | undefined {
  const seconds = Number(response.headers.get("retry-after"));
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined;
  return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
}

function readNext(body: unknown): { dueAtMs: number; version: number } | null {
  if (typeof body !== "object" || body === null) return null;
  const next = (body as { next?: unknown }).next;
  if (typeof next !== "object" || next === null) return null;
  const { dueAt, version } = next as { dueAt?: unknown; version?: unknown };
  if (typeof dueAt !== "string" || typeof version !== "number") return null;
  const dueAtMs = Date.parse(dueAt);
  return Number.isNaN(dueAtMs) ? null : { dueAtMs, version };
}

export class HttpAdvanceClient implements AdvanceClient {
  private readonly endpoint: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly nowMs: () => number;

  constructor(private readonly options: HttpAdvanceClientOptions) {
    this.endpoint = new URL(API_ADVANCE_PATH, options.baseUrl).toString();
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.nowMs = options.nowMs ?? Date.now;
  }

  async advance(request: AdvanceRequest): Promise<AdvanceOutcome> {
    const body = JSON.stringify(request);
    let response: Response;
    try {
      const signature = await signRequest(this.options.hmacSecret, body, { nowMs: this.nowMs() });
      response = await this.fetchImpl(this.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", ...signatureHeaders(signature) },
        body,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : "error";
      return { kind: "retry", reason: `request_failed:${name}` };
    }
    if (response.ok) {
      let parsed: unknown = null;
      try {
        parsed = await response.json();
      } catch {
        // A 2xx without a readable body still means the API handled it.
      }
      return { kind: "done", next: readNext(parsed) };
    }
    const reason = `status_${response.status}`;
    if (response.status >= 500 || response.status === 408 || response.status === 429) {
      const wait = retryAfterMs(response);
      return wait === undefined
        ? { kind: "retry", reason }
        : { kind: "retry", reason, retryAfterMs: wait };
    }
    return { kind: "reject", reason };
  }
}
