/// Username behaviour that every store must provide; run against the memory store
/// (`username-service.test.ts`) and PostgreSQL (`drizzle-postgres.test.ts`).
import { expect, it } from "vitest";
import type { harness } from "./test-helpers";

type Harness = ReturnType<typeof harness>;

/**
 * `tag` makes the names unique per run (the PostgreSQL database keeps its rows); `uid` does the
 * same for players. Both are short so the names stay within 20 characters.
 */
export function usernameScenarios(make: () => Harness, tag: () => string): void {
  const player = (base: string) => `${base}-${tag()}`;
  const corrupt = (h: Harness, uid: string, nickname: string) =>
    h.store.transact((tx) => tx.updatePlayer(uid, { nickname }, new Date(h.clock.now)));

  it("keeps usernames unique case-insensitively and lets the owner change the casing", async () => {
    const h = make();
    const [a, b] = [player("a"), player("b")];
    const name = `Alex${tag()}`;
    await h.service.setNickname(a, { nickname: name }, "google");
    for (const taken of [name, name.toLowerCase(), name.toUpperCase()]) {
      await expect(h.service.setNickname(b, { nickname: taken }, "apple")).rejects.toMatchObject({
        status: 409,
        code: "username_taken",
      });
    }
    expect(
      (await h.service.setNickname(a, { nickname: name.toLowerCase() }, "google")).nickname,
    ).toBe(name.toLowerCase());
    expect(
      (await h.service.setNickname(a, { nickname: name.toLowerCase() }, "google")).nickname,
    ).toBe(name.toLowerCase());
    // The failed attempt changed nothing for b.
    expect((await h.service.getProfile(b)).nickname).not.toBe(name);
  });

  it("serialises two players claiming the same username at once", async () => {
    const h = make();
    const name = `Race${tag()}`;
    const results = await Promise.allSettled([
      h.service.setNickname(player("r1"), { nickname: name }, "google"),
      h.service.setNickname(player("r2"), { nickname: name.toUpperCase() }, "google"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason).toMatchObject({ status: 409, code: "username_taken" });
  });

  it("gives guests the guest_ prefix and reserves it for them", async () => {
    const h = make();
    const [guest, linked, test] = [player("g"), player("l"), player("t")];
    const name = `Rook${tag()}`;
    expect((await h.service.setNickname(guest, { nickname: name }, "guest")).nickname).toBe(
      `guest_${name}`,
    );
    expect(
      (await h.service.setNickname(guest, { nickname: `guest_${name}` }, "guest")).nickname,
    ).toBe(`guest_${name}`);
    // The linked player may use the same text; it does not clash with the prefixed guest.
    expect((await h.service.setNickname(linked, { nickname: name }, "apple")).nickname).toBe(name);
    for (const kind of ["apple", "google", "other"] as const) {
      await expect(
        h.service.setNickname(test, { nickname: `Guest_${tag()}` }, kind),
      ).rejects.toMatchObject({ status: 400, code: "invalid_username" });
    }
    await expect(
      h.service.setNickname(guest, { nickname: "x".repeat(15) }, "guest"),
    ).rejects.toMatchObject({ status: 400, code: "invalid_username" });
  });

  it("creates free default names: guest_player#### for guests, player#### for the rest", async () => {
    const h = make();
    expect((await h.service.getProfile(player("dg"), "guest")).nickname).toMatch(
      /^guest_player\d{4}$/,
    );
    expect((await h.service.getProfile(player("dl"), "google")).nickname).toMatch(/^player\d{4}$/);
    const names = new Set<string>();
    for (let i = 0; i < 30; i++) names.add((await h.service.getProfile(player("m"))).nickname);
    expect(names.size).toBe(30);
  });

  it("adds or drops the guest_ prefix when the account kind changes", async () => {
    const h = make();
    const uid = player("kind");
    const name = `Mia${tag()}`;
    await h.service.setNickname(uid, { nickname: name }, "guest");
    expect((await h.service.getProfile(uid, "guest")).nickname).toBe(`guest_${name}`);
    // "Save with Google": the same uid now reads as a linked account.
    expect((await h.service.getProfile(uid, "google")).nickname).toBe(name);
    // Without a known kind the stored name is left as it is.
    expect((await h.service.getProfile(uid)).nickname).toBe(name);
    // A name set without prefix for a guest (before this rule existed) gets it on the next load.
    const old = player("old");
    await h.service.getProfile(old);
    await corrupt(h, old, `Old${tag()}`);
    expect((await h.service.getProfile(old, "guest")).nickname).toMatch(/^guest_Old/);
  });

  it("cleans legacy names and appends the smallest free number on a clash", async () => {
    const h = make();
    const t = tag();
    const holder = player("h");
    await h.service.setNickname(holder, { nickname: `Alex${t}` }, "google");
    const legacy = [player("x1"), player("x2"), player("x3")];
    for (const [index, uid] of legacy.entries()) {
      await h.service.getProfile(uid);
      await corrupt(h, uid, `${" ".repeat(index + 1)}Alex${t}`);
    }
    // Spaces and markup are cleaned; a clash gets 1, then 2 (not a gap).
    expect((await h.service.getProfile(legacy[0] as string, "google")).nickname).toBe(`Alex${t}1`);
    expect((await h.service.getProfile(legacy[1] as string, "google")).nickname).toBe(`Alex${t}2`);
    await corrupt(h, legacy[2] as string, `Shah  <Mat>${t}`);
    expect((await h.service.getProfile(legacy[2] as string, "google")).nickname).toBe(
      `Shah_Mat${t}`,
    );
  });

  it("keeps the number suffix within 20 characters", async () => {
    const h = make();
    const t = tag();
    const base = `${t}${"z".repeat(20)}`.slice(0, 20);
    await h.service.setNickname(player("long1"), { nickname: base }, "google");
    const other = player("long2");
    await h.service.getProfile(other);
    await corrupt(h, other, `${base}_extra`);
    const fitted = (await h.service.getProfile(other, "google")).nickname;
    expect(fitted).toBe(`${base.slice(0, 19)}1`);
    expect(fitted).toHaveLength(20);
  });

  it("frees the username when the account is deleted", async () => {
    const h = make();
    const [gone, newcomer, second] = [player("gone"), player("new"), player("sec")];
    const name = `Free${tag()}`;
    await h.service.setNickname(gone, { nickname: name }, "google");
    await h.service.setNickname(second, { nickname: `Sec${tag()}` }, "google");
    await h.service.deleteAccount(gone);
    await h.service.deleteAccount(second);
    expect((await h.service.setNickname(newcomer, { nickname: name }, "google")).nickname).toBe(
      name,
    );
  });
}
