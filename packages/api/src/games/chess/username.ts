/// Username rules for online chess. The wire and database field stays `nickname`; the rules are:
/// 3-20 characters of ASCII letters, digits and `_`, starting with a letter or digit, unique
/// case-insensitively among live players. Guests are always `guest_<name>` (the part after the
/// prefix is 3-14 characters); linked accounts and admin test players may not use that prefix.
import type { ChessAccountKind } from "./contracts";
import { ChessError } from "./errors";

export const GUEST_PREFIX = "guest_";
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
/** What a guest types after the fixed prefix. */
export const GUEST_NAME_MAX = USERNAME_MAX - GUEST_PREFIX.length;

const FORMAT = /^[A-Za-z0-9][A-Za-z0-9_]*$/;

export const hasGuestPrefix = (name: string): boolean =>
  name.toLowerCase().startsWith(GUEST_PREFIX);

/** The same name with every leading `guest_` (any case) removed. */
export const stripGuestPrefix = (name: string): string => {
  let rest = name;
  while (hasGuestPrefix(rest)) rest = rest.slice(GUEST_PREFIX.length);
  return rest;
};

/** Guests are `guest_<name>`; everyone else may not use the prefix. */
export const isValidUsername = (name: string, kind: ChessAccountKind): boolean => {
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX || !FORMAT.test(name)) return false;
  if (kind !== "guest") return !hasGuestPrefix(name);
  if (!hasGuestPrefix(name)) return false;
  const rest = name.slice(GUEST_PREFIX.length);
  return rest.length >= USERNAME_MIN && rest.length <= GUEST_NAME_MAX;
};

const invalidUsername = (message: string): ChessError =>
  new ChessError(400, "invalid_username", message);

export const usernameTaken = (): ChessError =>
  new ChessError(409, "username_taken", "That username is already taken");

/**
 * Validates the `nickname` of a profile update. A guest's name gets the `guest_` prefix when it
 * is missing; the length rules then apply to the part after it.
 */
export const parseUsername = (body: Record<string, unknown>, kind: ChessAccountKind): string => {
  if (typeof body.nickname !== "string") throw invalidUsername("nickname is required");
  const raw = body.nickname.trim();
  const name = kind === "guest" && !hasGuestPrefix(raw) ? `${GUEST_PREFIX}${raw}` : raw;
  if (isValidUsername(name, kind)) return name;
  if (kind !== "guest" && hasGuestPrefix(raw)) {
    throw invalidUsername("Usernames starting with guest_ are only for guests");
  }
  if (!FORMAT.test(raw)) {
    throw invalidUsername(
      "A username uses letters, digits and _, and starts with a letter or digit",
    );
  }
  throw invalidUsername(
    kind === "guest"
      ? `A guest name is ${USERNAME_MIN}-${GUEST_NAME_MAX} characters after guest_`
      : `A username is ${USERNAME_MIN}-${USERNAME_MAX} characters`,
  );
};

/**
 * Turns a legacy or mismatched name into a valid one for `kind` (case kept), or null when
 * nothing usable is left. Spaces become `_`; other disallowed characters are dropped.
 */
export const sanitizeUsername = (raw: string, kind: ChessAccountKind): string | null => {
  const cleaned = stripGuestPrefix(
    raw
      .trim()
      .replace(/\s+/g, "_")
      .replace(/[^A-Za-z0-9_]/g, "")
      .replace(/^_+/, ""),
  ).replace(/^_+/, "");
  const limit = kind === "guest" ? GUEST_NAME_MAX : USERNAME_MAX;
  const rest = cleaned.slice(0, limit);
  if (rest.length < USERNAME_MIN) return null;
  return kind === "guest" ? `${GUEST_PREFIX}${rest}` : rest;
};

/** `name` with `number` appended, shortening `name` so the whole stays within 20 characters. */
export const withNumberSuffix = (name: string, number: number): string => {
  const suffix = String(number);
  return `${name.slice(0, USERNAME_MAX - suffix.length)}${suffix}`;
};

/** `guest_player1234` for guests, `player1234` for everyone else. */
export const randomDefaultUsername = (
  kind: ChessAccountKind | null,
  digits: () => number,
): string => `${kind === "guest" ? GUEST_PREFIX : ""}player${String(digits()).padStart(4, "0")}`;

/** True for the generated `player####` / `guest_player####` names the client asks to replace. */
export const isGeneratedUsername = (name: string): boolean => /^(guest_)?player\d{4}$/i.test(name);
