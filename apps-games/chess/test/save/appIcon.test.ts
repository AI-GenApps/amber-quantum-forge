import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { defaultSave } from "../../src/save/defaults";
import { createChessStore } from "../../src/save/store";
import { patchSettings } from "../../src/state/actions";

describe("app icon matching persistence", () => {
  it("round-trips the preference and resets it to off", async () => {
    const adapter = createMemoryAdapter();
    const first = createChessStore(adapter);
    await first.load();
    first.update((save) => patchSettings(save, { matchAppTheme: true }));
    await first.flush();

    const second = createChessStore(adapter);
    await second.load();
    expect(second.get().settings.matchAppTheme).toBe(true);
    expect(await second.reset()).toEqual(defaultSave());
    expect(second.get().settings.matchAppTheme).toBe(false);
  });
});
