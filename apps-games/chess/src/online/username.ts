/// The server's username rule (packages/api/src/games/chess/username.ts), mirrored for the sheet.
/// 3-20 characters of letters, digits and `_`, starting with a letter or digit, unique among
/// players. Guests are always `guest_<name>` and only type the part after the prefix (3-14
/// characters); every other account may not use the prefix.
import type { AccountKind } from "./wire";

export const GUEST_PREFIX = "guest_";
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const GUEST_NAME_MAX = USERNAME_MAX - GUEST_PREFIX.length;

const hasGuestPrefix = (name: string): boolean => name.toLowerCase().startsWith(GUEST_PREFIX);

/** True when a guest is typing the part after `guest_` (the sheet shows the prefix itself). */
export const prefixedFor = (kind: AccountKind | null): boolean => kind === "guest";

/** The part of `username` the player types: all of it, or what follows `guest_` for a guest. */
export const editablePart = (username: string, kind: AccountKind | null): string =>
  prefixedFor(kind) && hasGuestPrefix(username) ? username.slice(GUEST_PREFIX.length) : username;

/** What the player typed, as the full username to send. */
export const fullUsername = (typed: string, kind: AccountKind | null): string =>
  `${prefixedFor(kind) ? GUEST_PREFIX : ""}${typed.trim()}`;

/** Whether `typed` is acceptable for `kind`; the server has the last word. */
export const validUsername = (typed: string, kind: AccountKind | null): boolean => {
  const name = typed.trim();
  if (prefixedFor(kind)) {
    return name.length >= USERNAME_MIN && name.length <= GUEST_NAME_MAX && /^\w+$/.test(name);
  }
  return (
    name.length >= USERNAME_MIN &&
    name.length <= USERNAME_MAX &&
    /^[A-Za-z0-9]\w*$/.test(name) &&
    !hasGuestPrefix(name)
  );
};

/** True for the generated `player####` / `guest_player####` names the lobby asks to replace. */
export const isGeneratedUsername = (name: string): boolean => /^(guest_)?player\d{4}$/i.test(name);
