import type { DailySubmitRequest, PutSaveRequest } from "./api";
import { MAX_SAVE_PAYLOAD_BYTES } from "./api";
import { MAX_ENCODED_LENGTH } from "./codec";
import { isUtcDate } from "./seed";

export type Parsed<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Validates a request body of `POST .../daily`. */
export const parseDailySubmit = (body: unknown): Parsed<DailySubmitRequest> => {
  if (!isRecord(body)) return { ok: false, error: "body must be an object" };
  const { date, moves } = body;
  if (!isUtcDate(date)) return { ok: false, error: "date must be YYYY-MM-DD" };
  if (typeof moves !== "string" || moves.length === 0) {
    return { ok: false, error: "moves must be a non-empty string" };
  }
  if (moves.length > MAX_ENCODED_LENGTH) return { ok: false, error: "moves too long" };
  return { ok: true, value: { date, moves } };
};

/** Validates a request body of `PUT .../save`. The payload itself is the core's to judge. */
export const parsePutSave = (body: unknown): Parsed<PutSaveRequest> => {
  if (!isRecord(body)) return { ok: false, error: "body must be an object" };
  const { baseRevision, version, payload } = body;
  if (!Number.isInteger(baseRevision) || (baseRevision as number) < 0) {
    return { ok: false, error: "baseRevision must be an integer >= 0" };
  }
  if (!Number.isInteger(version) || (version as number) < 1) {
    return { ok: false, error: "version must be an integer >= 1" };
  }
  if (payload === undefined) return { ok: false, error: "payload is required" };
  let size: number;
  try {
    size = JSON.stringify(payload).length;
  } catch {
    return { ok: false, error: "payload must be JSON" };
  }
  if (size > MAX_SAVE_PAYLOAD_BYTES) return { ok: false, error: "payload too large" };
  return {
    ok: true,
    value: { baseRevision: baseRevision as number, version: version as number, payload },
  };
};
