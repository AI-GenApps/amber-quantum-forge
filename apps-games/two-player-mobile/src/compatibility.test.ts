import { partyOffer, savedSupport } from "@repo/duo-protocol/party";
import { afterEach, expect, test, vi } from "vitest";
import { mobileRooms } from "../../two-player-shared/src/online/origin";
import { incompatible, installChecks, requiresUpdate, updateMessage } from "./compatibility";

afterEach(() => {
  vi.unstubAllGlobals();
  delete mobileRooms.check;
});

test("only a higher numeric minimum blocks online attempts", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  for (const [minimumVersion, expected] of [
    [null, false],
    ["", false],
    ["bad", false],
    ["1.2.9", false],
    ["1.2.10", false],
    ["1.2.11", true],
    ["1.10.0", true],
    ["2.0.0", true],
  ] as const) {
    request.mockResolvedValueOnce(Response.json({ minimumVersion }));
    expect(await requiresUpdate("1.2.10")).toBe(expected);
  }
  request.mockRejectedValueOnce(Error("offline"));
  expect(await requiresUpdate()).toBe(false);
  request.mockResolvedValueOnce(new Response("", { status: 404 }));
  expect(await requiresUpdate()).toBe(false);
});

test("a party-2 client needs an update for saved rooms, while ordinary 409 rooms stay playable", async () => {
  expect(await incompatible(Response.json(savedSupport), ["party-2"])).toBe(true);
  expect(await incompatible(Response.json(savedSupport), partyOffer.versions)).toBe(false);
  expect(
    await incompatible(Response.json({ error: "incompatible" }, { status: 409 }), ["party-2"]),
  ).toBe(false);
  expect(await incompatible(Response.json({ ...savedSupport, adapter: 2 }))).toBe(true);
  expect(await incompatible(Response.json({ error: "incompatible" }, { status: 400 }))).toBe(true);
  expect(await incompatible(new Response(null, { status: 426 }))).toBe(true);
});

test("updates preserve the invitation outside the associated path and never export a member key on resume", async () => {
  const show = vi.fn();
  installChecks(show);
  const invite = "a".repeat(64) + "." + "b".repeat(64);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ minimumVersion: "9.0.0" })),
  );
  await expect(mobileRooms.check?.("join", invite)).rejects.toThrow(updateMessage);
  expect(show).toHaveBeenLastCalledWith("/#join=" + invite);
  await expect(mobileRooms.check?.("party")).rejects.toThrow(updateMessage);
  expect(show).toHaveBeenLastCalledWith("/");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ minimumVersion: null })),
  );
  const check = await mobileRooms.check?.("party", invite);
  await expect(check?.(Response.json({ version: "party-999" }))).rejects.toThrow(updateMessage);
  expect(show).toHaveBeenLastCalledWith("/#party=" + invite);
});

test("the legacy client stops after summary before trying a saved room socket", async () => {
  vi.stubEnv("VITE_DUO_MOBILE", "true");
  try {
    const { provision } = await import("../../two-player-shared/src/online/party/access");
    const show = vi.fn();
    const invite = "a".repeat(64) + "." + "b".repeat(64);
    const request = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ minimumVersion: null }))
      .mockResolvedValueOnce(Response.json(savedSupport));
    vi.stubGlobal("fetch", request);
    installChecks(show, ["party-2"]);
    await expect(provision(false, invite)).rejects.toThrow(updateMessage);
    expect(show).toHaveBeenCalledExactlyOnceWith("/#party=" + invite);
    expect(request).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllEnvs();
  }
});

const member = { room: "c".repeat(64), member: "d".repeat(64), secret: "e".repeat(64) };
const link = member.room + "." + "f".repeat(64);
async function environment(origin: string, mobile = true) {
  vi.resetModules();
  vi.stubEnv("VITE_DUO_MOBILE", String(mobile));
  vi.stubEnv("VITE_DUO_ORIGIN", origin);
  return {
    ...(await import("../../two-player-shared/src/online/party/remembered")),
    ...(await import("../../two-player-shared/src/online/party/access")),
    ...(await import("../../two-player-shared/src/online/room")),
    ...(await import("./compatibility")),
  };
}
afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
  sessionStorage.clear();
});

test("mobile never sends another environment's seat or an unscoped web seat", async () => {
  const web = await environment("", false);
  web.remember(member);
  expect(localStorage.getItem("duo.saved.v1." + member.room)).toContain(member.secret);
  sessionStorage.setItem("duo.party.resume", link);
  const staging = await environment("https://staging.example");
  expect.soft(staging.rooms()).toEqual([]);
  expect.soft(staging.saved()).toBeNull();
  staging.remember(member);
  staging.rememberGuest({
    room: member.room,
    secret: member.secret,
    seat: "p2",
    games: [],
    game: null,
    expires: 1000,
  });
  expect(staging.restoreGuest()?.secret).toBe(member.secret);
  sessionStorage.setItem(staging.storageKey, link);
  const live = await environment("https://production.example");
  const request = vi.fn(async (_url: string, _init: RequestInit) => Response.json(savedSupport));
  vi.stubGlobal("fetch", request);
  await live.provision(false, link);
  expect(
    request.mock.calls.map(([, init]) => new Headers(init.headers).get("Authorization")),
  ).toEqual(["Bearer " + "f".repeat(64)]);
  expect(live.saved()).toBeNull();
  expect(live.restoreGuest()).toBeNull();
  expect(live.rooms()).toEqual([]);
  expect((await environment("https://staging.example")).rooms()).toEqual([member]);
  expect((await environment("", false)).rooms()).toEqual([member]);
});

test("a remembered seat receiving 426 is preserved and prompts using only the invitation", async () => {
  const app = await environment("https://production.example");
  app.remember(member);
  const show = vi.fn();
  app.installChecks(show);
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ minimumVersion: null }))
      .mockResolvedValueOnce(new Response(null, { status: 426 })),
  );
  await expect(app.provision(false, link)).rejects.toThrow(updateMessage);
  expect(show).toHaveBeenCalledExactlyOnceWith("https://production.example/#party=" + link);
  expect(app.rooms()).toEqual([member]);
});

test.each([
  link,
  "1".repeat(64) + "." + "2".repeat(64),
])("late summary cannot replace a newer attempt %#", async (next) => {
  const app = await environment("https://production.example");
  const show = vi.fn();
  app.installChecks(show);
  let answer!: (r: Response) => void;
  const delayed = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json(savedSupport));
  vi.stubGlobal("fetch", request);
  const old = app.provision(false, link).catch(() => null);
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  await app.provision(false, next);
  answer(new Response(null, { status: 426 }));
  await old;
  expect(show).not.toHaveBeenCalled();
});

test("leaving or unmounting cancels a minimum check before any room request", async () => {
  const app = await environment("https://production.example");
  const show = vi.fn();
  const invalidate = app.installChecks(show);
  const request = vi.fn(async () => Response.json({ minimumVersion: "9.0.0" }));
  vi.stubGlobal("fetch", request);
  const opening = app.provision(false, link);
  invalidate();
  await expect(opening).rejects.toMatchObject({ name: "AbortError" });
  expect(show).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(1);
});
