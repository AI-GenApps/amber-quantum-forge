import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { CueLight, ReactionDemo, ReactionReadout } from "./index";

const hosts: HTMLElement[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
const mount = async (node: preact.VNode): Promise<HTMLElement> => {
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  render(node, host);
  await settle();
  return host;
};
const byId = (host: HTMLElement, id: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(`[data-testid='${id}']`);
  if (!el) throw new Error(`missing ${id}`);
  return el;
};
const press = async (host: HTMLElement, id: string) => {
  byId(host, id).click();
  await settle();
};

describe("reaction kit view", () => {
  it("cue light labels each phase", async () => {
    for (const [phase, text] of [
      ["idle", "Ready"],
      ["waiting", "Wait for it"],
      ["cued", "Now!"],
      ["decided", "Done"],
    ] as const) {
      const host = await mount(<CueLight phase={phase} />);
      expect(byId(host, "cue-label").textContent).toBe(text);
      expect(byId(host, "cue-light").dataset.phase).toBe(phase);
    }
    const early = await mount(<CueLight phase="decided" falseStart />);
    expect(byId(early, "cue-label").textContent).toBe("Too early");
    expect(byId(early, "cue-light").dataset.falseStart).toBe("true");
    const won = await mount(<CueLight phase="decided" won />);
    expect(byId(won, "cue-label").textContent).toBe("Fastest");
  });

  it("readout rates a time and shows a dash for none", async () => {
    expect(
      byId(await mount(<ReactionReadout ms={null} />), "reaction-readout").dataset.rating,
    ).toBe("none");
    const quick = await mount(<ReactionReadout ms={187.4} />);
    expect(quick.textContent).toContain("187 ms");
    expect(byId(quick, "reaction-readout").dataset.rating).toBe("lightning");
    expect(
      byId(await mount(<ReactionReadout ms={900} />), "reaction-readout").textContent,
    ).toContain("Slow");
  });

  it("demo: an early press is a false start, a press after the cue wins", async () => {
    const early = await mount(<ReactionDemo seed={5} />);
    await press(early, "arm");
    expect(byId(early, "reaction-demo").dataset.phase).toBe("waiting");
    await press(early, "press-p1");
    expect(byId(early, "reaction-demo").dataset.phase).toBe("decided");
    expect(early.querySelector("[data-false-start='true']")).not.toBeNull();

    const late = await mount(<ReactionDemo seed={5} />);
    await press(late, "arm");
    for (let i = 0; i < 8; i += 1) await press(late, "advance");
    expect(byId(late, "reaction-demo").dataset.phase).toBe("cued");
    await press(late, "press-p2");
    expect(byId(late, "reaction-demo").dataset.phase).toBe("decided");
    expect(late.querySelector("[data-won='true']")).not.toBeNull();
    expect(late.querySelector("[data-rating]:not([data-rating='none'])")).not.toBeNull();
  });
});
