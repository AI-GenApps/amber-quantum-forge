import { afterEach, describe, expect, it, vi } from "vitest";
import { type AccountLinker, KIND_KEY } from "../../src/online/account";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "../helpers/env";
import { createWorld, type World } from "./world";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const open = async (
  route: RouteSpec,
  setup: (world: World) => void = () => undefined,
  storedKind?: string,
) => {
  const test = await createTestEnv({
    route,
    save: (base) => ({
      ...base,
      onboardingDone: true,
      settings: { ...base.settings, appDesign: "classic" },
    }),
  });
  if (storedKind !== undefined) await test.adapter.set(KIND_KEY, storedKind);
  const linker: AccountLinker = {
    link: vi.fn(async () => {
      world.kind = "apple";
      return { status: "linked" } as const;
    }),
    signIn: vi.fn(async () => {
      world.uid = "u-saved";
      world.kind = "google";
      world.profile = { ...world.profile, nickname: "Saved", games: 40 };
      return { status: "signedIn" } as const;
    }),
    signOut: vi.fn(async () => undefined),
    currentProvider: vi.fn(async () => null),
  };
  const world = createWorld(test.adapter, () => test.time.now, linker);
  setup(world);
  mounted = await mountApp({ ...test.env, online: world.online });
  await flush(8);
  return { root: mounted.container, world, linker };
};

const lobby: RouteSpec = { name: "online", params: undefined };
const provider = (root: ParentNode, id: "apple" | "google") =>
  root.querySelector<HTMLElement>(`[data-account-provider="${id}"]`);

describe("lobby: save your profile", () => {
  it("offers Apple and Google to a guest, with the promise line", async () => {
    const { root } = await open(lobby);
    const panel = root.querySelector('[data-account-panel="lobby"]');
    expect(panel?.textContent).toContain("Save your profile");
    expect(panel?.textContent).toContain("Keep your rating and games on any device");
    expect(provider(root, "apple")?.textContent).toContain("Sign in with Apple");
    expect(provider(root, "google")?.textContent).toContain("Sign in with Google");
  });

  it("links Apple and then says the profile is saved with Apple", async () => {
    const { root, linker } = await open(lobby);
    await click(provider(root, "apple"));
    await flush(8);
    expect(linker.link).toHaveBeenCalledWith("apple");
    expect(root.querySelector('[data-account-kind="apple"]')?.textContent).toContain(
      "Saved with Apple",
    );
    expect(provider(root, "apple")).toBeNull();
  });

  it("asks what to do when the Apple ID has a saved profile, and switches", async () => {
    const { root, linker, world } = await open(lobby);
    vi.mocked(linker.link).mockResolvedValueOnce({
      status: "conflict",
      switchToSaved: async () => {
        world.uid = "u-saved";
        world.kind = "apple";
        world.profile = { ...world.profile, nickname: "Saved" };
      },
    });
    await click(provider(root, "apple"));
    await flush(8);
    expect(document.body.textContent).toContain("This Apple ID already has a saved profile");
    await click(byText(document.body, "button", "Switch to it"));
    await flush(8);
    expect(document.body.textContent).not.toContain("already has a saved profile");
    expect(root.querySelector('[data-online-profile="Saved"]')).not.toBeNull();
    expect(root.querySelector('[data-account-kind="apple"]')).not.toBeNull();
  });

  it("keeps playing as a guest when the player declines", async () => {
    const { root, linker } = await open(lobby);
    vi.mocked(linker.link).mockResolvedValueOnce({
      status: "conflict",
      switchToSaved: async () => undefined,
    });
    await click(provider(root, "google"));
    await flush(8);
    expect(document.body.textContent).toContain("This Google account already has a saved profile");
    await click(byText(document.body, "button", "Keep playing as guest"));
    expect(document.body.textContent).not.toContain("already has a saved profile");
    expect(root.querySelector('[data-online-profile="Alice"]')).not.toBeNull();
    expect(provider(root, "apple")).not.toBeNull();
  });

  it("shows the error-code line when linking fails", async () => {
    const { root, linker } = await open(lobby);
    vi.mocked(linker.link).mockRejectedValueOnce({ code: "auth/timeout" });
    await click(provider(root, "apple"));
    await flush(8);
    expect(root.querySelector('[data-account-error-code="auth/timeout"]')).not.toBeNull();
    expect(provider(root, "apple")).not.toBeNull();
  });

  it("signs out a saved profile and goes back to the guest offer", async () => {
    const { root, linker, world } = await open(lobby, (w) => {
      w.kind = "google";
    });
    expect(root.querySelector('[data-account-kind="google"]')?.textContent).toContain(
      "Saved with Google",
    );
    world.kind = "guest";
    await click(byText(root, "button", "Sign out"));
    await flush(8);
    expect(linker.signOut).toHaveBeenCalledTimes(1);
    expect(root.querySelector("[data-account-kind]")).toBeNull();
  });

  it("hides the buttons without Apple and Google in the build", async () => {
    const test = await createTestEnv({
      route: lobby,
      save: (base) => ({ ...base, onboardingDone: true }),
    });
    const world = createWorld(test.adapter, () => test.time.now);
    mounted = await mountApp({ ...test.env, online: world.online });
    await flush(8);
    expect(mounted.container.querySelector("[data-account-provider]")).toBeNull();
    expect(mounted.container.querySelector("[data-account-panel]")?.textContent).toContain(
      "Playing as a guest",
    );
  });
});

describe("fresh install: already have a profile", () => {
  const fresh = (world: World) => {
    world.profile = { ...world.profile, nickname: "Player1234", games: 0 };
  };

  it("reveals the buttons from a small link and switches to the saved profile", async () => {
    const { root, linker } = await open(lobby, fresh);
    expect(root.querySelector("[data-nickname-input]")).not.toBeNull();
    const restore = document.body.querySelector("[data-account-restore]");
    expect(provider(restore ?? document.body, "apple")).toBeNull();
    await click(byText(document.body, "button", "Already have a profile? Sign in"));
    await click(provider(restore ?? document.body, "google"));
    await flush(8);
    expect(linker.signIn).toHaveBeenCalledWith("google");
    expect(root.querySelector("[data-nickname-input]")).toBeNull();
    expect(root.querySelector('[data-online-profile="Saved"]')).not.toBeNull();
  });
});

describe("settings: online profile", () => {
  const settings: RouteSpec = { name: "settingsSection", params: { section: "profile" } };

  it("makes no request on its own and says the player has not played online", async () => {
    const { root, world } = await open(settings);
    expect(world.requests).toEqual([]);
    expect(root.querySelector('[data-account-panel="settings"]')?.textContent).toContain(
      "You have not played online yet",
    );
    expect(byText(root, "button", "Delete my online profile")).toBeNull();
  });

  it("shows the saved account without a request, and signs out", async () => {
    const { root, world, linker } = await open(settings, undefined, "apple");
    expect(world.requests).toEqual([]);
    expect(root.querySelector('[data-account-kind="apple"]')?.textContent).toContain(
      "Saved with Apple",
    );
    await click(byText(root, "button", "Sign out"));
    await flush(8);
    expect(linker.signOut).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[data-account-kind="none"]')).not.toBeNull();
  });

  it("deletes the profile after two confirmations that say what goes", async () => {
    const { root, world, linker } = await open(settings, undefined, "guest");
    await click(byText(root, "button", "Delete my online profile"));
    expect(document.body.textContent).toContain("nickname, rating and online game history");
    expect(document.body.textContent).toContain("Deleted player");
    await click(byText(document.body, "button", "Continue"));
    expect(document.body.textContent).toContain("This cannot be undone");
    expect(world.requests).toEqual([]);
    await click(byText(document.body, "button", "Delete profile"));
    await flush(8);
    expect(world.requests).toEqual(["POST /api/auth/exchange", "DELETE /api/games/chess/account"]);
    expect(linker.signOut).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[data-account-kind="none"]')).not.toBeNull();
  });

  it("can back out of the first confirmation", async () => {
    const { root, world } = await open(settings, undefined, "guest");
    await click(byText(root, "button", "Delete my online profile"));
    await click(byText(document.body, "button", "Cancel"));
    expect(document.body.textContent).not.toContain("Delete your online profile?");
    expect(world.requests).toEqual([]);
  });

  it("shows the error code when the server could not finish deleting", async () => {
    const { root, world } = await open(
      settings,
      (w) => {
        w.deleteStatus = 503;
      },
      "google",
    );
    await click(byText(root, "button", "Delete my online profile"));
    await click(byText(document.body, "button", "Continue"));
    await click(byText(document.body, "button", "Delete profile"));
    await flush(8);
    expect(
      root.querySelector('[data-account-error-code="chess_account_deletion_incomplete"]'),
    ).not.toBeNull();
    // Nothing was signed out: the player can retry the deletion.
    expect(world.online.auth.uid()).toBe("u-white");
  });
});
