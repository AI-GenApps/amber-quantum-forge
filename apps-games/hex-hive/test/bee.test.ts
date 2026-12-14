import { describe, expect, it } from "vitest";
import { reaction } from "../src/game/reaction";

describe("hive companion", () => {
  it("does not alternate between relief and concern at three directions", () => {
    expect(reaction(false, 3, false)).toBe("idle");
    expect(reaction(false, 2, true)).toBe("concerned");
    expect(reaction(true, 3, true)).toBe("concerned");
    expect(reaction(true, 4, true)).toBe("relieved");
  });
  it("prioritizes the end of the run over a merge", () => {
    expect(reaction(false, 5, true)).toBe("pleased");
    expect(reaction(false, 0, true)).toBe("encouraging");
  });
});
