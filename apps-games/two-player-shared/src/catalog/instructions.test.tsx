import { render } from "preact";
import { expect, test, vi } from "vitest";
import { mountApp, settle } from "../../test/helpers";
import { CATALOG } from "./index";
import { RULES } from "./rules";

test("rules remain available on cards and in rooms when the steps chunk fails", async () => {
  vi.doMock("./instructions", () => {
    throw new Error("Offline");
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const { RoomRules } = await import("../online/RoomRules");
    const entry = CATALOG.find((g) => g.slug === "track-racers")!;
    const { host, services } = await mountApp({ games: [entry] });
    try {
      services.router.push("card", { slug: entry.slug, how: true });
      await settle();
      expect(host.querySelector('[data-testid="pregame-rules"]')?.textContent).toBe(
        RULES[entry.slug],
      );
      render(<RoomRules game={entry} />, host);
      expect(host.querySelector("details p")?.textContent).toBe(RULES[entry.slug]);
    } finally {
      render(null, host);
      host.remove();
    }
    expect(warn).toHaveBeenCalledOnce();
  } finally {
    warn.mockRestore();
    vi.doUnmock("./instructions");
  }
});
