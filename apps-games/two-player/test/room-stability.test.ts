import { manifest, type Roster } from "@repo/duo-protocol/party";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Link } from "../../two-player-shared/src/online/party/link";
import { RecoveryWindow } from "../../two-player-shared/src/online/party/recovery";
import { Session } from "../../two-player-shared/src/online/party/session";

function roster(count = 2): Roster {
  const members = Array.from({ length: count }, (_, i) => ({
    id: String(i + 1).repeat(64),
    seat: i + 1,
    online: true,
    ready: false,
    epoch: 2,
    until: 0,
  }));
  return {
    type: "roster",
    members,
    you: "2".repeat(64),
    selected: manifest.game,
    phase: "playing",
    generation: 1,
    revision: 3,
    limit: 5,
    pending: [],
    expires: 1000000,
    inviteUntil: 0,
    suggestion: null,
    coordinated: true,
  };
}
class Guest extends Session {
  readonly sendFrame = vi.fn();
  readonly signal = { readyState: 1, send: vi.fn(), close: vi.fn() } as unknown as WebSocket;
  constructor() {
    super(false, () => {});
    this.ws = this.signal;
    this.links.set("1".repeat(64), {
      epoch: 2,
      ready: true,
      channels: { ready: true },
      send: this.sendFrame,
      close: () => {},
    } as unknown as Link);
  }
  dropped() {
    this.recovery.lost(true);
  }
  syncRoster(r: Roster) {
    this.sync(r, this.signal);
  }
}
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
});
it.each([
  3, 5,
])("keeps a recovered channel past five minutes after staggered returns in a party of %i", (count) => {
  const s = new Guest();
  s.dropped();
  const r = roster(count);
  s.syncRoster({
    ...r,
    members: r.members.map((m) => (m.seat > 2 ? { ...m, online: false, until: 300000 } : m)),
  });
  expect(s.connected).toBeFalsy();
  vi.advanceTimersByTime(15000);
  s.syncRoster(r);
  expect(s.connected).toBe(true);
  vi.advanceTimersByTime(300000);
  expect(s.connected).toBe(true);
  s.close();
});
it("acknowledges a late recovery while proving stability", () => {
  const s = new Guest();
  s.dropped();
  vi.advanceTimersByTime(298000);
  s.syncRoster({ ...roster(), phase: "starting" });
  vi.advanceTimersByTime(3100);
  expect(s.signal.send).toHaveBeenCalledWith(
    JSON.stringify({ type: "ack", revision: 3, generation: 1 }),
  );
  s.close();
});
it("suspends expiry without buying more retries when a recovery fails", () => {
  const w = new RecoveryWindow();
  w.lost(true);
  vi.advanceTimersByTime(298000);
  w.healthy();
  vi.advanceTimersByTime(3000);
  expect(w.exhausted).toBe(false);
  expect(w.delay(true)).toBeNull();
});
it("keeps only the same seat and generation on a legacy table pause and countdown", () => {
  const s = new Guest();
  const r: Roster = { ...roster(), selected: "chess", coordinated: undefined };
  const table = { game: "chess", seq: 3, turn: 2 } as Roster["table"];
  s.syncRoster({ ...r, table });
  for (const phase of ["paused", "starting"] as const) {
    s.syncRoster({ ...r, phase });
    expect(s.roster?.table).toBe(table);
  }
  s.syncRoster({ ...r, phase: "paused", generation: 2 });
  expect(s.roster?.table).toBeUndefined();
  s.close();
});
it("reports an older Snakes board from the new host epoch without discarding the later move", () => {
  const s = new Guest();
  const r = roster();
  s.syncRoster(r);
  s.board = { move: 2, seats: [1, 2], positions: [4, 3], turn: 1, winner: null, die: 2 };
  s.receive("1".repeat(64), {
    type: "snapshot",
    generation: 1,
    revision: 3,
    epoch: 2,
    seq: 1,
    game: manifest.game,
    you: 2,
    ack: 0,
    board: { ...s.board, move: 1, turn: 2, positions: [4, 1] },
  });
  expect(s.board.move).toBe(2);
  expect(s.signal.send).toHaveBeenCalledWith(
    JSON.stringify({ type: "abort", revision: 3, generation: 1 }),
  );
  s.close();
});
it("preserves the recovery deadline when another seat leaves during the stability check", () => {
  const s = new Guest();
  const r = roster(3);
  s.dropped();
  vi.advanceTimersByTime(298000);
  s.syncRoster(r);
  vi.advanceTimersByTime(1000);
  s.syncRoster({
    ...r,
    members: r.members.map((m) => (m.seat === 3 ? { ...m, online: false, until: 600000 } : m)),
  });
  vi.advanceTimersByTime(5000);
  expect(s.exhausted).toBe(true);
  s.close();
});
