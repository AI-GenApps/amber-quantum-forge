import { describe, expect, it } from "vitest";
import { createPortal, OFFLINE_CONFIG, offlineFetch } from "./index";
import { createItchPortal } from "./itch";

describe("portal selection", () => {
  it("is no portal at all in the default build (no import.meta.env.PORTAL)", () => {
    expect(createPortal()).toBeNull();
  });

  it("itch.io has no SDK: the device storage and page lifecycle stay in use, every call is a no-op", async () => {
    const portal = createItchPortal();
    expect(portal.id).toBe("itch");
    expect(portal.storage).toBeNull();
    await expect(portal.init()).resolves.toBeUndefined();
    expect(() => {
      portal.loading();
      portal.ready();
      portal.battle("playing", { level: 1, run: {} });
      portal.attachAudio({ syncSettings: () => undefined })();
      portal.dispose();
    }).not.toThrow();
  });

  it("keeps portal builds offline whatever the environment says", async () => {
    expect(OFFLINE_CONFIG).toEqual({ apiBase: "", firebase: null, fakeAuth: false });
    await expect(offlineFetch()).rejects.toThrow(/off in portal builds/);
  });
});
