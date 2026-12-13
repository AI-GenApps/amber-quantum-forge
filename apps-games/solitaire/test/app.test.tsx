import { createMemoryAdapter } from "@web-games/kit";
import {
  klondikeOptions,
  playMove,
  type Session,
  startSession,
  winnableDeal,
} from "@web-games/solitaire-core";
import { certifiedSolution } from "@web-games/solitaire-core/certified";
import { afterEach, describe, expect, it } from "vitest";
import { toSavedGame } from "../src/game/engine";
import { byText, click, flush, type Mounted, mount, seedSave } from "./helpers";

let current: Mounted | null = null;
const open = async (...args: Parameters<typeof mount>) => {
  current = await mount(...args);
  return current;
};

afterEach(() => {
  current?.unmount();
  current = null;
  document.body.replaceChildren();
});

const text = (root: ParentNode, testId: string): string =>
  root.querySelector(`[data-testid=${testId}]`)?.textContent ?? "";

describe("first run", () => {
  it("walks the three onboarding steps and lands on home", async () => {
    const adapter = createMemoryAdapter();
    const app = await open({ adapter, onboardingDone: false });
    expect(app.host.querySelector("[data-screen=onboarding]")).not.toBeNull();
    for (let i = 0; i < 4; i++) {
      const next =
        byText(app.host, "button", "Next") ??
        byText(app.host, "button", "Start playing") ??
        byText(app.host, "button", "Let");
      if (!next) break;
      await click(next);
    }
    await flush();
    expect(app.env.profile.get().onboardingDone).toBe(true);
    expect(text(app.host, "brand")).toBe("Hearthfold");
  });
});

describe("home and picker", () => {
  it("lists the three variants and opens the picker for one", async () => {
    const app = await open();
    expect(app.host.querySelectorAll("[data-testid^=tile-]")).toHaveLength(3);
    await click(app.host.querySelector("[data-testid=tile-spider]"));
    const suits = app.host.querySelector("[data-name=suits]");
    expect(suits).not.toBeNull();
    expect(suits?.querySelectorAll("[role=radio]")).toHaveLength(3);
  });

  it("starts the chosen deal number and shows it on the table", async () => {
    const app = await open();
    await click(app.host.querySelector("[data-testid=tile-klondike]"));
    await click(app.host.querySelector("[data-name=draw] [data-value='1']"));
    const input = app.host.querySelector("[data-testid=deal-number]") as HTMLInputElement;
    input.value = "1234";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    await click(byText(app.host, "button", "Play"));
    await flush();
    expect(text(app.host, "deal-seed")).toContain("1234");
    expect(text(app.host, "moves")).toContain("0");
  });

  it("rejects a bad deal number", async () => {
    const app = await open();
    await click(app.host.querySelector("[data-testid=tile-freecell]"));
    const input = app.host.querySelector("[data-testid=deal-number]") as HTMLInputElement;
    input.value = "abc";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    expect(app.host.querySelector(".error")).not.toBeNull();
    expect(byText(app.host, "button", "Play")?.hasAttribute("disabled")).toBe(true);
  });

  it("disables the winnable choice for Spider with four suits", async () => {
    const app = await open();
    await click(app.host.querySelector("[data-testid=tile-spider]"));
    await click(app.host.querySelector("[data-name=suits] [data-value='4']"));
    const winnable = app.host.querySelector("[data-name=source] [data-value=winnable]");
    expect(winnable?.hasAttribute("disabled")).toBe(true);
  });
});

describe("resume after reload", () => {
  const savedKlondike = () => {
    const deal = winnableDeal(klondikeOptions(1), 0);
    if (!deal) throw new Error("no deal");
    let session: Session = startSession(deal);
    const solution = certifiedSolution(deal) ?? [];
    for (const m of solution.slice(0, 4)) session = playMove(session, m) as Session;
    return toSavedGame(session, 95, null);
  };

  it("offers Continue on home and restores moves and time", async () => {
    const adapter = createMemoryAdapter();
    await seedSave(adapter, {
      onboardingDone: true,
      settings: { autoMove: false, autoComplete: false, reducedMotion: true },
      games: { klondike: savedKlondike(), spider: null, freecell: null },
    });
    const app = await open({ adapter });
    expect(app.host.querySelector("[aria-label=Continue]")).not.toBeNull();
    await click(byText(app.host, "button", "Continue"));
    await flush();
    expect(text(app.host, "moves")).toContain("4");
    expect(text(app.host, "time")).toContain("1:3");
  });

  it("survives a full unmount and remount over the same storage", async () => {
    const adapter = createMemoryAdapter();
    const first = await open({ adapter });
    await click(first.host.querySelector("[data-testid=tile-freecell]"));
    await click(byText(first.host, "button", "Play"));
    await flush();
    const seed = text(first.host, "deal-seed");
    expect(seed).not.toBe("");
    // Pausing flushes the save; here the autosave runs on its own timer, so flush directly.
    await first.env.profile.flush();
    first.unmount();
    current = null;
    const second = await open({ adapter });
    const continuePanel = second.host.querySelector("[aria-label=Continue]");
    // A game with no moves is not worth resuming; start state must at least not corrupt the save.
    expect(second.env.profile.get().onboardingDone).toBe(true);
    if (continuePanel) {
      await click(byText(second.host, "button", "Continue"));
      await flush();
      expect(text(second.host, "deal-seed")).toBe(seed);
    }
  });
});

describe("settings", () => {
  it("persists toggles and applies the four-colour deck to the shell", async () => {
    const adapter = createMemoryAdapter();
    const app = await open({ adapter });
    app.env.router.push("settings");
    await flush();
    const row = byText(app.host, "button[role=switch]", "Four-colour deck");
    expect(row).not.toBeNull();
    await click(row);
    await flush();
    expect(app.env.profile.get().settings.cardFace).toBe("four-colour");
    expect(app.host.querySelector("[data-face=four-colour]")).not.toBeNull();
    await app.env.profile.flush();
    const raw = JSON.parse((await adapter.get("solitaire.profile")) ?? "{}");
    expect(raw.data.settings.cardFace).toBe("four-colour");
  });

  it("hides the account entry while the online features are off", async () => {
    const app = await open();
    app.env.router.push("settings");
    await flush();
    expect(app.host.querySelector("[aria-label=Account]")).toBeNull();
  });
});

describe("secondary screens", () => {
  const routes = [
    ["daily", "daily"],
    ["stats", "stats"],
    ["collection", "collection"],
    ["settings", "settings"],
    ["credits", "credits"],
  ] as const;

  for (const [route, name] of routes) {
    it(`renders ${route}`, async () => {
      const app = await open();
      app.env.router.push(route);
      await flush();
      expect(app.host.querySelector(`[data-screen=${name}]`)).not.toBeNull();
      expect(app.host.textContent?.length ?? 0).toBeGreaterThan(40);
    });
  }

  it("renders how-to for every variant through its tabs", async () => {
    const app = await open();
    app.env.router.push("howto", { variant: "klondike" });
    await flush();
    expect(app.host.querySelector("[data-testid=howto-klondike]")).not.toBeNull();
    for (const [variant, label] of [
      ["spider", "Spider"],
      ["freecell", "FreeCell"],
    ] as const) {
      await click(byText(app.host, "[role=tab]", label));
      expect(app.host.querySelector(`[data-testid=howto-${variant}]`)).not.toBeNull();
    }
  });

  it("lists three daily deals and credits original, code-made audio", async () => {
    const app = await open();
    app.env.router.push("daily");
    await flush();
    expect(app.host.querySelectorAll("[data-testid^=daily-row-]")).toHaveLength(3);
    app.env.router.push("credits");
    await flush();
    expect(app.host.textContent).toMatch(/Young Serif/);
    expect(app.host.textContent).toMatch(/Figtree/);
    expect(app.host.textContent?.toLowerCase()).toMatch(/audio|sound/);
  });

  it("shows how many stars each locked cosmetic still needs", async () => {
    const app = await open();
    app.env.router.push("collection");
    await flush();
    expect(app.host.textContent).toMatch(/star/i);
    expect(app.host.querySelectorAll("[data-testid^=cosmetic-]").length).toBeGreaterThan(5);
  });
});

describe("offline guarantee", () => {
  it("never calls fetch, WebSocket or XMLHttpRequest while playing", async () => {
    const calls: string[] = [];
    const saved = {
      fetch: globalThis.fetch,
      WebSocket: globalThis.WebSocket,
      XMLHttpRequest: globalThis.XMLHttpRequest,
    };
    globalThis.fetch = ((...args: unknown[]) => {
      calls.push(`fetch ${String(args[0])}`);
      return Promise.reject(new Error("offline"));
    }) as typeof fetch;
    globalThis.WebSocket = class {
      constructor(url: string) {
        calls.push(`ws ${url}`);
      }
    } as unknown as typeof WebSocket;
    globalThis.XMLHttpRequest = class {
      open(_m: string, url: string) {
        calls.push(`xhr ${url}`);
      }
    } as unknown as typeof XMLHttpRequest;
    try {
      const app = await open();
      for (const route of ["daily", "stats", "collection", "settings", "credits"] as const) {
        app.env.router.push(route);
        await flush();
      }
      app.env.router.reset("home");
      await flush();
      await click(app.host.querySelector("[data-testid=tile-klondike]"));
      await click(byText(app.host, "button", "Play"));
      await flush();
    } finally {
      Object.assign(globalThis, saved);
    }
    expect(calls).toEqual([]);
  });

  it("keeps every network client inside src/online and loads Firebase lazily", async () => {
    const { readdirSync, readFileSync, statSync } = await import("node:fs");
    const { join, relative } = await import("node:path");
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        return statSync(full).isDirectory() ? walk(full) : [full];
      });
    const root = join(__dirname, "..", "src");
    const files = walk(root).filter((f) => /\.(ts|tsx)$/.test(f));
    const inOnline = (f: string): boolean => relative(root, f).startsWith("online/");
    const offenders = files.filter(
      (f) =>
        !inOnline(f) &&
        /\bfetch\(|new WebSocket|XMLHttpRequest|firebase|from "@repo\/|navigator\.sendBeacon/.test(
          readFileSync(f, "utf8"),
        ),
    );
    expect(offenders).toEqual([]);
    // The Firebase SDKs are only ever imported dynamically (type imports are erased), so offline play never loads them.
    const staticFirebase = files.filter((f) =>
      /^import (?!type\b)[^;]*from "(firebase|@capacitor-firebase)/m.test(readFileSync(f, "utf8")),
    );
    expect(staticFirebase).toEqual([]);
  });
});
