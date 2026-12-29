import {
  type Game,
  type Profile,
  profile,
  type Send,
  type Session,
  type Standings,
  session,
} from "@repo/duo-protocol";

const roomScope =
  import.meta.env.VITE_DUO_MOBILE === "true" ? import.meta.env.VITE_DUO_ORIGIN + ":" : "";

const profileKey = "duo.phone.profile";
const resumeKey = roomScope + "duo.phone.guest";
let accountProfile: Profile | undefined;
export function setAccountProfile(value: Profile) {
  accountProfile = value;
}
export function loadProfile(): Profile {
  if (accountProfile) return accountProfile;
  try {
    const saved = profile.safeParse(JSON.parse(localStorage.getItem(profileKey) ?? "null"));
    if (saved.success) return saved.data;
  } catch {
    console.warn("Player preferences unavailable");
  }
  return { name: "Player", avatar: "☀", color: "gold" };
}
export function saveProfile(value: Profile) {
  const safe = profile.safeParse(value);
  if (!safe.success) return false;
  try {
    localStorage.setItem(profileKey, JSON.stringify(safe.data));
    return true;
  } catch {
    return false;
  }
}
export function rememberGuest(value: Session | null) {
  try {
    if (value) sessionStorage.setItem(resumeKey, JSON.stringify(value));
    else sessionStorage.removeItem(resumeKey);
  } catch {
    console.warn("Room recovery unavailable");
  }
}
export function restoreGuest() {
  try {
    const saved = session.safeParse(JSON.parse(sessionStorage.getItem(resumeKey) ?? "null"));
    if (saved.success) return saved.data;
  } catch {
    console.warn("Room recovery unavailable");
  }
  return null;
}
export class Room {
  me = loadProfile();
  friend?: Profile;
  suggested: Game | undefined;
  standings: Standings = { p1: 0, p2: 0, draws: 0, streak: 0, recent: [] };
  record(game: Game, winner: "p1" | "p2" | "draw") {
    const scores = this.standings;
    scores[winner === "draw" ? "draws" : winner]++;
    scores.streak =
      winner === "draw"
        ? 0
        : winner === "p1"
          ? Math.max(0, scores.streak) + 1
          : Math.min(0, scores.streak) - 1;
    scores.recent.unshift({ game, winner });
    scores.recent.length = Math.min(5, scores.recent.length);
  }
  update(value: Profile, send: Send, generation: number) {
    this.me = value;
    send({ type: "profile", generation, profile: value });
  }
}

import type { Lobby } from "./lobby";
import type { SavedMatch } from "./match";
export function saveLobby(l: Lobby, restored: SavedMatch | undefined) {
  return {
    game: l.game,
    state: l.match?.state,
    result: l.result,
    pausedBy: l.pausedBy,
    generation: l.generation,
    standings: l.room.standings,
    epoch: "epoch" in l.peer && typeof l.peer.epoch === "number" ? l.peer.epoch : 0,
    match:
      l.paused || l.status === "playing" || (l.party && l.result)
        ? (l.match?.save() ?? restored)
        : undefined,
  };
}
