import { Database } from "bun:sqlite";
import type { Choice } from "@repo/duo-protocol/party";
import { savedCommand } from "@repo/duo-protocol/saved-party";
import { random } from "../src/http";
import { Results } from "../src/results";
import { gameCommand } from "../src/saved-game";
import { admit, createState, participant } from "../src/saved-state";

export const now = Date.now();
export function fixture(game: Choice = "tic-tac-toe") {
  const sql = new Database(":memory:");
  const storage = {
    exec(query: string, ...values: (string | number | null)[]) {
      if (query.startsWith("CREATE") || query.startsWith("DROP")) return sql.run(query);
      const rows = sql.query(query).all(...values);
      return { toArray: () => rows, one: () => rows[0] };
    },
    databaseSize: 0,
  } as unknown as SqlStorage;
  const db = new Results(storage);

  const s = createState(random(), random(), 5, now);
  db.init(s);
  const a = s.members[0];
  if (!a) throw Error("Missing host");
  admit(s, a, random(), a.profile, now);
  const b = participant(random(), 4, a.profile, now, random());
  s.members.push(b);
  s.selected = game;
  const cmd = (seat: number, type: string, extra = {}, at = now) => {
    const c = savedCommand.parse({
      type,
      revision: s.revision,
      ...(type === "pairReady"
        ? { game, afterMatchId: s.afterMatchId }
        : { generation: s.generation }),
      ...extra,
    });
    const m = s.members[seat];
    if (!m) throw Error("Missing member");
    return gameCommand(s, m, c, db, at);
  };
  function begin(at = now) {
    if (game === "tic-tac-toe") {
      cmd(0, "pairReady", {}, at);
      cmd(1, "pairReady", {}, at);
    } else {
      cmd(0, "ready", {}, at);
      cmd(1, "ready", {}, at);
      cmd(0, "start", {}, at);
      cmd(0, "ack", {}, at);
      cmd(1, "ack", {}, at);
    }
    if (!s.active) throw Error("Match did not start");
    return s.active.matchId;
  }
  return { sql, storage, db, s, a, b, cmd, begin };
}
