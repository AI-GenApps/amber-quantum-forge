import {
  CHAT_PHRASES,
  type ChessChatPhrase,
  type ChessHostColor,
  type ChessTimeControl,
  MAX_BASE_SECONDS,
  MAX_INCREMENT_SECONDS,
} from "./contracts";
import { ChessError } from "./errors";

const invalid = (message: string): ChessError =>
  new ChessError(400, "chess_invalid_request", message);

export const asObject = (body: unknown): Record<string, unknown> => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw invalid("A JSON object body is required");
  }
  return body as Record<string, unknown>;
};

const integer = (value: unknown, name: string, min: number, max: number): number => {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw invalid(`${name} must be an integer between ${min} and ${max}`);
  }
  return value;
};

/** `baseSeconds` 0 means untimed; a timed base is 15 s to 3 h with up to 60 s increment. */
export const parseTimeControl = (body: Record<string, unknown>): ChessTimeControl => {
  const baseSeconds = integer(body.baseSeconds, "baseSeconds", 0, MAX_BASE_SECONDS);
  const incrementSeconds = integer(
    body.incrementSeconds ?? 0,
    "incrementSeconds",
    0,
    MAX_INCREMENT_SECONDS,
  );
  if (baseSeconds !== 0 && baseSeconds < 15) throw invalid("baseSeconds must be 0 or at least 15");
  if (baseSeconds === 0 && incrementSeconds !== 0)
    throw invalid("An untimed game has no increment");
  return { baseSeconds, incrementSeconds };
};

export const parseRated = (body: Record<string, unknown>, fallback: boolean): boolean => {
  if (body.rated === undefined) return fallback;
  if (typeof body.rated !== "boolean") throw invalid("rated must be a boolean");
  return body.rated;
};

export const parseHostColor = (body: Record<string, unknown>): ChessHostColor => {
  if (body.color === undefined) return "random";
  if (body.color === "white" || body.color === "black" || body.color === "random")
    return body.color;
  throw invalid("color must be white, black or random");
};

const FORBIDDEN_NICKNAME_CHARS = "<>&\"'`/\\";

/** Any script is welcome; control characters and markup/quote characters are not. */
const isPlainText = (text: string): boolean => {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 32 || code === 127 || FORBIDDEN_NICKNAME_CHARS.includes(text.charAt(i)))
      return false;
  }
  return true;
};

export const parseNickname = (body: Record<string, unknown>): string => {
  if (typeof body.nickname !== "string") throw invalid("nickname is required");
  const nickname = body.nickname.trim().replace(/\s+/g, " ");
  const length = Array.from(nickname).length;
  if (length < 2 || length > 20 || !isPlainText(nickname)) {
    throw invalid("nickname must be 2-20 characters without control characters or <>&\"'/\\");
  }
  return nickname;
};

export interface MoveInput {
  clientMoveId: string;
  uci: string;
  expectedSeq: number;
  thinkMs: number | undefined;
}

export const parseMoveInput = (body: Record<string, unknown>): MoveInput => {
  const { clientMoveId, uci } = body;
  if (typeof clientMoveId !== "string" || !/^[\w-]{8,64}$/.test(clientMoveId)) {
    throw invalid("clientMoveId must be 8-64 letters, digits, dashes or underscores");
  }
  if (typeof uci !== "string" || uci.length < 4 || uci.length > 5) {
    throw invalid("uci must be a coordinate move such as e2e4 or e7e8q");
  }
  const expectedSeq = integer(body.expectedSeq, "expectedSeq", 0, 1_000_000);
  const thinkMs =
    body.thinkMs === undefined
      ? undefined
      : integer(body.thinkMs, "thinkMs", 0, 24 * 60 * 60 * 1000);
  return { clientMoveId, uci, expectedSeq, thinkMs };
};

export const parseChatPhrase = (body: Record<string, unknown>): ChessChatPhrase => {
  const phrase = body.phrase;
  if (typeof phrase === "string" && (CHAT_PHRASES as readonly string[]).includes(phrase)) {
    return phrase as ChessChatPhrase;
  }
  throw invalid(`phrase must be one of ${CHAT_PHRASES.join(", ")}`);
};

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

export const normalizeRoomCode = (raw: string): string => {
  const code = raw.trim().toUpperCase();
  const pattern = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);
  if (!pattern.test(code)) throw invalid("A room code is 6 characters");
  return code;
};

export const parseId = (raw: string, name: string): string => {
  if (!/^[\w-]{1,64}$/.test(raw)) throw invalid(`${name} is malformed`);
  return raw;
};
