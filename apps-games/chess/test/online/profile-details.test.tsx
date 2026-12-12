import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMAILS_KEY, USERNAME_KEY } from "../../src/online/account";
import { byText, click, flush, type RouteSpec } from "../helpers/env";
import { open, resetApp, unmountAccountApp } from "./account-app";
import { holdProfile, type World } from "./world";

afterEach(unmountAccountApp);

const lobby: RouteSpec = { name: "online", params: undefined };

describe("settings: username and email", () => {
  const settings: RouteSpec = { name: "settingsSection", params: { section: "profile" } };
  const typeInto = async (root: ParentNode, value: string) => {
    const input = root.querySelector<HTMLInputElement>("[data-nickname-input]");
    if (input === null) throw new Error("no username input");
    input.value = value;
    await act(() => {
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const saveSheet = async () => {
    await click(byText(document.body, "button", "Save"));
    await flush(8);
  };

  it("shows the stored username and the Google email without a request", async () => {
    const { root, world } = await open(settings, undefined, "google", {
      [USERNAME_KEY]: "Maya_9",
      [EMAILS_KEY]: JSON.stringify([{ provider: "google", email: "maya@example.com" }]),
    });
    expect(world.requests).toEqual([]);
    expect(root.querySelector('[data-account-username="Maya_9"]')?.textContent).toContain("Maya_9");
    expect(root.querySelector('[data-account-email="maya@example.com"]')?.textContent).toContain(
      "maya@example.com",
    );
  });

  it("shows Apple's relay address as it is, and nothing when there is no email", async () => {
    const relay = await open(settings, undefined, "apple", {
      [USERNAME_KEY]: "Maya_9",
      [EMAILS_KEY]: JSON.stringify([{ provider: "apple", email: "x1y2@privaterelay.appleid.com" }]),
    });
    expect(relay.root.querySelector("[data-account-email]")?.textContent).toContain(
      "x1y2@privaterelay.appleid.com",
    );
    resetApp();
    const none = await open(settings, undefined, "google", { [USERNAME_KEY]: "Maya_9" });
    expect(none.root.querySelector("[data-account-email]")).toBeNull();
    expect(none.root.textContent).not.toContain("Email");
  });

  it("lets a saved account change the whole username", async () => {
    const { root, world } = await open(
      settings,
      (w) => {
        w.kind = "google";
      },
      "google",
      { [USERNAME_KEY]: "Maya_9" },
    );
    await click(byText(root, "button", "Change"));
    expect(document.body.querySelector("[data-username-prefix]")).toBeNull();
    expect(document.body.querySelector<HTMLInputElement>("[data-nickname-input]")?.value).toBe(
      "Maya_9",
    );
    await typeInto(document.body, "Rook_9");
    await saveSheet();
    expect(world.usernames).toEqual(["Rook_9"]);
    expect(root.querySelector('[data-account-username="Rook_9"]')).not.toBeNull();
    expect(document.body.querySelector("[data-nickname-input]")).toBeNull();
  });

  it("shows a fixed guest_ in front for a guest and sends the full name", async () => {
    const { root, world } = await open(settings, undefined, "guest", {
      [USERNAME_KEY]: "guest_Maya",
    });
    await click(byText(root, "button", "Change"));
    expect(document.body.querySelector("[data-username-prefix]")?.textContent).toBe("guest_");
    expect(document.body.querySelector<HTMLInputElement>("[data-nickname-input]")?.value).toBe(
      "Maya",
    );
    await typeInto(document.body, "Rook");
    await saveSheet();
    expect(world.usernames).toEqual(["guest_Rook"]);
    expect(root.querySelector('[data-account-username="guest_Rook"]')).not.toBeNull();
  });

  it("rejects names the rules forbid before asking the server", async () => {
    const { root, world } = await open(settings, undefined, "google", { [USERNAME_KEY]: "Maya_9" });
    await click(byText(root, "button", "Change"));
    for (const [typed, problem] of [
      ["ab", "invalid"],
      ["has space", "invalid"],
      ["guest_pal", "reserved"],
    ] as const) {
      await typeInto(document.body, typed);
      await saveSheet();
      expect(
        document.body.querySelector("[data-nickname-error]")?.getAttribute("data-nickname-error"),
      ).toBe(problem);
    }
    expect(world.usernames).toEqual([]);
  });

  it("tells a taken name from an invalid one and from a failure", async () => {
    const { root, world } = await open(
      settings,
      (w) => {
        w.kind = "google";
      },
      "google",
      { [USERNAME_KEY]: "Maya_9" },
    );
    await click(byText(root, "button", "Change"));
    const problem = () =>
      document.body.querySelector("[data-nickname-error]")?.getAttribute("data-nickname-error");
    await typeInto(document.body, "Taken_1");
    world.usernameError = "username_taken";
    await saveSheet();
    expect(problem()).toBe("taken");
    expect(document.body.textContent).toContain("That username is taken");
    world.usernameError = "invalid_username";
    await saveSheet();
    expect(problem()).toBe("invalid");
    expect(root.querySelector('[data-account-username="Maya_9"]')).not.toBeNull();
  });

  it("lists the username in the Settings list row", async () => {
    const { root } = await open({ name: "settings" }, undefined, "google", {
      [USERNAME_KEY]: "Maya_9",
    });
    expect(root.querySelector('[data-settings-row="profile"]')?.textContent).toContain(
      "Maya_9 · Saved with Google",
    );
  });
});

describe("lobby: waiting for the sign-in", () => {
  const loading = (root: ParentNode) => root.querySelector("[data-online-loading]");
  const wait = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };
  const held = (storedKind?: string) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    return open(
      lobby,
      (w) => {
        holdProfile(w);
        w.kind = (storedKind ?? "guest") as World["kind"];
      },
      storedKind,
    );
  };
  afterEach(() => {
    vi.useRealTimers();
  });

  it("says nothing at first, then a neutral message for a saved profile", async () => {
    const { root, world } = await held("google");
    expect(loading(root)).toBeNull();
    await wait(300);
    expect(loading(root)).toBeNull();
    await wait(200);
    expect(loading(root)?.textContent).toBe("Signing in…");
    expect(root.textContent).not.toContain("guest");
    world.gate?.release();
    await flush(8);
    expect(loading(root)).toBeNull();
    expect(root.querySelector('[data-online-profile="Alice"]')).not.toBeNull();
  });

  it("mentions the guest only when the stored kind is guest", async () => {
    const { root } = await held("guest");
    await wait(500);
    expect(loading(root)?.textContent).toBe("Signing in as a guest");
  });

  it("does not know the kind on a fresh install, so it stays neutral", async () => {
    const { root } = await held();
    await wait(500);
    expect(loading(root)?.textContent).toBe("Signing in…");
  });

  it("never flashes the message when the sign-in is quick", async () => {
    const { root, world } = await held("google");
    await wait(100);
    world.gate?.release();
    await flush(8);
    await wait(1000);
    expect(loading(root)).toBeNull();
    expect(root.querySelector('[data-online-profile="Alice"]')).not.toBeNull();
  });

  it("keeps showing the known profile while the session refreshes", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { root, world } = await open(lobby);
    expect(root.querySelector('[data-online-profile="Alice"]')).not.toBeNull();
    holdProfile(world);
    void world.online.loadProfile();
    await flush(8);
    await wait(1000);
    expect(loading(root)).toBeNull();
    expect(root.querySelector('[data-online-profile="Alice"]')).not.toBeNull();
    world.gate?.release();
    await flush(8);
    expect(root.querySelector('[data-online-profile="Alice"]')).not.toBeNull();
  });
});
