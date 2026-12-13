import type { ArcadeErrorBody, ArcadeErrorCode } from "@web-games/arcade-contract";

/** HTTP status of each `ArcadeErrorCode` (the 409 save conflict has its own body, see routes). */
const STATUS: Record<ArcadeErrorCode, 400 | 401 | 404 | 409 | 413 | 422 | 429 | 500 | 503> = {
  unauthorized: 401,
  bad_request: 400,
  unknown_game: 404,
  payload_too_large: 413,
  revision_conflict: 409,
  invalid_replay: 422,
  date_out_of_window: 422,
  rate_limited: 429,
  server_error: 500,
};

export class ArcadeError extends Error {
  readonly code: ArcadeErrorCode;
  readonly status: (typeof STATUS)[ArcadeErrorCode];

  constructor(code: ArcadeErrorCode, message: string, status?: (typeof STATUS)[ArcadeErrorCode]) {
    super(message);
    this.name = "ArcadeError";
    this.code = code;
    this.status = status ?? STATUS[code];
  }

  body(): ArcadeErrorBody {
    return { error: { code: this.code, message: this.message } };
  }
}
