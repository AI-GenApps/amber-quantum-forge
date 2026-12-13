import { randomUUID } from "node:crypto";

export type SolitaireErrorCode =
  | "solitaire_authentication_required"
  | "solitaire_invalid_request"
  | "solitaire_payload_too_large"
  | "solitaire_invalid_save"
  | "solitaire_save_conflict"
  | "solitaire_invalid_display_name"
  | "solitaire_daily_unavailable"
  | "solitaire_result_rejected"
  | "solitaire_daily_already_submitted"
  | "solitaire_account_deletion_incomplete"
  | "solitaire_unavailable";

export class SolitaireError extends Error {
  readonly diagnosticId = randomUUID();

  constructor(
    readonly status: 400 | 401 | 404 | 409 | 413 | 422 | 503,
    readonly code: SolitaireErrorCode,
    message: string,
    /** Extra response fields, e.g. the server copy of a save on a conflict. */
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }

  response(): {
    error: { code: SolitaireErrorCode; message: string; diagnosticId: string };
  } & Record<string, unknown> {
    return {
      error: { code: this.code, message: this.message, diagnosticId: this.diagnosticId },
      ...this.extra,
    };
  }
}
