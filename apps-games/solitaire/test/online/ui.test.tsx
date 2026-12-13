import { createMemoryAdapter } from "@web-games/kit";
import { canAutoComplete, playMove, type Session, startSession } from "@web-games/solitaire-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toSavedGame } from "../../src/game/engine";
import { byText, click, flush, type Mounted, mount, seedSave } from "../helpers";
import { MockBackend, MockIdentity, TODAY } from "./backend";
import { dailyWin, onlineFor, savedProgress } from "./fixtures";

let current: Mounted | null = null;
const restore: Array<() => void> = [];

beforeEach(() => {
  for (const [prop, value] of [
    ["clientWidth", 390],
    ["clientHeight", 640],
  ] as const) {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    Object.defineProperty(HTMLElement.prototype, prop, { configurable: true, get: () => value });
    restore.push(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, prop, original);
      else Reflect.deleteProperty(HTMLElement.prototype, prop);
    });
  }
});

afterEach(() => {
  current?.unmount();
  current = null;
  document.body.replaceChildren();
  for (const undo of restore.splice(0)) undo();
  vi.restoreAllMocks();
});

const configured = async (options: Parameters<typeof mount>[0] = {}) => {
  const backend = new MockBackend();
  const identity = new MockIdentity(backend, "uid-1");
  current = await mount({ ...options, createOnline: onlineFor(backend, identity) });
  return { app: current, backend, identity };
};

const text = (root: ParentNode, testId: string): string =>
  root.querySelector(`[data-testid=${testId}]`)?.textContent ?? "";

const open = async (app: Mounted, route: "settings" | "account" | "daily" | "leaderboard") => {
  app.env.router.push(route);
  await flush();
};

describe("without online configuration", () => {
  it("shows no online entry anywhere and makes no request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    current = await mount();
    expect(current.env.online.configured).toBe(false);
    await open(current, "settings");
    expect(current.host.querySelector("[aria-label=Online]")).toBeNull();
    await open(current, "daily");
    expect(byText(current.host, "button", "Daily leaderboards")).toBeNull();
    await open(current, "account");
    expect(text(current.host, "online-unavailable")).toContain("not available");
    await open(current, "leaderboard");
    expect(text(current.host, "online-unavailable")).toContain("not available");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("account screen", () => {
  it("is reachable from Settings and explains what is sent before anything happens", async () => {
    const { app, backend } = await configured();
    await open(app, "settings");
    await click(byText(app.host, "button", "Online account and cloud save"));
    expect(app.host.querySelector("[data-screen=account]")).not.toBeNull();
    expect(app.host.textContent).toContain("What is sent");
    expect(backend.calls).toEqual([]);
  });

  it("turns online on, shows the guest, links Apple, signs out", async () => {
    const { app, identity } = await configured();
    await open(app, "account");
    await click(byText(app.host, "button", "Turn on online features"));
    await flush();
    expect(app.host.querySelector("[data-testid=account-panel]")?.getAttribute("data-kind")).toBe(
      "guest",
    );
    expect(text(app.host, "display-name")).toMatch(/^Player/);
    expect(text(app.host, "sync-status")).toMatch(/Synced|Not synced/);

    await click(app.host.querySelector("[data-account-provider=apple]"));
    await flush();
    expect(app.host.querySelector("[data-testid=account-panel]")?.getAttribute("data-kind")).toBe(
      "apple",
    );
    expect(text(app.host, "account-saved-with")).toBe("Saved with Apple");
    expect(identity.uid).toBe("uid-1");

    await click(byText(app.host, "button", "Sign out"));
    await flush();
    expect(byText(app.host, "button", "Turn on online features")).not.toBeNull();
    expect(app.env.online.enabled()).toBe(false);
  });

  it("shows a failed attempt calmly and lets the player retry", async () => {
    const { app, backend } = await configured();
    await open(app, "account");
    backend.down = true;
    await click(byText(app.host, "button", "Turn on online features"));
    await flush();
    expect(app.host.querySelector("[data-testid=account-error]")).not.toBeNull();
    expect(app.host.querySelector("[data-screen=account]")).not.toBeNull();
    backend.down = false;
    await click(byText(app.host, "button", "Dismiss"));
    await click(byText(app.host, "button", "Turn on online features"));
    await flush();
    expect(app.host.querySelector("[data-testid=account-panel]")).not.toBeNull();
  });

  it("renames the player and validates the name first", async () => {
    const { app, backend } = await configured();
    await open(app, "account");
    await click(byText(app.host, "button", "Turn on online features"));
    await flush();
    await click(byText(app.host, "button", "Change"));
    const input = app.host.querySelector("[data-testid=name-input]") as HTMLInputElement;
    const set = async (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await flush();
      await click(byText(app.host, "button", "Save name"));
      await flush();
    };
    await set("x!");
    expect(text(app.host, "name-problem")).not.toBe("");
    expect(
      backend.calls.some((call) => call.method === "PUT" && call.path.endsWith("/profile")),
    ).toBe(false);
    await set("Card Shark");
    expect(text(app.host, "display-name")).toBe("Card Shark");
  });

  it("deletes the account in two steps and keeps the games unless asked to erase them", async () => {
    const adapter = createMemoryAdapter();
    await seedSave(adapter, {
      onboardingDone: true,
      settings: { autoMove: false, autoComplete: false, reducedMotion: true },
      stats: savedProgress(4, 3).stats,
    });
    const { app, backend } = await configured({ adapter });
    await open(app, "account");
    await click(byText(app.host, "button", "Turn on online features"));
    await flush();
    await click(byText(document.body, "button", "Delete account"));
    await click(byText(document.body, "button", "Continue"));
    await click(byText(document.body, "button", "Delete my account"));
    await flush();
    expect(backend.deleted).toEqual(["uid-1"]);
    expect(app.env.online.enabled()).toBe(false);
    expect(Object.keys(app.env.profile.get().stats)).not.toHaveLength(0);
    expect(byText(app.host, "button", "Turn on online features")).not.toBeNull();
  });

  it("can erase this device's progress together with the account", async () => {
    const adapter = createMemoryAdapter();
    await seedSave(adapter, {
      onboardingDone: true,
      settings: { autoMove: false, autoComplete: false, reducedMotion: true },
      stats: savedProgress(4, 3).stats,
    });
    const { app } = await configured({ adapter });
    await open(app, "account");
    await click(byText(app.host, "button", "Turn on online features"));
    await flush();
    await click(byText(document.body, "button", "Delete account"));
    await click(document.body.querySelector("[data-testid=delete-wipe]"));
    await click(byText(document.body, "button", "Continue"));
    await click(byText(document.body, "button", "Delete my account"));
    await flush();
    expect(Object.keys(app.env.profile.get().stats)).toHaveLength(0);
  });
});

describe("leaderboard screen", () => {
  it("asks to turn online on instead of failing", async () => {
    const { app, backend } = await configured();
    await open(app, "leaderboard");
    expect(app.host.querySelector("[data-testid=board-off]")).not.toBeNull();
    expect(backend.calls).toEqual([]);
  });

  it("lists the top, marks you and says when you are offline", async () => {
    const { app, backend } = await configured();
    backend.results.push({
      uid: "rival",
      date: TODAY,
      variant: "klondike",
      moves: 60,
      timeMs: 90_000,
      score: 1,
      at: 1,
    });
    backend.names.set("rival", "Rival");
    await app.env.online.account.enable();
    await app.env.online.outbox.submit({
      date: TODAY,
      variant: "klondike",
      moves: dailyWin("klondike", TODAY).moves,
      timeMs: 200_000,
    });
    app.env.router.push("leaderboard", { variant: "klondike", date: TODAY });
    await flush();
    await flush();
    const rows = Array.from(app.host.querySelectorAll("[data-testid=board-row]"));
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain("Rival");
    expect(rows[1]?.className).toContain("board-row--you");
    expect(rows[1]?.textContent).toContain("(you)");
    expect(text(app.host, "board-total")).toContain("2 players");

    backend.down = true;
    await click(byText(app.host, "button", "Spider"));
    await flush();
    await flush();
    expect(app.host.querySelector("[data-testid=board-offline]")).not.toBeNull();
    backend.down = false;
    await click(byText(app.host, "button", "Try again"));
    await flush();
    await flush();
    expect(text(app.host, "board-empty")).toContain("No results yet");
  });
});

/** A saved daily game at the first position where "auto-complete" can finish the deal. */
const seedNearlyWonDaily = async () => {
  const { daily, line } = dailyWin("klondike", TODAY);
  let session: Session = startSession(daily.deal);
  let played = 0;
  for (const m of line) {
    if (canAutoComplete(session.state)) break;
    session = playMove(session, m) as Session;
    played += 1;
  }
  expect(played).toBeLessThan(line.length);
  const adapter = createMemoryAdapter();
  await seedSave(adapter, {
    onboardingDone: true,
    settings: { autoMove: false, autoComplete: false, reducedMotion: true },
    games: { klondike: toSavedGame(session, 240, TODAY), spider: null, freecell: null },
  });
  return { adapter, line };
};

const finishByAutoComplete = async (app: Mounted): Promise<void> => {
  const { act } = await import("preact/test-utils");
  await click(byText(app.host, "button", "Continue"));
  await flush();
  await click(app.host.querySelector("[data-testid=control-auto]"));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
  });
  await flush();
};

describe("winning a daily deal", () => {
  it("sends the move list and shows the rank on the win sheet", async () => {
    const { adapter, line } = await seedNearlyWonDaily();
    const { app, backend } = await configured({ adapter });
    await app.env.online.account.enable();
    await finishByAutoComplete(app);
    expect(app.host.querySelector("[data-testid=win-moves]")).not.toBeNull();
    expect(backend.results).toHaveLength(1);
    expect(backend.results[0]?.moves).toBe(line.length);
    expect(text(app.host, "daily-rank")).toContain("Leaderboard rank 1");
  });

  it("keeps the win and shows it as waiting when the network is down", async () => {
    const { adapter } = await seedNearlyWonDaily();
    const { app, backend } = await configured({ adapter });
    await app.env.online.account.enable();
    backend.down = true;
    await finishByAutoComplete(app);
    expect(app.host.querySelector("[data-testid=win-moves]")).not.toBeNull();
    expect(app.env.profile.get().daily.results[`${TODAY}|klondike`]).toBeDefined();
    expect(text(app.host, "daily-queued")).toContain("sent when you are online");
    expect(app.env.online.outbox.state.get().queued).toHaveLength(1);
  });

  it("plays and wins normally with online features off", async () => {
    const { adapter } = await seedNearlyWonDaily();
    current = await mount({ adapter });
    expect(current.env.online.configured).toBe(false);
    await finishByAutoComplete(current);
    expect(current.host.querySelector("[data-testid=win-moves]")).not.toBeNull();
    expect(current.host.querySelector("[data-testid=daily-rank]")).toBeNull();
  });
});
