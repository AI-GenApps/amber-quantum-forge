import type { Env } from "../src/http";
import { random } from "../src/http";
import { SavedParty } from "../src/saved-party";
import type { Saved } from "../src/saved-state";
import { fixture } from "./saved-fixture";

export function setup(snakes = false) {
  const { s, begin, storage, sql, db, a, b } = fixture(snakes ? "snakes-ladders" : "tic-tac-toe");
  const matchId = begin();
  sql.run("UPDATE saved_meta SET played=?", [s.lastPlayedAt]);
  let value = s,
    alarm = 0;
  const keys: string[] = [];
  const sockets: WebSocket[] = [];
  const socket = (connection: string) => {
    let meta = { modern: true, connection, until: 0, start: Date.now(), count: 0 };
    const ws = {
      readyState: 1,
      deserializeAttachment: () => meta,
      serializeAttachment: (next: typeof meta) => {
        meta = next;
      },
      send: () => {},
      close: () => {},
    } as unknown as WebSocket;
    sockets.push(ws);
    return ws;
  };
  const host = socket(a.connection),
    guest = socket(b.connection);
  const ctx = {
    id: "room",
    getWebSockets: () => sockets,
    storage: {
      sql: storage,
      kv: {
        get: () => structuredClone(value),
        put: (_: string, v: Saved) => {
          value = structuredClone(v);
        },
        delete: () => {},
        list: () => [["savedParty", value]],
      },
      transactionSync: (f: () => unknown) => sql.transaction(f)(),
      getAlarm: async () => alarm,
      setAlarm: async (at: number) => {
        alarm = at;
      },
      deleteAlarm: async () => {
        alarm = 0;
      },
    },
  } as unknown as DurableObjectState;
  const gate = Promise.withResolvers<void>();
  const entered = Promise.withResolvers<void>();
  const env = {
    BUDGET: {
      limit: async ({ key }: { key: string }) => {
        keys.push(key);
        entered.resolve();
        await gate.promise;
        return { success: true };
      },
    },
  } as unknown as Env;
  const party = new SavedParty(ctx, env);
  const send = (ws: WebSocket, c: unknown) => party.message(ws, JSON.stringify(c));
  const finish = { type: "finish", game: s.selected, matchId, winnerId: a.id };
  return {
    a,
    s,
    db,
    ctx,
    env,
    host,
    guest,
    socket,
    send,
    gate,
    entered,
    keys,
    finish,
    party,
    alarm: () => alarm,
    state: () => value,
  };
}
