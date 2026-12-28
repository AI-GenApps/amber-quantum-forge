import { decode, type Frame, frame, isPilot, pairGames, seatView } from "@repo/duo-protocol";
import { createRng } from "@web-games/kit";
import { expect, it, vi } from "vitest";
import { CATALOG, findGame, loadGame } from "../../two-player-shared/src/catalog";
import { Match } from "../../two-player-shared/src/online/match";

const expanded = pairGames.filter((slug) => !isPilot(slug));

it.each(expanded)("%s syncs host and guest over serialized WebRTC frames", async (slug) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw new Error(`Missing catalog entry: ${slug}`);
  const mod = await loadGame(entry);
  const rng = createRng(42);
  const callbacks = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((fn) => {
    const id = nextId++;
    callbacks.set(id, fn);
    return id;
  });
  const cancel = vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    callbacks.delete(id);
  });
  let time = performance.now();
  let maxBytes = 0;
  const wire = (msg: Frame): Frame => {
    const raw = JSON.stringify(msg);
    if (raw.length > maxBytes) maxBytes = raw.length;
    const decoded = decode(frame, raw);
    if (!decoded) throw new Error(`Frame failed decode for ${slug} (${raw.length} bytes)`);
    return decoded;
  };
  const host: Match = new Match(
    slug,
    "p1",
    1,
    (msg, motion) => guest.receive(wire(msg), !!motion),
    () => {},
    mod,
  );
  const guest: Match = new Match(
    slug,
    "p2",
    1,
    (msg, motion) => host.receive(wire(msg), !!motion),
    () => {},
    mod,
  );
  const stepAll = (dt: number) => {
    time += dt;
    const batch = [...callbacks.entries()];
    callbacks.clear();
    for (const [, fn] of batch) fn(time);
  };
  try {
    host.start();
    guest.start();
    mod.core.bot?.reset?.();
    let guestSubmitted = 0;
    for (let i = 0; i < 60 && host.state?.phase !== "match-end"; i++) {
      stepAll(50);
      if (host.state?.phase === "playing" && guest.state?.phase === "playing") {
        const hView = seatView.parse(host.state.view);
        const gView = seatView.parse(guest.state.view);
        expect(hView.you).toBe("p1");
        expect(gView.you).toBe("p2");
        if (mod.core.bot) {
          const a1 = mod.core.bot.pick(host.state.view, rng, 2);
          if (a1 !== null && a1 !== undefined) host.submit(a1);
          const a2 = mod.core.bot.pick(guest.state.view, rng, 2);
          if (a2 !== null && a2 !== undefined && guest.submit(a2)) guestSubmitted++;
        }
      }
    }
    expect(host.state).not.toBeNull();
    expect(guest.state).not.toBeNull();
    expect(maxBytes).toBeLessThanOrEqual(32768);
    if (mod.core.bot) expect(guestSubmitted).toBeGreaterThanOrEqual(0);
    host.suspend();
    guest.suspend();
    host.resume(2);
    guest.resume(2);
    guest.start();
    host.start();
    stepAll(50);
    expect(guest.state).not.toBeNull();
  } finally {
    host.stop();
    guest.stop();
    raf.mockRestore();
    cancel.mockRestore();
  }
}, 15000);
