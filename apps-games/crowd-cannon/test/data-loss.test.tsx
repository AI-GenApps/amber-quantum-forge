import { emptySave, type Save } from "@web-games/crowd-cannon-core";
import { createMemoryAdapter } from "@web-games/kit";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createOnline } from "../src/online";
import { upgradeTrack } from "../src/save/actions";
import { PROFILE_KEY } from "../src/save/profile";
import { createServices } from "../src/save/services";
import { CONFIG, fakeLinker, identity, MiniServer, paths } from "./helpers/server";
import { click, type Harness, mountApp } from "./support";

/**
 * The two data-loss bugs of the second browser check (fake sign-in build), and the account copy
 * around them: a reset must never replace a richer cloud save by accident, and after the account
 * is deleted a reload must not upload anything.
 */

let live: Harness | null = null;
afterEach(() => {
  live?.unmount();
  live = null;
});

const wait = async (ms = 10): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};

const stored = (progress: Partial<Save> = {}): Record<string, string> => ({
  [PROFILE_KEY]: JSON.stringify({
    v: 1,
    data: {
      progress: {
        ...emptySave(),
        stars: emptySave().stars.map((_, i) => (i < 3 ? 3 : 0)),
        ...progress,
      },
      prefs: { highContrast: false, leftHanded: false, onboarded: true },
      daily: null,
    },
  }),
});

/** The fake sign-in build: a backend and a guest, but no Apple or Google. */
const fakeAuthBuild = (server: MiniServer) => ({
  config: CONFIG,
  fetch: server.fetch,
  identity,
});

const screenOf = (app: Harness): string | null =>
  app.container.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

/** A page reload: the same storage, a new app. */
const reload = async (app: Harness, server: MiniServer): Promise<Harness> => {
  const entries = (app.env.services.adapter as unknown as { entries: Map<string, string> }).entries;
  const snapshot = Object.fromEntries(entries);
  app.unmount();
  return mountApp(snapshot, undefined, { online: fakeAuthBuild(server) });
};

const coinsOf = (server: MiniServer): number | undefined =>
  (server.save?.payload as Save | undefined)?.coins;

const resetFromSettings = async (app: Harness, eraseCloud: boolean): Promise<void> => {
  await click(app.container, "Settings");
  await wait();
  await click(app.container, "Reset progress");
  await wait();
  if (eraseCloud) {
    const toggle = document.body.querySelector<HTMLElement>('[role="dialog"] [role="switch"]');
    expect(toggle).not.toBeNull();
    await act(() => toggle?.click());
  }
  await click(document.body, "Erase everything");
  await wait(60);
};

describe("bug A: reset progress and the cloud save", () => {
  it("a device-only reset restores from the cloud and never uploads the empty save, even after a reload", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 54 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    expect(coinsOf(server)).toBe(54);
    const putsBefore = server.callsTo("PUT", paths.save).length;

    await resetFromSettings(live, false);
    live = await reload(live, server);
    await wait(80);

    // The cloud still holds the progress and so does this device again.
    expect(coinsOf(server)).toBe(54);
    expect(((server.save?.payload ?? emptySave()) as Save).stars.slice(0, 3)).toEqual([3, 3, 3]);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(putsBefore);
    expect(live.env.services.profile.get().progress.coins).toBe(54);
    expect(screenOf(live)).toBe("home");
  });

  it("a device-only reset of a save with coins but no stars restores the coins instead of overwriting the cloud (#54)", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 54, stars: emptySave().stars }), undefined, {
      online: fakeAuthBuild(server),
    });
    await wait(60);
    expect(coinsOf(server)).toBe(54);
    const putsBefore = server.callsTo("PUT", paths.save).length;

    // Equal progress (0 stars on both sides): only the dropped base tells a reset from play.
    await resetFromSettings(live, false);
    await wait(80);
    expect(coinsOf(server)).toBe(54);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(putsBefore);
    expect(live.env.services.profile.get().progress.coins).toBe(54);
  });

  it("coins spent on another device are not refunded when this device changed nothing (#54)", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 100 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    expect(coinsOf(server)).toBe(100);
    // The other device spends 70 coins and uploads.
    server.save = {
      ...(server.save as NonNullable<typeof server.save>),
      revision: (server.save?.revision ?? 0) + 1,
      payload: { ...(server.save?.payload as Save), coins: 30 },
    };
    await act(async () => {
      await live?.env.online.resume();
    });
    await wait(60);
    expect(live.env.services.profile.get().progress.coins).toBe(30);
    expect(coinsOf(server)).toBe(30);
  });

  it("adopting the cloud copy keeps this device's switches and uploads nothing, however often it syncs (#54)", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 100 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    const cloud = server.save as NonNullable<typeof server.save>;
    // The other device spent coins and has its sound switched off.
    server.save = {
      ...cloud,
      revision: cloud.revision + 1,
      payload: {
        ...(cloud.payload as Save),
        coins: 30,
        settings: { ...(cloud.payload as Save).settings, sound: false },
      },
    };
    const puts = server.callsTo("PUT", paths.save).length;
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        await live?.env.online.resume();
      });
      await wait(40);
    }
    const progress = live.env.services.profile.get().progress;
    expect(progress.coins).toBe(30);
    expect(progress.settings.sound).toBe(true);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(puts);
  });

  it("says what a reset does to the cloud save, and only offers the choice when there is one", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 54 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    await click(live.container, "Settings");
    await wait();
    await click(live.container, "Reset progress");
    await wait();
    const note = () => document.body.querySelector('[data-testid="reset-cloud-note"]')?.textContent;
    expect(note()).toContain("Your cloud save is not changed");
    expect(note()).toContain("gets your stars and coins back");
    // The fake sign-in build cannot sign in: the dialog must not talk about signing in again.
    const dialog = document.body.querySelector('[role="dialog"]')?.textContent ?? "";
    expect(dialog).not.toMatch(/sign(ing)? in/i);
    expect(dialog).not.toContain("kept until you delete");
    const toggle = document.body.querySelector<HTMLElement>('[role="dialog"] [role="switch"]');
    await act(() => toggle?.click());
    expect(note()).toContain("erased too");
  });

  it("'also erase my cloud save' is the explicit way to erase it: the cloud and the device both start over", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 54 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    expect(coinsOf(server)).toBe(54);

    await resetFromSettings(live, true);
    expect(coinsOf(server)).toBe(0);
    live = await reload(live, server);
    await wait(80);
    expect(coinsOf(server)).toBe(0);
    expect(live.env.services.profile.get().progress.coins).toBe(0);
    expect(screenOf(live)).toBe("onboarding");
  });

  it("when offline the erase choice waits and is applied once the network is back", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 54 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    server.offline = true;
    await resetFromSettings(live, true);
    expect(coinsOf(server)).toBe(54);
    server.offline = false;
    live = await reload(live, server);
    await wait(80);
    expect(coinsOf(server)).toBe(0);
    expect(live.env.services.profile.get().progress.coins).toBe(0);
  });

  it("without online play the reset dialog says nothing about a cloud", async () => {
    live = await mountApp(stored({ coins: 54 }));
    await click(live.container, "Settings");
    await wait();
    await click(live.container, "Reset progress");
    await wait();
    expect(document.body.textContent).not.toMatch(/cloud/i);
  });
});

describe("bug B: after deleting the account nothing is uploaded until the player says so", () => {
  const deleteKeepingLocal = async (app: Harness): Promise<void> => {
    await click(app.container, "Settings");
    await wait();
    await click(app.container, "Account");
    await wait();
    await click(document.body, "Delete account");
    await click(document.body, "Continue");
    await click(document.body, "Delete my account");
    await wait(60);
  };

  it("a reload after deletion makes no sign in and no upload, and keeps the local progress", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 77 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    await deleteKeepingLocal(live);
    expect(server.deleted).toBe(true);
    expect(server.save).toBeNull();
    const calls = server.calls.length;

    live = await reload(live, server);
    await wait(100);
    await act(async () => {
      await live?.env.online.resume();
    });
    await wait(50);

    expect(server.calls.slice(calls)).toEqual([]);
    expect(server.save).toBeNull();
    expect(live.env.services.profile.get().progress.coins).toBe(77);
    expect(live.env.online.sync.state.get().status).toBe("unavailable");
  });

  it("starting again on purpose signs in a new guest and uploads the progress", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 77 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    await deleteKeepingLocal(live);
    live = await reload(live, server);
    await wait(60);
    await click(live.container, "Settings");
    await wait();
    await click(live.container, "Account");
    await wait();
    await click(document.body, "Turn on cloud save");
    await wait(100);
    expect(coinsOf(server)).toBe(77);
    expect(live.env.online.sync.state.get().status).toBe("synced");
    expect(live.env.online.account.state.get().paused).toBe(false);
  });
});

describe("bug 7: the account copy tells the same story everywhere", () => {
  const noteOf = (app: Harness): string =>
    app.container.querySelector('[data-testid="account-note"]')?.textContent ?? "";

  it("guest in the fake sign-in build: the cloud save is there and only this device reaches it", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 5 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    await click(live.container, "Settings");
    await wait();
    expect(noteOf(live)).toContain("saved to the cloud for this device only");
    expect(noteOf(live)).toContain("Signing in is not available");
    expect(document.body.querySelector("[data-sync-badge]")?.getAttribute("data-sync-badge")).toBe(
      "synced",
    );
  });

  it("after deletion the note, the badge, the sheet and the reset dialog all say the cloud save is off", async () => {
    const server = new MiniServer();
    live = await mountApp(stored({ coins: 5 }), undefined, { online: fakeAuthBuild(server) });
    await wait(60);
    await click(live.container, "Settings");
    await wait();
    await click(live.container, "Account");
    await wait();
    await click(document.body, "Delete account");
    await click(document.body, "Continue");
    await click(document.body, "Delete my account");
    await wait(60);

    // The sheet: no "guest", no "Saved", an explicit way back.
    const sheet = document.body.querySelector('[data-account-sheet="true"]')?.textContent ?? "";
    expect(sheet).toContain("Cloud save is off on this device");
    expect(sheet).not.toContain("playing as a guest");
    expect(sheet).toContain("Turn on cloud save");
    await click(document.body, "Close");
    await wait();
    // Settings: the note agrees and no badge claims a cloud save.
    expect(noteOf(live)).toContain("Cloud save is off on this device");
    expect(noteOf(live)).not.toContain("saved to the cloud");
    expect(document.body.querySelector("[data-sync-badge]")).toBeNull();
    // Reset: only this device is affected, nothing about recovering from a sign in.
    await click(live.container, "Reset progress");
    await wait();
    const dialog = document.body.querySelector('[role="dialog"]')?.textContent ?? "";
    expect(dialog).toContain("only this device is affected");
    expect(dialog).not.toMatch(/sign(ing)? in/i);
    expect(document.body.querySelector('[role="dialog"] [role="switch"]')).toBeNull();
  });

  it("a build that can sign in offers the sign in again and keeps the wording consistent", async () => {
    const server = new MiniServer();
    server.linked = ["apple"];
    live = await mountApp(stored({ coins: 5 }), undefined, {
      online: { ...fakeAuthBuild(server), linker: fakeLinker(server) },
    });
    await wait(60);
    await click(live.container, "Settings");
    await wait();
    expect(noteOf(live)).toContain("follow you to any device you sign in on");
    await click(live.container, "Reset progress");
    await wait();
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain(
      "Your cloud save is not changed",
    );
  });
});

describe("play that lands while the cloud answers is uploaded, not marked as synced (#54)", () => {
  it("a level cleared during the first sync of a device with no base goes up and survives the next adopt", async () => {
    const server = new MiniServer();
    // The cloud holds 3 levels at 3 stars (9) and 50 coins; this device is new.
    server.save = {
      revision: 5,
      version: 1,
      updatedAt: "x",
      payload: {
        ...emptySave(),
        coins: 50,
        stars: emptySave().stars.map((_, i) => (i < 3 ? 3 : 0)),
      },
    };
    const services = createServices({ adapter: createMemoryAdapter() });
    const real = server.fetch.getMockImplementation() as NonNullable<
      ReturnType<typeof server.fetch.getMockImplementation>
    >;
    let landed = false;
    server.fetch.mockImplementation(async (url: string, init?: RequestInit) => {
      const answer = await real(url, init);
      if (!landed && (init?.method ?? "GET") === "GET" && url.endsWith(paths.save)) {
        landed = true;
        // The player clears level 4 while the cloud copy is on its way.
        services.update((profile) => ({
          ...profile,
          progress: {
            ...profile.progress,
            stars: profile.progress.stars.map((value, i) => (i === 3 ? 2 : value)),
          },
        }));
      }
      return answer;
    });
    const online = createOnline(services, { ...fakeAuthBuild(server) });
    await online.start();
    await online.sync.run();
    const starsOf = (save: Save | undefined) => save?.stars.slice(0, 4);
    expect(starsOf(services.profile.get().progress)).toEqual([3, 3, 3, 2]);
    expect(starsOf(server.save?.payload as Save)).toEqual([3, 3, 3, 2]);

    // The other device earns more and spends coins; this device did nothing since: it adopts.
    const cloud = server.save as NonNullable<typeof server.save>;
    server.save = {
      ...cloud,
      revision: cloud.revision + 1,
      payload: {
        ...(cloud.payload as Save),
        coins: 20,
        stars: emptySave().stars.map((_, k) => [3, 3, 3, 2, 3][k] ?? 0),
      },
    };
    await online.sync.run();
    expect(services.profile.get().progress.coins).toBe(20);
    expect(starsOf(services.profile.get().progress)).toEqual([3, 3, 3, 2]);
  });

  it("with no race, a first sync restores from the cloud and uploads nothing", async () => {
    const server = new MiniServer();
    server.save = {
      revision: 5,
      version: 1,
      updatedAt: "x",
      payload: {
        ...emptySave(),
        coins: 50,
        stars: emptySave().stars.map((_, i) => (i < 3 ? 3 : 0)),
      },
    };
    const services = createServices({ adapter: createMemoryAdapter() });
    const online = createOnline(services, { ...fakeAuthBuild(server) });
    await online.start();
    await online.sync.run();
    expect(services.profile.get().progress.coins).toBe(50);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(0);
  });
});

describe("a purchase is not undone by the sync", () => {
  it("coins spent on an upgrade stay spent, locally and in the cloud", async () => {
    const server = new MiniServer();
    const services = createServices({ adapter: createMemoryAdapter() });
    services.update((profile) => ({
      ...profile,
      progress: {
        ...profile.progress,
        stars: profile.progress.stars.map((_, i) => (i < 3 ? 3 : 0)),
        coins: 500,
      },
    }));
    const online = createOnline(services, { ...fakeAuthBuild(server) });
    await online.start();
    expect(coinsOf(server)).toBe(500);

    const bought = upgradeTrack(services.profile.get(), "fire");
    expect(bought.ok).toBe(true);
    if (bought.ok) services.update(() => bought.profile);
    const left = services.profile.get().progress.coins;
    expect(left).toBeLessThan(500);
    await online.sync.run();
    await online.sync.run();

    expect(services.profile.get().progress.coins).toBe(left);
    expect(services.profile.get().progress.tracks.fire).toBe(1);
    expect(coinsOf(server)).toBe(left);
    expect(((server.save?.payload ?? emptySave()) as Save).tracks.fire).toBe(1);
  });
});
