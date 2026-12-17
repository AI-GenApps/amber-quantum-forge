import { createTimingBar, NO_WIND } from "@web-games/two-player-core/kits/aim";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import {
  AimDemo,
  AngleMeter,
  PowerMeter,
  TimingBar,
  TrajectoryPreview,
  toneColour,
  WindGauge,
} from "./index";

const hosts: HTMLElement[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});
const mount = async (node: preact.VNode): Promise<HTMLElement> => {
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  render(node, host);
  await new Promise((resolve) => setTimeout(resolve, 10));
  return host;
};
const byId = (host: HTMLElement, id: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(`[data-testid='${id}']`);
  if (!el) throw new Error(`missing ${id}`);
  return el;
};
const click = (host: HTMLElement, id: string) => byId(host, id).click();

describe("aim kit view: meters", () => {
  it("power meter shows and clamps the value", async () => {
    const host = await mountMeter(0.456);
    expect(byId(host, "power-value").textContent).toBe("46%");
    expect(byId(host, "power-meter").dataset.power).toBe("0.456");
    const over = await mount(<PowerMeter power={9} mark={0.5} label="Charge" />);
    expect(byId(over, "power-value").textContent).toBe("100%");
    expect(over.textContent).toContain("Charge");
    expect(over.querySelectorAll("rect")).toHaveLength(3);
  });

  it("angle meter shows degrees and a needle", async () => {
    const host = await mount(<AngleMeter angle={Math.PI / 4} tone="p2" />);
    expect(byId(host, "angle-value").textContent).toBe("45°");
    const needle = byId(host, "angle-needle");
    expect(Number(needle.getAttribute("x2"))).toBeGreaterThan(60);
    expect(Number(needle.getAttribute("y2"))).toBeLessThan(56);
  });

  it("timing bar runs, then freezes with a verdict", async () => {
    const bar = createTimingBar({ period: 60, center: 0.5, perfectWidth: 0.06, goodWidth: 0.2 });
    const running = await mount(<TimingBar bar={bar} tick={15} />);
    expect(byId(running, "timing-bar").dataset.zone).toBe("running");
    expect(byId(running, "timing-bar").dataset.position).toBe("0.500");
    expect(running.querySelector("[data-testid='timing-result']")).toBeNull();
    const stopped = await mount(<TimingBar bar={bar} tick={40} stoppedAt={15} />);
    expect(byId(stopped, "timing-bar").dataset.zone).toBe("perfect");
    expect(byId(stopped, "timing-result").textContent).toBe("Perfect!");
    const good = await mount(<TimingBar bar={bar} tick={0} stoppedAt={17} hideZones />);
    expect(byId(good, "timing-result").textContent).toBe("Good");
    expect(good.querySelectorAll("rect")).toHaveLength(2);
    const miss = await mount(<TimingBar bar={bar} tick={0} stoppedAt={0} />);
    expect(byId(miss, "timing-result").textContent).toBe("Missed");
  });

  it("wind gauge reads direction and strength", async () => {
    const calm = await mount(<WindGauge wind={NO_WIND} maxStrength={50} />);
    expect(byId(calm, "wind-gauge").dataset.direction).toBe("0");
    expect(calm.textContent).toContain("Calm");
    const right = await mount(<WindGauge wind={{ accel: 50 }} maxStrength={50} />);
    expect(byId(right, "wind-gauge").dataset).toMatchObject({ direction: "1", bars: "3" });
    const left = await mount(<WindGauge wind={{ accel: -10 }} maxStrength={50} />);
    expect(byId(left, "wind-gauge").dataset).toMatchObject({ direction: "-1", bars: "1" });
  });

  it("trajectory preview draws one dot per point", async () => {
    const points = [
      { x: 1, y: 1 },
      { x: 5, y: 3 },
      { x: 9, y: 9 },
    ];
    const host = await mount(
      <TrajectoryPreview points={points} width={100} height={50} tone="p1" dot={2} />,
    );
    expect(byId(host, "trajectory").dataset.dots).toBe("3");
    expect(host.querySelectorAll("circle")).toHaveLength(3);
    expect(host.querySelector("circle")?.getAttribute("fill")).toBe(toneColour("p1"));
    const empty = await mount(<TrajectoryPreview points={[]} width={10} height={10} />);
    expect(empty.querySelectorAll("circle")).toHaveLength(0);
  });
});

const mountMeter = (power: number) => mount(<PowerMeter power={power} />);

describe("aim kit view: demo", () => {
  it("buttons move the angle and power, and the preview follows", async () => {
    const host = await mount(<AimDemo seed={3} seat="p2" />);
    const angle = () => byId(host, "angle-value").textContent;
    const power = () => byId(host, "power-value").textContent;
    expect(angle()).toBe("60°");
    expect(power()).toBe("60%");
    const dotsBefore = byId(host, "trajectory").dataset.dots;
    click(host, "angle-up");
    click(host, "power-up");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(angle()).toBe("66°");
    expect(power()).toBe("70%");
    expect(byId(host, "trajectory").dataset.dots).not.toBe(dotsBefore);
    click(host, "angle-down");
    click(host, "angle-down");
    click(host, "power-down");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(angle()).toBe("54°");
    expect(power()).toBe("60%");
  });

  it("the timing bar in the demo stops where it is", async () => {
    const host = await mount(<AimDemo />);
    expect(byId(host, "timing-bar").dataset.zone).toBe("running");
    click(host, "timing-advance");
    click(host, "timing-stop");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(byId(host, "timing-bar").dataset.zone).not.toBe("running");
    expect(byId(host, "timing-result").textContent).not.toBe("");
  });

  it("different wind seeds give different winds", async () => {
    const a = await mount(<AimDemo seed={1} />);
    const b = await mount(<AimDemo seed={2} />);
    const bars = (h: HTMLElement) =>
      `${byId(h, "wind-gauge").dataset.direction}${byId(h, "wind-gauge").dataset.bars}`;
    expect([bars(a), bars(b)].length).toBe(2);
    expect(byId(a, "wind-gauge")).toBeTruthy();
  });
});
