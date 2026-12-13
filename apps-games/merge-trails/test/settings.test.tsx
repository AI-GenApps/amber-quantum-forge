import { afterEach, describe, expect, it } from "vitest";
import {
  byText,
  click,
  createTestEnv,
  type Mounted,
  mountApp,
  press,
  screenName,
  settle,
  skipOnboarding,
} from "./helpers/env";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
});

const switchOf = (root: ParentNode, label: string): HTMLElement =>
  Array.from(root.querySelectorAll<HTMLElement>('[role="switch"]')).find((el) =>
    el.textContent?.includes(label),
  ) as HTMLElement;

const openSettings = async (app: Mounted): Promise<void> => {
  await skipOnboarding(app);
  await click(byText(app.container, "Settings"));
};

describe("settings", () => {
  it("lists every switch and hides the account entry until online play exists", async () => {
    mounted = await mountApp(createTestEnv().env);
    await openSettings(mounted);
    expect(screenName(mounted.container)).toBe("settings");
    for (const label of [
      "Sound effects",
      "Haptics",
      "Reduce motion",
      "High contrast",
      "Colour-blind friendly tiles",
    ]) {
      expect(switchOf(mounted.container, label), label).toBeTruthy();
    }
    expect(mounted.container.textContent).not.toContain("Account");
    expect(mounted.container.textContent).not.toMatch(/sign in/i);
  });

  it("applies each switch at once and keeps it after a reload", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    await openSettings(mounted);
    const root = document.documentElement;
    await click(switchOf(mounted.container, "Sound effects"));
    await click(switchOf(mounted.container, "Haptics"));
    await click(switchOf(mounted.container, "Reduce motion"));
    await click(switchOf(mounted.container, "High contrast"));
    await click(switchOf(mounted.container, "Colour-blind friendly tiles"));
    expect(test.audio.sound).toBe(false);
    expect(root.dataset.reduced).toBe("true");
    expect(root.dataset.contrast).toBe("true");
    expect(root.dataset.palette).toBe("steady");
    expect(root.style.getPropertyValue("--wg-color-background")).toBe("#000000");
    await test.env.services.flush();
    mounted.unmount();

    const again = createTestEnv({ adapter: test.adapter });
    mounted = await mountApp(again.env);
    expect(screenName(mounted.container)).toBe("home");
    await click(byText(mounted.container, "Settings"));
    for (const label of ["Sound effects", "Haptics"]) {
      expect(switchOf(mounted.container, label).getAttribute("aria-checked"), label).toBe("false");
    }
    for (const label of ["Reduce motion", "High contrast", "Colour-blind friendly tiles"]) {
      expect(switchOf(mounted.container, label).getAttribute("aria-checked"), label).toBe("true");
    }
    expect(again.audio.sound).toBe(false);
    expect(document.documentElement.dataset.reduced).toBe("true");

    // Turn them back on so later tests start from the defaults.
    await click(switchOf(mounted.container, "Reduce motion"));
    await click(switchOf(mounted.container, "High contrast"));
    await click(switchOf(mounted.container, "Colour-blind friendly tiles"));
    expect(document.documentElement.dataset.palette).toBe("normal");
  });

  it("honours the system reduced-motion preference", async () => {
    const test = createTestEnv({ reducedSystem: true });
    mounted = await mountApp(test.env);
    await skipOnboarding(mounted);
    expect(document.documentElement.dataset.reduced).toBe("true");
    await click(byText(mounted.container, "Endless 4×4"));
    await press("ArrowLeft");
    await press("ArrowUp");
    expect(mounted.container.querySelector(".mt-fx")).toBeNull();
    expect(mounted.container.querySelector(".mt-tile--ghost")).toBeNull();
    expect(mounted.container.querySelector(".mt-tile--spawn, .mt-tile--merge")).toBeNull();
  });

  it("animates moves when motion is allowed, then clears the ghosts and effects", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    await skipOnboarding(mounted);
    await click(byText(mounted.container, "Campaign"));
    await click(mounted.container.querySelector('[data-level="1"]'));
    await click(byText(mounted.container, "Menu"));
    await click(byText(mounted.container, "Resume"));
    const keys = ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"];
    let sawMotion = false;
    for (let i = 0; i < 12; i += 1) {
      await press(keys[i % 4] as string);
      if (mounted.container.querySelector(".mt-tile--spawn, .mt-tile--merge, .mt-fx"))
        sawMotion = true;
    }
    expect(sawMotion).toBe(true);
    await waitForTimers();
    expect(mounted.container.querySelector(".mt-tile--ghost")).toBeNull();
    expect(mounted.container.querySelector(".mt-fx")).toBeNull();
  });

  it("erases progress only after a confirmation", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    await openSettings(mounted);
    test.env.services.update((profile) => ({
      ...profile,
      progress: { ...profile.progress, endless: { bestScore: 99, bestTier: 5, games: 3 } },
    }));
    await click(byText(mounted.container, "Reset progress"));
    await click(byText(mounted.container, "Keep my progress"));
    expect(test.env.services.profile.get().progress.endless.games).toBe(3);
    await click(byText(mounted.container, "Reset progress"));
    await click(byText(mounted.container, "Erase everything"));
    await settle();
    expect(test.env.services.profile.get().progress.endless.games).toBe(0);
    expect(screenName(mounted.container)).toBe("home");
  });
});

/** Waits long enough for the ghost and effect timers of the board (all under a second). */
const waitForTimers = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 900));
  await settle();
};
