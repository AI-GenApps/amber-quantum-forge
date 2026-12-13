import { afterEach, describe, expect, it } from "vitest";
import { createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { saveOf } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

describe("Settings > Board", () => {
  it("no longer has the turn-the-board toggle, which lives in the Pass and Play setup", async () => {
    const test = await createTestEnv({
      route: { name: "settingsSection", params: { section: "board" } },
      save: (base) => ({ ...base, onboardingDone: true }),
    });
    mounted = await mountApp(test.env);
    await flush();
    const root = mounted.container;
    const labels = Array.from(root.querySelectorAll('[role="switch"]'), (el) =>
      (el.closest("label, .wg-toggle") ?? el).textContent?.trim(),
    );
    expect(labels).toHaveLength(5);
    expect(root.textContent).not.toMatch(/turn board|face player|flip board/i);
    expect(root.textContent).toContain("Show evaluation bar");
    // The value stays in the save as the default for the next Pass and Play setup.
    expect(saveOf(test).settings.flipBoard).toBe(true);
  });
});
