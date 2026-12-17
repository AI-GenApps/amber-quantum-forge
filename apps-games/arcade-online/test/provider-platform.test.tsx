import { afterEach, describe, expect, it, vi } from "vitest";

const platform = vi.hoisted(() => ({ current: "web" }));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    getPlatform: () => platform.current,
    isNativePlatform: () => platform.current !== "web",
  },
}));

import { ProviderButtons } from "../src/ui/ProviderButtons";
import { providerAvailable } from "../src/ui/platform";
import { show, type View } from "./ui-helpers";

describe("providerAvailable", () => {
  it("hides only Apple, and only inside the Android app", () => {
    expect(providerAvailable("apple", "android")).toBe(false);
    expect(providerAvailable("apple", "ios")).toBe(true);
    expect(providerAvailable("apple", "web")).toBe(true);
    for (const p of ["web", "ios", "android"]) expect(providerAvailable("google", p)).toBe(true);
  });
});

describe("ProviderButtons by platform", () => {
  let view: View | undefined;
  afterEach(() => {
    view?.unmount();
    view = undefined;
    platform.current = "web";
  });

  const providers = async (name: string): Promise<(string | null)[]> => {
    platform.current = name;
    view = await show(<ProviderButtons disabled={false} onPick={() => undefined} />);
    return [...view.container.querySelectorAll("[data-account-provider]")].map((el) =>
      el.getAttribute("data-account-provider"),
    );
  };

  it.each(["web", "ios"])("shows Apple and Google on %s", async (name) => {
    expect(await providers(name)).toEqual(["apple", "google"]);
  });

  it("shows only Google in the Android app", async () => {
    expect(await providers("android")).toEqual(["google"]);
  });
});
