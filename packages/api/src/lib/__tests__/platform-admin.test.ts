import { describe, expect, it, vi } from "vitest";

vi.mock("../../firebase/admin", () => ({
  getFirebaseAuth: vi.fn(),
  hasFirebaseAdminConfig: vi.fn(() => false),
}));

import { createPlatformAdminReader } from "../platform-admin";

describe("createPlatformAdminReader", () => {
  it("honours only the platform `admin` claim", async () => {
    const claims: Record<string, Record<string, unknown>> = {
      admin: { admin: true },
      debug: { ludo_debug_admin: true },
      plain: {},
    };
    const isAdmin = createPlatformAdminReader({ lookupClaims: async (uid) => claims[uid] });
    expect(await isAdmin("admin")).toBe(true);
    expect(await isAdmin("debug")).toBe(false);
    expect(await isAdmin("plain")).toBe(false);
    expect(await isAdmin("")).toBe(false);
  });

  it("fails closed and does not cache lookup failures", async () => {
    const lookup = vi
      .fn()
      .mockRejectedValueOnce(new Error("getaddrinfo ENOTFOUND"))
      .mockResolvedValueOnce({ admin: true });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const isAdmin = createPlatformAdminReader({ lookupClaims: lookup });
    expect(await isAdmin("uid")).toBe(false);
    expect(await isAdmin("uid")).toBe(true);
    warn.mockRestore();
  });

  it("caches successful lookups for at most the TTL", async () => {
    let now = 0;
    const lookup = vi.fn(async () => ({ admin: true }));
    const isAdmin = createPlatformAdminReader({ lookupClaims: lookup, now: () => now });
    await isAdmin("uid");
    await isAdmin("uid");
    expect(lookup).toHaveBeenCalledTimes(1);
    now = 60_001;
    await isAdmin("uid");
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it("is not admin when Firebase Admin is unconfigured", async () => {
    const isAdmin = createPlatformAdminReader();
    expect(await isAdmin("uid")).toBe(false);
  });
});
