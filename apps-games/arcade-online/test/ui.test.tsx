import { afterEach, describe, expect, it } from "vitest";
import { AccountSheet, LeaderboardView, SyncBadge } from "../src/index";
import { makeOnline } from "./helpers";
import { byText, click, settle, show, type View } from "./ui-helpers";

const NONE = { apiBase: "", firebase: null, fakeAuth: false } as const;
const views: View[] = [];
const mount = async (vnode: Parameters<typeof show>[0]) => {
  const view = await show(vnode);
  views.push(view);
  return view;
};
afterEach(() => {
  for (const view of views.splice(0)) view.unmount();
  document.body.innerHTML = "";
});

describe("components without configuration", () => {
  it("render nothing at all", async () => {
    const m = makeOnline({ config: NONE });
    const a = await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    const b = await mount(<LeaderboardView online={m.online} />);
    const c = await mount(<SyncBadge online={m.online} />);
    for (const view of [a, b, c]) expect(view.container.innerHTML).toBe("");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(m.fetchSpy).not.toHaveBeenCalled();
  });
});

describe("SyncBadge", () => {
  it("shows the sync status and syncs again when tapped", async () => {
    const m = makeOnline({ local: { version: 1, games: 2 } });
    const view = await mount(<SyncBadge online={m.online} />);
    const badge = () => view.container.querySelector<HTMLElement>("[data-sync-badge]");
    expect(badge()?.dataset.syncBadge).toBe("idle");
    await click(badge());
    expect(badge()?.dataset.syncBadge).toBe("synced");
    expect(badge()?.textContent).toContain("Saved to the cloud");
    m.server.offline = true;
    await click(badge());
    expect(badge()?.dataset.syncBadge).toBe("offline");
  });

  it("opens the choice for two different saves and applies the pick", async () => {
    const m = makeOnline({ local: { version: 1, games: 5, note: "phone" } });
    m.server.writeSave("guest-1", { version: 1, games: 5, note: "tablet" });
    const view = await mount(<SyncBadge online={m.online} />);
    await click(view.container.querySelector("[data-sync-badge]"));
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("This device: 5 games");
    expect(dialog?.textContent).toContain("Cloud: 5 games");
    await click(byText(document.body, "Use cloud save"));
    expect(m.box.save.note).toBe("tablet");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(m.online.sync.state.get().status).toBe("synced");
  });

  it("lets the player decide later and asks again by tapping the badge", async () => {
    const m = makeOnline({ local: { version: 1, games: 5, note: "phone" } });
    m.server.writeSave("guest-1", { version: 1, games: 5, note: "tablet" });
    const view = await mount(<SyncBadge online={m.online} />);
    await click(view.container.querySelector("[data-sync-badge]"));
    await click(byText(document.body, "Decide later"));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(m.online.sync.state.get().status).toBe("conflict");
    await click(view.container.querySelector("[data-sync-badge]"));
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    await click(byText(document.body, "Keep this device"));
    expect(m.server.player("guest-1").save?.payload).toMatchObject({ note: "phone" });
  });
});

describe("LeaderboardView", () => {
  it("lists the board and marks the player's own row", async () => {
    const m = makeOnline();
    m.server.player("other").daily.set("2026-12-13", { score: 900, moves: "ABCDEFGHI" });
    m.server.player("other").name = "Ann";
    await m.online.start();
    await m.online.daily.submit("2026-12-13", "AAAA");
    const view = await mount(<LeaderboardView online={m.online} date="2026-12-13" />);
    await settle();
    const rows = [...view.container.querySelectorAll<HTMLElement>("[data-leaderboard-rank]")];
    expect(rows.map((row) => row.dataset.leaderboardRank)).toEqual(["1", "2"]);
    expect(rows[0]?.textContent).toContain("Ann");
    expect(rows[1]?.dataset.me).toBe("true");
    expect(rows[1]?.textContent).toContain("(You)");
    expect(
      m.server.callsTo("GET", "/api/games/arcade/tide-tiles/daily/leaderboard")[0]?.path,
    ).toContain("date=2026-12-13");
  });

  it("pins the player's rank when it is outside the shown page", async () => {
    const m = makeOnline();
    const original = m.fetchSpy.getMockImplementation();
    m.fetchSpy.mockImplementation(async (url, init) =>
      url.includes("/daily/leaderboard")
        ? new Response(
            JSON.stringify({
              gameId: "tide-tiles",
              date: "2026-12-13",
              entries: [
                { rank: 1, displayName: "Top", score: 99, best: 9, movesCount: 9, isMe: false },
              ],
              total: 300,
              me: { rank: 212, displayName: "Me", score: 5, best: 1, movesCount: 1, isMe: true },
            }),
            { status: 200 },
          )
        : (original as NonNullable<typeof original>)(url, init),
    );
    const view = await mount(<LeaderboardView online={m.online} />);
    await settle();
    expect(view.container.querySelector('[data-leaderboard-me="true"]')?.textContent).toContain(
      "212",
    );
  });

  it("says so when nobody has played and when offline, and retries", async () => {
    const m = makeOnline();
    const view = await mount(<LeaderboardView online={m.online} date="2026-12-13" />);
    await settle();
    expect(view.container.querySelector('[data-leaderboard-state="empty"]')).not.toBeNull();
    m.server.offline = true;
    const offline = await mount(<LeaderboardView online={m.online} date="2026-12-13" />);
    await settle();
    expect(offline.container.querySelector('[data-leaderboard-state="offline"]')).not.toBeNull();
    m.server.offline = false;
    await click(byText(offline.container, "Try again"));
    expect(offline.container.querySelector('[data-leaderboard-state="empty"]')).not.toBeNull();
  });

  it("shows an error for a refused request", async () => {
    const m = makeOnline();
    m.server.down = true;
    const view = await mount(<LeaderboardView online={m.online} />);
    await settle();
    expect(view.container.querySelector('[data-leaderboard-state="error"]')).not.toBeNull();
  });
});

describe("AccountSheet", () => {
  it("renders nothing while closed", async () => {
    const m = makeOnline();
    await m.online.start();
    await mount(<AccountSheet online={m.online} open={false} onClose={() => undefined} />);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("asks a guest to save the profile; Apple links it and the sheet turns into the saved view", async () => {
    const m = makeOnline();
    await m.online.start();
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    expect(document.querySelector('[data-account-kind="guest"]')).not.toBeNull();
    expect(document.querySelector('[data-account-provider="google"]')).not.toBeNull();
    await click(document.querySelector('[data-account-provider="apple"]'));
    expect(m.firebase.state.linkCalls).toEqual(["apple"]);
    const saved = document.querySelector("[data-account-saved-with]");
    expect(saved?.textContent).toBe("Saved with Apple");
    // Only the missing login is offered, with "Also" wording.
    const add = document.querySelector('[data-account-add="true"]');
    expect(add?.querySelector('[data-account-provider="apple"]')).toBeNull();
    expect(add?.textContent).toContain("Also sign in with Google");
  });

  it("after deletion says the cloud save is off and turns it on again only on request", async () => {
    const m = makeOnline({ local: { version: 1, games: 5 } });
    await m.online.start();
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    await m.online.account.deleteAccount();
    await settle();
    expect(document.querySelector("[data-account-off]")?.textContent).toContain(
      "Cloud save is off",
    );
    // Nothing to delete or sign out of, and no claim of a guest profile.
    expect(document.querySelector('[data-account-kind="guest"]')).toBeNull();
    expect(byText(document.body, "Delete account")).toBeNull();
    const calls = m.server.calls.length;
    await click(byText(document.body, "Turn on cloud save"));
    expect(m.server.calls.length).toBeGreaterThan(calls);
    expect(document.querySelector("[data-account-off]")).toBeNull();
    expect(m.server.player("guest-1").save?.payload).toEqual({ version: 1, games: 5 });
  });

  it("shows a calm 'cloud save is off' note, not an error alert, on the board while paused", async () => {
    const m = makeOnline();
    await m.online.start();
    await m.online.account.signOut();
    const view = await mount(<LeaderboardView online={m.online} />);
    await settle();
    const state = view.container.querySelector("[data-leaderboard-state]");
    expect(state?.getAttribute("data-leaderboard-state")).toBe("off");
    expect(state?.textContent).toContain("Cloud save is off");
    expect(view.container.querySelector('[role="alert"]')).toBeNull();
  });

  it("offers restoring a saved profile on a fresh install", async () => {
    const m = makeOnline();
    await m.online.start();
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    await click(byText(document.body, "Already saved a profile?"));
    const restore = document.querySelector('[data-account-restore="true"]');
    await click(restore?.querySelector('[data-account-provider="google"]'));
    expect(m.online.auth.uid()).toBe("saved-1");
    expect(document.querySelector("[data-account-saved-with]")?.textContent).toBe(
      "Saved with Google",
    );
  });

  it("shows the conflict and the taken messages, and the error code of a failure", async () => {
    const m = makeOnline();
    await m.online.start();
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    m.firebase.state.linkResult = {
      status: "conflict",
      switchToSaved: async () => {
        m.firebase.state.current = "saved-1";
      },
    };
    await click(document.querySelector('[data-account-provider="apple"]'));
    expect(document.querySelector("[data-account-conflict]")).not.toBeNull();
    await click(byText(document.body, "Stay a guest"));
    expect(document.querySelector("[data-account-conflict]")).toBeNull();

    m.firebase.state.linkResult = {
      status: "throw",
      error: { code: "auth/network-request-failed" },
    };
    await click(document.querySelector('[data-account-provider="apple"]'));
    expect(document.querySelector("[data-account-error-code]")?.textContent).toBe(
      "auth/network-request-failed",
    );
    await click(byText(document.body, "Dismiss"));
    expect(document.querySelector("[data-account-error]")).toBeNull();
  });

  it("signs out, which turns the cloud save off instead of claiming a guest profile", async () => {
    const m = makeOnline();
    await m.online.start();
    await m.online.account.save("apple");
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    await click(byText(document.body, "Sign out"));
    expect(m.online.auth.uid()).toBeNull();
    expect(document.querySelector('[data-account-kind="none"]')).toBeNull();
    expect(document.querySelector('[data-account-kind="off"]')).not.toBeNull();
  });

  it("deletes only after two confirmations; the device progress is kept unless ticked", async () => {
    const m = makeOnline({ local: { version: 1, games: 7 } });
    await m.online.start();
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    await click(byText(document.body, "Delete account"));
    expect(m.server.callsTo("DELETE", "/api/games/arcade/tide-tiles/account")).toHaveLength(0);
    await click(byText(document.body, "Continue"));
    expect(document.querySelector('[data-account-delete-step="2"]')).not.toBeNull();
    await click(byText(document.body, "Delete my account"));
    expect(m.server.callsTo("DELETE", "/api/games/arcade/tide-tiles/account")).toHaveLength(1);
    expect(m.box.save.games).toBe(7);
    expect(m.wiped.count).toBe(0);
  });

  it("wipes the device progress when the player ticks the switch", async () => {
    const m = makeOnline({ local: { version: 1, games: 7 } });
    await m.online.start();
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    await click(byText(document.body, "Delete account"));
    await click(document.querySelector('[role="switch"]'));
    await click(byText(document.body, "Continue"));
    await click(byText(document.body, "Delete my account"));
    expect(m.wiped.count).toBe(1);
    expect(m.box.save.games).toBe(0);
  });

  it("cancelling the deletion changes nothing", async () => {
    const m = makeOnline();
    await m.online.start();
    await mount(<AccountSheet online={m.online} open onClose={() => undefined} />);
    await click(byText(document.body, "Delete account"));
    await click(byText(document.body, "Cancel"));
    expect(byText(document.body, "Delete account")).not.toBeNull();
    expect(m.server.callsTo("DELETE", "/api/games/arcade/tide-tiles/account")).toHaveLength(0);
  });
});
