import { expect, spyOn, test } from "bun:test";
import { digest, random } from "../src/http";
import { day } from "../src/saved-state";
import { now } from "./saved-fixture";
import { setup } from "./saved-runtime";

function pending() {
  const x = setup();
  const report = { ...x.finish, type: "finish" as const, game: "tic-tac-toe" as const };
  expect(x.db.report(x.s, x.a.id, report, now)?.status).toBe("pending");
  return { ...x, objection: { ...report, winnerId: null } };
}
test("a rate limited objection survives a rematch, early alarms and a retry", async () => {
  const x = pending(),
    clock = spyOn(Date, "now").mockReturnValue(now + 1);
  try {
    for (const ws of [x.host, x.guest])
      await x.send(ws, {
        type: "pairReady",
        revision: x.state().revision,
        game: x.finish.game,
        afterMatchId: x.finish.matchId,
      });
    expect(x.state().active?.matchId).toBeTruthy();
    const replies: string[] = [];
    x.guest.send = (v) => {
      replies.push(JSON.parse(String(v)).type);
    };
    let success = false;
    Object.assign(x.env, { BUDGET: { limit: async () => ({ success }) } });
    clock.mockReturnValue(now + 9999);
    await x.send(x.guest, x.objection);
    expect(replies).toContain("retryFinish");
    clock.mockReturnValue(now + 70000);
    await x.party.run();
    await x.party.run();
    expect(x.db.next()).toBe(now + day);
    success = true;
    await x.send(x.guest, x.objection);
    expect(replies).toContain("receipt");
    expect(
      x.db.history(x.state(), { type: "history", scope: "room", requestId: random() }).results[0]
        ?.status,
    ).toBe("disputed");
  } finally {
    clock.mockRestore();
  }
});
for (const offset of [-1, 0, 1])
  test(
    "arrival decides an objection across delayed admission and doubled alarms " + offset,
    async () => {
      const x = pending(),
        clock = spyOn(Date, "now").mockReturnValue(now + day + offset);
      try {
        const report = x.send(x.guest, x.objection);
        await x.entered.promise;
        clock.mockReturnValue(now + day + 500);
        const alarms = [x.party.run(), x.party.run()];
        x.gate.resolve();
        await Promise.all([report, ...alarms]);
        expect(x.db.next()).toBe(0);
        expect(
          x.db.history(x.state(), { type: "history", scope: "room", requestId: random() })
            .results[0]?.status,
        ).toBe(offset < 0 ? "disputed" : "saved");
        expect(x.db.standings(x.state()).headToHead?.wins).toEqual([Number(offset >= 0), 0]);
      } finally {
        clock.mockRestore();
      }
    },
  );
test("summary settles a missed deadline without waiting for any alarm", async () => {
  const x = pending(),
    secret = random(),
    clock = spyOn(Date, "now").mockReturnValue(now + day + 1);
  try {
    x.a.hash = await digest(secret);
    const response = await x.party.fetch(
      new Request("https://example.com/summary", {
        method: "POST",
        body: "{}",
        headers: { Authorization: "Bearer " + secret },
      }),
    );
    expect(await response.json()).toMatchObject({ standings: { headToHead: { wins: [1, 0] } } });
    await x.party.run();
    await x.party.run();
    expect(x.db.standings(x.state()).headToHead?.wins).toEqual([1, 0]);
  } finally {
    clock.mockRestore();
  }
});
