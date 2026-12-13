import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { timeControl } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { setField } from "../helpers/clock";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
} from "../helpers/env";
import { saveOf } from "../helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const openSetup = async (mode: "ai" | "pass"): Promise<{ test: TestEnv; root: HTMLElement }> => {
  const test = await createTestEnv({ route: { name: "setup", params: { mode } } });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const start = (root: ParentNode) => click(byText(root, "button", "Start game"));

describe("lastGameConfig is saved when a game is started from the setup screen", () => {
  it("is empty until a game is started", async () => {
    const { test } = await openSetup("ai");
    expect(saveOf(test).lastGameConfig).toBeNull();
  });

  it("remembers the opponent, side and clock of a game vs the computer", async () => {
    const { test, root } = await openSetup("ai");
    await click(root.querySelector('[data-persona="ingrid"]'));
    await click(root.querySelector('[data-side="black"]'));
    await click(root.querySelector('[data-time="3+2"]'));
    await start(root);
    expect(saveOf(test).lastGameConfig).toEqual({
      mode: "ai",
      opponent: "ingrid",
      side: "black",
      time: timeControl(3, 2),
    });
  });

  it("keeps a random side random and an untimed game untimed", async () => {
    const { test, root } = await openSetup("ai");
    await click(root.querySelector('[data-side="random"]'));
    await start(root);
    expect(saveOf(test).lastGameConfig).toEqual({
      mode: "ai",
      opponent: "pip",
      side: "random",
      time: null,
    });
  });

  it("remembers names, separate clocks, start mode and seating of Pass and Play", async () => {
    const { test, root } = await openSetup("pass");
    const type = async (side: string, value: string) => {
      const input = root.querySelector<HTMLInputElement>(`[data-name-field="${side}"]`);
      if (input === null) throw new Error("no name field");
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await flush();
    };
    await type("white", "Asha");
    await type("black", "Ben");
    await click(root.querySelector('[data-time="custom"]'));
    await click(byText(root, "button", "Separate clocks"));
    await setField(root, "minutes", "10");
    await setField(root, "increment", "2");
    await setField(root, "minutes-black", "3");
    await setField(root, "increment-black", "5");
    await click(root.querySelector('[data-start-mode="chess960"]'));
    await click(byText(root, '[role="switch"]', "Flip board after each turn"));
    await start(root);
    expect(saveOf(test).lastGameConfig).toEqual({
      mode: "pass",
      opponent: null,
      side: "white",
      time: { white: timeControl(10, 2), black: timeControl(3, 5) },
      pass: {
        names: ["Asha", "Ben"],
        flipAfterTurn: false,
        startMode: "chess960",
        chess960Id: "random",
      },
    });
  });

  it("remembers the squares of a Balance Game", async () => {
    const { test, root } = await openSetup("pass");
    await click(root.querySelector('[data-start-mode="handicap"]'));
    await click(root.querySelector('[data-preset="noQueen"][data-preset-side="white"]'));
    await start(root);
    expect(saveOf(test).lastGameConfig?.pass).toMatchObject({
      startMode: "handicap",
      handicap: { white: ["d1"], black: [] },
    });
  });

  it("round trips: the setup opened from a saved config starts the same config again", async () => {
    const config = {
      mode: "pass",
      opponent: null,
      side: "white",
      time: { white: timeControl(5, 0), black: timeControl(3, 5) },
      pass: {
        names: ["Asha", "Ben"],
        flipAfterTurn: true,
        startMode: "handicap",
        handicap: { white: ["d1"], black: ["a8"] },
      },
    } as const;
    const test = await createTestEnv({
      route: { name: "setup", params: { mode: "pass", prefill: config } },
    });
    mounted = await mountApp(test.env);
    await flush();
    await start(mounted.container);
    expect(saveOf(test).lastGameConfig).toEqual(config);
  });
});

describe("online games never touch lastGameConfig", () => {
  it("no online code sets it", () => {
    const dir = join(import.meta.dirname, "../../src/online");
    const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((file) =>
      /\.tsx?$/.test(file),
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(readFileSync(join(dir, file), "utf8"), file).not.toContain("setLastGameConfig");
      expect(readFileSync(join(dir, file), "utf8"), file).not.toContain("lastGameConfig");
    }
  });
});
