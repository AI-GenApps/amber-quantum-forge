import { afterEach, describe, expect, it, vi } from "vitest";
import { EMAILS_KEY, PROVIDERS_KEY, USERNAME_KEY } from "../../src/online/account";
import { byText, click, createTestEnv, flush, mountApp, type RouteSpec } from "../helpers/env";
import { adopt, open, resetApp, unmountAccountApp } from "./account-app";
import { createWorld, type World } from "./world";

afterEach(unmountAccountApp);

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
    const app = adopt(await mountApp({ ...test.env, online: world.online }));
    await flush(8);
    expect(app.container.querySelector("[data-account-provider]")).toBeNull();
    expect(app.container.querySelector("[data-account-panel]")?.textContent).toContain(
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
    expect(document.body.textContent).toContain("username, rating and online game history");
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

describe("profile card: both logins", () => {
  const settings: RouteSpec = { name: "settingsSection", params: { section: "profile" } };
  const saved = (kind: "apple" | "google") => (world: World) => {
    world.kind = kind;
  };
  const savedWith = (root: ParentNode) =>
    root.querySelector("[data-account-saved-with]")?.textContent ?? "";

  it("offers the other login on a saved profile, with the same branded button", async () => {
    const { root, linker } = await open(lobby, saved("google"), "google");
    expect(savedWith(root)).toBe("Saved with Google");
    expect(provider(root, "google")).toBeNull();
    expect(provider(root, "apple")?.textContent).toContain("Also sign in with Apple");
    expect(provider(root, "apple")?.className).toContain("ch-social-apple");
    vi.mocked(linker.currentProviders).mockResolvedValue(["google", "apple"]);
    vi.mocked(linker.link).mockResolvedValueOnce({ status: "linked" });
    await click(provider(root, "apple"));
    await flush(8);
    expect(linker.link).toHaveBeenCalledWith("apple");
    expect(savedWith(root)).toBe("Saved with Google and Apple");
    expect(root.querySelector("[data-account-add]")).toBeNull();
  });

  it("offers Google to an Apple profile", async () => {
    const { root } = await open(lobby, saved("apple"), "apple");
    expect(provider(root, "google")?.textContent).toContain("Also sign in with Google");
    expect(provider(root, "apple")).toBeNull();
  });

  it("explains that a login with its own profile cannot be added, with only OK", async () => {
    const { root, linker } = await open(lobby, saved("google"), "google");
    vi.mocked(linker.link).mockResolvedValueOnce({
      status: "conflict",
      switchToSaved: async () => undefined,
    });
    await click(provider(root, "apple"));
    await flush(8);
    const body = document.body;
    expect(body.querySelector('[data-account-taken="apple"]')?.textContent).toContain(
      "already has its own Chess profile",
    );
    expect(byText(body, "button", "Switch to it")).toBeNull();
    await click(byText(body, "button", "OK"));
    expect(body.querySelector("[data-account-taken]")).toBeNull();
    expect(savedWith(root)).toBe("Saved with Google");
    expect(provider(root, "apple")).not.toBeNull();
  });

  it("shows no error for a cancelled sheet", async () => {
    const { root, linker } = await open(lobby, saved("google"), "google");
    vi.mocked(linker.link).mockResolvedValueOnce({ status: "cancelled" });
    await click(provider(root, "apple"));
    await flush(8);
    expect(root.querySelector("[data-account-error]")).toBeNull();
    expect(document.body.querySelector("[data-account-taken]")).toBeNull();
  });

  it("shows each email with its provider when they differ, once when they match", async () => {
    const both = JSON.stringify(["google", "apple"]);
    const different = await open(settings, undefined, "google", {
      [PROVIDERS_KEY]: both,
      [EMAILS_KEY]: JSON.stringify([
        { provider: "google", email: "ann@gmail.com" },
        { provider: "apple", email: "x1@privaterelay.appleid.com" },
      ]),
    });
    const rows = [...different.root.querySelectorAll("[data-account-email]")];
    expect(rows.map((row) => row.getAttribute("data-account-email"))).toEqual([
      "ann@gmail.com",
      "x1@privaterelay.appleid.com",
    ]);
    expect(rows[0]?.textContent).toContain("Google email");
    expect(rows[1]?.textContent).toContain("Apple email");
    expect(savedWith(different.root)).toBe("Saved with Google and Apple");
    resetApp();
    const same = await open(settings, undefined, "google", {
      [PROVIDERS_KEY]: both,
      [EMAILS_KEY]: JSON.stringify([
        { provider: "google", email: "ann@gmail.com" },
        { provider: "apple", email: "ANN@gmail.com" },
      ]),
    });
    const once = [...same.root.querySelectorAll("[data-account-email]")];
    expect(once).toHaveLength(1);
    expect(once[0]?.textContent).toContain("Email");
    expect(once[0]?.textContent).not.toContain("Google email");
    expect(same.root.querySelector("[data-account-add]")).toBeNull();
  });

  it("lists both in the Settings row summary", async () => {
    const { root } = await open({ name: "settings" }, undefined, "apple", {
      [USERNAME_KEY]: "Maya_9",
      [PROVIDERS_KEY]: JSON.stringify(["google", "apple"]),
    });
    expect(root.querySelector('[data-settings-row="profile"]')?.textContent).toContain(
      "Maya_9 · Saved with Apple and Google",
    );
  });
});
