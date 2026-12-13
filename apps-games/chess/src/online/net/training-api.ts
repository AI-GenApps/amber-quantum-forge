import { readOnlineConfig } from "../config";
import type { Auth } from "./auth";
import { ApiError, type FetchLike } from "./http";

const BASE = "/api/games/chess/training/daily";
const DEFAULT_TIMEOUT_MS = 12_000;

/** What the app sends for one scored Daily attempt; the server recomputes the accuracy. */
export interface DailySubmissionBody {
  /** `YYYY-MM-DD`. */
  readonly date: string;
  /** The piece placement field of a FEN. */
  readonly placement: string;
  readonly durationMs: number;
  readonly generatorVersion: number;
}

export interface TrainingResult {
  readonly date: string;
  readonly accuracy: number;
  readonly durationMs: number;
  /** 1-based position on that day's leaderboard. */
  readonly rank: number;
  readonly createdAt: string;
}

export interface TrainingEntry {
  readonly rank: number;
  readonly nickname: string;
  readonly accuracy: number;
  readonly durationMs: number;
  /** True for the caller's own row. */
  readonly you: boolean;
}

export interface TrainingLeaderboard {
  readonly date: string;
  readonly generatorVersion: number;
  readonly entries: readonly TrainingEntry[];
  /** The caller's own result of that day, or null. */
  readonly you: TrainingResult | null;
}

/** An error answer of the training routes; a 409 `already_submitted` carries the stored result. */
export class TrainingApiError extends ApiError {
  constructor(
    status: number,
    code: string,
    message: string,
    readonly result: TrainingResult | null = null,
  ) {
    super(status, code, message);
    this.name = "TrainingApiError";
  }
}

export interface TrainingApi {
  /** Scores and stores the first attempt of a day. Throws `TrainingApiError`. */
  submitDaily(body: DailySubmissionBody): Promise<TrainingResult>;
  /** The day's top players (default 50) and, when signed in, the caller's own result. */
  leaderboard(date: string, limit?: number): Promise<TrainingLeaderboard>;
}

export interface TrainingApiDeps {
  /** Origin of the backend, without a trailing slash. */
  readonly base: string;
  readonly fetch: FetchLike;
  /** The online session: its token starts the guest session on first use. */
  readonly auth: Pick<Auth, "token" | "renew">;
  readonly timeoutMs?: number;
}

type AuthMode = "required" | "optional" | "none";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const asResult = (value: unknown): TrainingResult | null => {
  if (!isRecord(value)) return null;
  const { date, accuracy, durationMs, rank, createdAt } = value;
  return typeof date === "string" &&
    typeof accuracy === "number" &&
    typeof durationMs === "number" &&
    typeof rank === "number"
    ? {
        date,
        accuracy,
        durationMs,
        rank,
        createdAt: typeof createdAt === "string" ? createdAt : "",
      }
    : null;
};

const parseError = async (response: Response): Promise<TrainingApiError> => {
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
      : `Request failed with status ${response.status}`;
  return new TrainingApiError(response.status, code, message, asResult(record.result));
};

export const createTrainingApi = (deps: TrainingApiDeps): TrainingApi => {
  const network = (error: unknown): ApiError => {
    if (error instanceof ApiError) return error;
    const aborted = error instanceof Error && error.name === "AbortError";
    return new ApiError(
      0,
      aborted ? "network_timeout" : "network_error",
      aborted ? "The server took too long to answer" : "The server could not be reached",
    );
  };

  const send = async (
    method: string,
    path: string,
    body: unknown,
    mode: AuthMode,
    retried: boolean,
  ): Promise<unknown> => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let token: string | null = null;
    if (mode !== "none") {
      try {
        token = await deps.auth.token();
      } catch (error) {
        // The leaderboard is public: only an unreachable server stops it, a refused guest does not.
        if (mode === "required" || network(error).isNetwork) throw network(error);
      }
    }
    if (token !== null) headers.Authorization = `Bearer ${token}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    let response: Response;
    try {
      response = await deps.fetch(`${deps.base}${path}`, {
        method,
        headers,
        signal: controller.signal,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (error) {
      throw network(error);
    } finally {
      clearTimeout(timer);
    }
    if (response.status === 401 && token !== null && !retried) {
      if (await deps.auth.renew()) return send(method, path, body, mode, true);
      if (mode === "optional") return send(method, path, body, "none", true);
    }
    if (!response.ok) throw await parseError(response);
    try {
      return await response.json();
    } catch {
      throw new ApiError(502, "bad_answer", "The server answered with something unreadable");
    }
  };

  return {
    async submitDaily(body) {
      const answer = await send("POST", BASE, body, "required", false);
      const result = isRecord(answer) ? asResult(answer.result) : null;
      if (result === null) throw new ApiError(502, "bad_answer", "The server sent no result");
      return result;
    },
    async leaderboard(date, limit) {
      const query = limit === undefined ? "" : `?limit=${limit}`;
      const answer = await send(
        "GET",
        `${BASE}/${encodeURIComponent(date)}/leaderboard${query}`,
        undefined,
        "optional",
        false,
      );
      if (!isRecord(answer) || !Array.isArray(answer.entries)) {
        throw new ApiError(502, "bad_answer", "The server sent no leaderboard");
      }
      const entries = answer.entries.flatMap((entry): TrainingEntry[] => {
        if (!isRecord(entry)) return [];
        const { rank, nickname, accuracy, durationMs, you } = entry;
        return typeof rank === "number" &&
          typeof nickname === "string" &&
          typeof accuracy === "number" &&
          typeof durationMs === "number"
          ? [{ rank, nickname, accuracy, durationMs, you: you === true }]
          : [];
      });
      return {
        date: typeof answer.date === "string" ? answer.date : date,
        generatorVersion: typeof answer.generatorVersion === "number" ? answer.generatorVersion : 0,
        entries,
        you: asResult(answer.you),
      };
    },
  };
};

/** The real wiring: browser `fetch`, the backend address from the `VITE_*` config. */
export const createDefaultTrainingApi = (
  auth: Pick<Auth, "token" | "renew">,
  env: Readonly<Record<string, string | boolean | undefined>> = import.meta.env,
): TrainingApi =>
  createTrainingApi({
    base: readOnlineConfig(env).apiBase,
    fetch: (input, init) => globalThis.fetch(input, init),
    auth,
  });
