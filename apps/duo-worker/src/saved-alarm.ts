import {
  callNumber,
  resolveLudo,
  tickCharades,
  tickImpostor,
  tickQuiz,
  tickSketch,
} from "@web-games/two-player-core/room";
import type { Env } from "./http";
import { playing } from "./lineup";
import type { Results } from "./results";
import { played, type Saved } from "./saved-state";
import { settle } from "./table";

declare const HOUSIE_TEST_MS: number;
export function finishRoll(s: Saved, db: Results, now: number, env?: Env) {
  const t = s.table;
  const fast =
    env?.ICE === "local" && typeof HOUSIE_TEST_MS !== "undefined" && HOUSIE_TEST_MS === 250;
  if (t && "contest" in t && t.state.game === "sketch-guess" && s.phase === "playing") {
    const c = t.state,
      phase = c.phase,
      offline = c.offlineAt;
    const next = tickSketch(
      c,
      playing(s)
        .filter((m) => m.online)
        .map((m) => m.seat),
      now,
      fast,
    );
    if (phase === c.phase && next === t.autoAt && offline === c.offlineAt) return false;
    if (next) t.autoAt = next;
    else delete t.autoAt;
    t.seq++;
    played(s, now);
    if (c.phase === "result") {
      t.winner = c.winner;
      db.table(s, now);
    }
    return true;
  }
  if (
    t &&
    "contest" in t &&
    (t.state.game === "impostor" || t.state.game === "charades") &&
    s.phase === "playing"
  ) {
    const online = playing(s)
      .filter((m) => m.online)
      .map((m) => m.seat);
    const changed =
      t.state.game === "impostor"
        ? tickImpostor(t.state, online, now, fast)
        : tickCharades(t.state, online, now, fast);
    if (!changed) return false;
    settle(t);
    t.seq++;
    played(s, now);
    if (t.state.phase === "result") {
      t.winner = t.state.winner;
      db.table(s, now);
    }
    return true;
  }
  if (t && "contest" in t && t.state.game === "quiz-night" && s.phase === "playing") {
    const phase = t.state.phase;
    const next = tickQuiz(
      t.state,
      playing(s)
        .filter((m) => m.online)
        .map((m) => m.seat),
      now,
      t.autoAt,
      fast,
    );
    if (next === t.autoAt && phase === t.state.phase) return false;
    t.seq++;
    t.autoAt = next;
    played(s, now);
    if (t.state.phase === "result") {
      t.winner = t.state.winner;
      db.table(s, now);
    }
    return true;
  }
  if (t && "contest" in t && t.state.game === "housie" && s.phase === "playing") {
    const interval = fast ? 250 : 5000;
    const c = t.state;
    if (c.deck.length && !playing(s).some((m) => m.online)) {
      if (!t.autoAt) return false;
      delete t.autoAt;
      return true;
    }
    if (!t.autoAt) {
      t.autoAt = now + (c.calls.length ? interval : 3000);
      return true;
    }
    if (now < t.autoAt) return false;
    callNumber(c);
    t.seq++;
    played(s, now);
    if (c.ended) {
      delete t.autoAt;
      t.winner = c.winner;
      db.table(s, now);
    } else t.autoAt = now + (c.deck.length ? interval : 20000);
    return true;
  }
  if (!t || !("contest" in t) || !t.autoAt || now < t.autoAt || t.state.game !== "ludo")
    return false;
  if (!resolveLudo(t.state)) throw Error("Invalid automatic Ludo move");
  delete t.autoAt;
  t.turn = t.state.turn;
  t.winner = t.state.winner;
  t.seq++;
  played(s, now);
  if (t.turn === null) db.table(s, now);
  return true;
}
