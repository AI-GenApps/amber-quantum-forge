import { parseRoomCode } from "./lobby";

export interface LinkLocation {
  readonly search: string;
}
export interface LinkHistory {
  replaceState(data: unknown, unused: string, url?: string | null): void;
}

/** The room code in `?room=CODE`, or null when the page was opened without a valid invite. */
export const readRoomLink = (location: LinkLocation | undefined): string | null => {
  if (location === undefined) return null;
  const value = new URLSearchParams(location.search).get("room");
  return value === null ? null : parseRoomCode(value);
};

/** Drops `room` from the address so a reload or a back navigation does not join again. */
export const clearRoomLink = (
  location: (LinkLocation & { readonly pathname: string; readonly hash: string }) | undefined,
  history: LinkHistory | undefined,
): void => {
  if (location === undefined || history === undefined) return;
  const params = new URLSearchParams(location.search);
  if (!params.has("room")) return;
  params.delete("room");
  const rest = params.toString();
  try {
    history.replaceState(null, "", `${location.pathname}${rest ? `?${rest}` : ""}${location.hash}`);
  } catch {
    // A sandboxed frame may refuse; the link is then simply read again next load.
  }
};
