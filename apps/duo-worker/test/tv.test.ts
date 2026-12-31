import { expect, test } from "bun:test";
import { tables } from "@repo/duo-protocol/games";
import { root, savedSupport } from "@repo/duo-protocol/party";
import { tvCode, tvFrame } from "@repo/duo-protocol/tv";
import type { Env } from "../src/http";
import { digest, random } from "../src/http";
import { partyRoute } from "../src/party-route";
import { publish } from "../src/saved-delivery";
import { depart, participant, projection } from "../src/saved-state";
import { claim, control, newCode } from "../src/tv";
import { frame } from "../src/tv-view";
import { fixture, now } from "./saved-fixture";
import { setup } from "./saved-runtime";

const liveBoards = new Set([
  "chess",
  "checkers",
  "wall-dash",
  "dot-bloom",
  "pair-flip",
  "card-chase",
  "shut-the-box",
  "dice-sheet-2",
  "backgammon",
]);

function checkOpening(raw: string, game: string) {
  if (game === "pair-flip") {
    const backs = JSON.stringify(Array.from({ length: 20 }, () => ({ state: "down" })));
    const cards = '"cards":' + backs;
    expect(raw).toContain(cards);
    return raw.replace(cards, "");
  }
  if (game === "card-chase") {
    expect(raw).toContain('"shown":null');
    return raw.replace('"shown":null', "");
  }
  return raw;
}

for (const game of tables)
  test("raw TV delivery: " + game, () => {
    const { s, db, begin, a } = fixture(game);
    begin();
    const { socket } = setup();
    const ws = socket(random());
    const raw: string[] = [];
    s.tv = { id: random(), hash: random(), by: a.id };
    ws.serializeAttachment({ ...ws.deserializeAttachment(), viewer: s.tv.id });
    ws.send = (data) => raw.push(String(data));
    publish(new Map([["tv", ws]]), [], db, now, { deleted: false, s, publish: true, expired: [] });
    expect(raw).toHaveLength(1);
    const frame = tvFrame.parse(JSON.parse(raw[0]!));
    expect(frame.game).toBe(game);
    expect(!!frame.board).toBe(liveBoards.has(game));
    expect(frame.turn).toBe(s.table!.turn);
    expect(checkOpening(raw[0]!, game)).not.toMatch(
      /"(cards|deck|secret|invite|layout|ships|shots|asked|revealed|hands|history|hashes|state|action|votes|candidates|discard|shown|bet|legalActions|id|connection)"/,
    );
    for (const m of s.members)
      for (const value of [m.id, m.hash, m.connection, s.tv.hash, s.invite])
        expect(raw[0]).not.toContain(value);
  });
test("codes expire, are consumed once and return the secret only to the TV", async () => {
  expect(tvCode.parse(newCode())).toHaveLength(6);
  let until = Date.now() - 1;
  let raw = "";
  const ctx = {
    getWebSockets: () => [
      {
        readyState: 1,
        send: (text: string) => {
          raw = text;
        },
        close: () => {},
      },
    ],
    storage: {
      kv: {
        get: () => until,
        put: (_: string, n: number) => {
          until = n;
        },
      },
    },
  } as unknown as DurableObjectState;
  const room = random();
  expect((await claim(ctx, room)).status).toBe(410);
  until = Date.now() + 10000;
  const grant = await claim(ctx, room);
  const result = JSON.parse(raw);
  expect(result.room).toBe(room);
  expect(await grant.json()).toEqual({ hash: await digest(result.secret) });
  expect((await claim(ctx, room)).status).toBe(410);
});
test("replace needs the current TV id, only owner and connector disconnect, guesses are bounded", async () => {
  const { ctx, env, party, state } = setup();
  const keys = [random(), random(), random()];
  const s = state();
  s.members.push(participant(random(), 5, s.members[0]!.profile, now, random()));
  for (const [i, key] of keys.entries()) s.members[i]!.hash = await digest(key);
  env.PARTIES = {
    idFromName: () => 1,
    get: () => ({ fetch: async () => Response.json({ hash: random() }) }),
  } as unknown as DurableObjectNamespace;
  const send = (i: number, body: unknown) =>
    control(
      new Request("https://example.test/tv", {
        method: "POST",
        headers: { Authorization: "Bearer " + keys[i], "X-Room": random() },
        body: JSON.stringify(body),
      }),
      env,
      ctx.storage,
      party,
    );
  const code = newCode();
  expect((await send(1, { code })).status).toBe(200);
  const first = state().tv!.id;
  expect((await send(2, { disconnect: first })).status).toBe(403);
  expect((await send(2, { code })).status).toBe(409);
  expect((await send(2, { code, replace: first })).status).toBe(200);
  expect((await send(1, { disconnect: first })).status).toBe(403);
  expect((await send(2, { disconnect: state().tv!.id })).status).toBe(200);
  expect((await send(1, { code })).status).toBe(200);
  expect((await send(0, { disconnect: state().tv!.id })).status).toBe(200);
  for (let i = 0; i < 12; i++) await send(1, { code });
  expect((await send(1, { code })).status).toBe(429);
});
test("viewer cannot play and deleting a room closes the screen", async () => {
  const { party, socket, state, send } = setup();
  const ws = socket(random());
  const secret = random();
  const s = state();
  s.tv = { id: random(), by: s.ownerId, hash: await digest(secret) };
  ws.serializeAttachment({ ...ws.deserializeAttachment(), until: Date.now() + 5000 });
  const closed: number[] = [];
  ws.close = (code) => closed.push(code!);
  await send(ws, { type: "view", secret });
  expect(ws.deserializeAttachment().viewer).toBe(s.tv.id);
  await send(ws, { type: "reset", revision: s.revision, generation: s.generation });
  expect(closed).toEqual([4003]);
  expect(state().active).toEqual(s.active);
  await party.run(() => "delete");
  expect(closed).toEqual([4003, 4001]);
});

test("creating and claiming a TV code are rate limited before allocating a Party", async () => {
  const requested: string[] = [];
  const keys: string[] = [];
  let allow = false;
  const env = {
    PARTY_MAX: 5,
    PARTY_GAME: "snakes-ladders",
    BUDGET: {
      limit: async ({ key }: { key: string }) => {
        keys.push(key);
        return { success: allow };
      },
    },
    PARTIES: {
      idFromName: (name: string) => {
        requested.push(name);
        return name;
      },
      get: () => ({
        fetch: async (req: Request) => Response.json({ code: req.headers.get("X-Pair") }),
      }),
    },
  } as unknown as Env;
  const create = new Request("https://example.test" + root + "/tv", {
    headers: { Upgrade: "websocket" },
  });
  const control = new Request("https://example.test" + root + "/" + random() + "/tv", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Content-Length": "2", "X-Pair": "forged" },
    body: "{}",
  });
  for (const req of [create, control])
    expect((await partyRoute(req, env, new URL(req.url))).status).toBe(429);
  expect(keys).toEqual(["tv:create:local", "tv:control:local"]);
  expect(requested).toHaveLength(0);
  allow = true;
  const response = await partyRoute(create, env, new URL(create.url));
  const name = requested[0]!;
  expect(name).toStartWith("tv:");
  expect(await response.json()).toEqual({ code: tvCode.parse(name.slice(3)) });
  expect(await (await partyRoute(control, env, new URL(control.url))).json()).toEqual({
    code: null,
  });
});

test("the viewer does not consume one of the 16 room sockets", async () => {
  const { party, socket } = setup();
  for (let i = 0; i < 13; i++) socket(random());
  const tv = socket(random());
  tv.serializeAttachment({ ...tv.deserializeAttachment(), viewer: random() });
  const request = new Request("https://example.test/signal?version=" + savedSupport.version);
  const old = Object.getOwnPropertyDescriptor(globalThis, "WebSocketPair");
  Object.defineProperty(globalThis, "WebSocketPair", {
    configurable: true,
    value: class {
      constructor() {
        throw Error("accepted for upgrade");
      }
    },
  });
  try {
    await expect(party.fetch(request)).rejects.toThrow("accepted for upgrade");
    socket(random());
    expect((await party.fetch(request)).status).toBe(429);
  } finally {
    if (old) Object.defineProperty(globalThis, "WebSocketPair", old);
    else Reflect.deleteProperty(globalThis, "WebSocketPair");
  }
});

test("cancelling another selection does not replay the previous result", () => {
  const { s, db, cmd, begin } = fixture("checkers");
  begin();
  s.table!.turn = null;
  db.table(s, now);
  expect(frame(s, db, now).last?.remaining).toBe(20000);
  expect(cmd(0, "reset")).toBe(true);
  expect(cmd(0, "select", { game: "chess" })).toBe(true);
  expect(cmd(0, "reset")).toBe(true);
  expect(frame(s, db, now + 1000).last?.remaining).toBe(0);
});

for (const game of tables)
  test("watcher delivery and last result: " + game, () => {
    const { s, db, begin, a, b } = fixture(game);
    begin();
    const watcher = participant(random(), 3, a.profile, now, random());
    s.members.push(watcher);
    if (game !== "poker") s.pair = [a.id, b.id];
    const board = liveBoards.has(game);
    const round = s.table!;
    for (const final of [false, true]) {
      if (final) {
        round.turn = null;
        db.table(s, now);
      }
      const roster = projection(s, watcher.id, final ? round : undefined);
      expect(roster.table).toBeUndefined();
      expect(roster.finalTable).toBeUndefined();
      expect(!!roster.screen).toBe(board);
      expect(checkOpening(JSON.stringify(roster), game)).not.toMatch(
        /"(cards|deck|secret|layout|ships|shots|asked|revealed|hands|history|hashes|state|action|votes|candidates|discard|shown|bet|legalActions)"/,
      );
    }
    expect(frame(s, db, now).last?.remaining).toBe(20000);
    expect(frame(s, db, now + 20000).last?.board).toBeUndefined();
  });

test("watching leaves room expiry and participants alone and departure unpairs", async () => {
  const { state, socket, send, party } = setup();
  const s = state(),
    secret = random(),
    ws = socket(random());
  s.tv = { id: random(), hash: await digest(secret), by: s.members[1]!.id };
  ws.serializeAttachment({ ...ws.deserializeAttachment(), until: Date.now() + 5000 });
  await send(ws, { type: "view", secret });
  await party.message(ws, "ping");
  expect(state().expires).toBe(s.expires);
  expect(state().members).toEqual(s.members);
  expect(state().phase).toBe(s.phase);
  depart(s, s.members[1]!.id);
  expect(s.tv).toBeUndefined();
  expect(s.active).toBeNull();
});
