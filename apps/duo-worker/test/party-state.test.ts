import { expect, it } from "bun:test";
import { member, prune, rosterFor, type State } from "../src/party-state";

function party(): State {
  return {
    members: [1, 2, 3].map((seat) => ({
      ...member("private", seat),
      until: 0,
      ready: true,
      ack: true,
    })),
    revision: 3,
    generation: 2,
    invite: "hidden",
    inviteUntil: 150,
    pending: [{ hash: "request", id: "waiting", code: "1234", until: 180 }],
    limit: 5,
    deadline: 0,
    phase: "lobby",
    expires: 1000,
  };
}
it("keeps credential digests and approval codes out of guest rosters", () => {
  const s = party();
  expect(rosterFor(s, s.members[1]?.id ?? "").pending).toEqual([]);
  const guest = JSON.stringify(rosterFor(s, s.members[1]?.id ?? ""));
  for (const secret of ["private", "hidden", "request", "waiting"])
    expect(guest).not.toContain(secret);
  expect(rosterFor(s, s.members[0]?.id ?? "").pending).toEqual([{ id: "waiting", code: "1234" }]);
});
it("expires invitations, abandoned seats and rooms after storage round trips", () => {
  const s = structuredClone(party());
  s.phase = "paused";
  const guest = s.members[1];
  if (!guest) throw Error("Missing guest");
  guest.until = 300;
  expect(prune(s, 150)).toBe(true);
  expect(s.pending).toHaveLength(0);
  expect(s.inviteUntil).toBe(0);
  expect(s.members).toHaveLength(3);
  expect(prune(s, 300)).toBe(true);
  expect(s.members.map((m) => m.seat)).toEqual([1, 3]);
  expect(s).toMatchObject({ phase: "lobby" });
  expect(s.members.every((m) => !m.ready && !m.ack)).toBe(true);
  expect(prune(s, 301)).toBe(true);
  expect(s.revision).toBe(4);
  expect(prune(s, 1000)).toBe(false);
});
it("cancels a stalled start without replacing the match generation", () => {
  const s = party();
  s.phase = "starting";
  s.deadline = 200;
  prune(s, 200);
  expect(s).toMatchObject({ phase: "lobby" });
  expect(s.generation).toBe(2);
  expect(s.revision).toBe(4);
});
it("keeps a late request through invite expiry without adding an active seat", () => {
  const s = party();
  s.phase = "playing";
  s.pending[0]!.waiting = true;
  s.pending[0]!.until = s.expires;
  expect(prune(s, 160)).toBe(true);
  expect(s.inviteUntil).toBe(0);
  expect(s.pending).toHaveLength(1);
  expect(s.members).toHaveLength(3);
  expect(s.phase).toBe("playing");
  expect(rosterFor(s, s.members[1]!.id).pending).toEqual([]);
  expect(prune(s, s.expires)).toBe(false);
});
it("shares the join profile only with a capable host and reads old requests", () => {
  const s = party();
  const host = s.members[0]?.id ?? "";
  const guest = s.members[1]?.id ?? "";
  const request = { id: "waiting", code: "1234" };
  expect(rosterFor(s, host, true, true).pending).toEqual([request]);
  const profile = { name: "River", avatar: "★", color: "sky" } as const;
  Object.assign(s.pending[0] ?? {}, { profile });
  expect(rosterFor(s, host, true).pending).toEqual([request]);
  expect(rosterFor(s, host, true, true).pending).toEqual([{ ...request, profile }]);
  expect(rosterFor(s, guest, true, true).pending).toEqual([]);
});
