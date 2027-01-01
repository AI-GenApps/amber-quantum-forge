// @vitest-environment happy-dom
import { TouchInput } from "@city-drive/app/src/input/touch";
import { render } from "preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Results } from "../src/game/raceView";
import { routeAddress } from "../src/game/routes";
import type { HudView, Screen } from "../src/game/session";
import { bindMenuKeys, createMenuPad, type MenuActions, pressInPanel } from "../src/input/pause";
import { App, type AppProps } from "../src/ui/App";
import { formatDelta, formatGap, formatTime } from "../src/ui/format";

const HUD: HudView = {
  kmh: 142,
  lap: 2,
  time: 62.345,
  best: 61,
  last: 63,
  split: -0.42,
  street: "Broadway",
  banner: undefined,
  countdown: 0,
  go: false,
  wrongWay: true,
  stuck: false,
  corner: undefined,
  x: 0,
  z: 0,
  fx: 0,
  fz: 1,
  nextCheckpoint: 1,
  race: undefined,
};

const RACE: NonNullable<HudView["race"]> = {
  place: 2,
  of: 4,
  lap: 2,
  laps: 3,
  time: 75.5,
  gap: { name: "Vesper", seconds: 0.82 },
  message: "Final lap",
  behind: "juno",
  rivals: [{ id: "vesper", x: 900, z: 0 }],
  traffic: [{ x: 10, z: 10 }],
};

const RESULTS: Results = {
  place: 1,
  time: 192.4,
  bestLap: 62.1,
  rows: [
    { id: "player", name: "You", place: 1, time: 192.4, estimated: false },
    { id: "vesper", name: "Vesper", place: 2, time: 195, estimated: false },
    { id: "juno", name: "Juno", place: 3, time: 201, estimated: true },
    { id: "marlow", name: "Marlow", place: 4, time: undefined, estimated: false },
  ],
  next: "medium",
};

const SAVED = {
  quality: "auto",
  autoGas: true,
  cornerSigns: true,
  autoBrake: false,
  sound: true,
  mode: "race",
  difficulty: "easy",
  route: "harbor-loop",
} as const;

const actions = () => ({
  drive: vi.fn(),
  resume: vi.fn(),
  restart: vi.fn(),
  back: vi.fn(),
  skipIntro: vi.fn(),
  togglePause: vi.fn(),
  open: vi.fn(),
  set: vi.fn(),
  choose: vi.fn(),
  route: vi.fn(),
  rematch: vi.fn(),
  quit: vi.fn(),
});

const host = document.createElement("div");
document.body.append(host);

function show(screen: Screen, props: Partial<AppProps> = {}) {
  const all: AppProps = {
    screen,
    hud: HUD,
    shape: { path: "M0,0L1,1Z", checkpoints: [{ x: 0, z: 0 }] },
    actions: actions(),
    saved: SAVED,
    touch: new TouchInput(),
    touchUi: false,
    portrait: false,
    lost: false,
    mapUrl: "/assets/map.json",
    ...props,
  };
  render(<App {...all} />, host);
  return all;
}

const button = (name: string) =>
  [...host.querySelectorAll("button")].find(
    (b) => b.getAttribute("aria-label") === name || b.textContent === name,
  );

afterEach(() => render(null, host));

it("writes times and splits", () => {
  expect(formatTime(62.345)).toBe("1:02.35");
  expect(formatTime(5)).toBe("0:05.00");
  expect(formatDelta(-0.4)).toBe("-0.40");
  expect(formatDelta(1.25)).toBe("+1.25");
  expect(formatGap(0.82)).toBe("+0.8 s");
  expect(formatGap(-1.24)).toBe("-1.2 s");
});

describe("screens", () => {
  it("shows speed, times, split, street and the wrong-way warning", () => {
    show("race");
    for (const text of [
      "142",
      "Lap 2",
      "1:02.35",
      "Best 1:01.00",
      "-0.42",
      "Broadway",
      "Wrong way",
    ])
      expect(host.textContent).toContain(text);
  });

  it("offers Drive, Settings, Credits and the map credit on the title", () => {
    const props = show("title");
    button("Drive")?.click();
    expect(props.actions.drive).toHaveBeenCalled();
    expect(button("Settings")).toBeDefined();
    expect(button("Credits")).toBeDefined();
    expect(host.querySelector(".map-credit")?.textContent).toContain("OpenStreetMap contributors");
  });

  it("shows place, lap, race time, the gap and who is close behind in a race", () => {
    show("race", { hud: { ...HUD, race: RACE } });
    for (const text of ["2nd", "of 4", "Lap 2/3", "1:15.50", "Vesper +0.8 s", "Final lap"])
      expect(host.textContent).toContain(text);
    expect(host.textContent).not.toContain("Best 1:01.00");
    expect(host.textContent).not.toContain("-0.42");
    expect(host.querySelector("[aria-label='Juno close behind']")).not.toBeNull();
    expect(host.querySelectorAll(".minimap-traffic")).toHaveLength(1);
    // A rival far away sits on the rim of the map.
    expect(host.querySelector(".minimap-rival")?.parentElement?.getAttribute("transform")).toBe(
      "translate(196.0 0.0)",
    );
  });

  it("chooses the mode and level on the title and shows the best race", () => {
    const props = show("title", { best: { place: 2, time: 192.4 } });
    expect(host.textContent).toContain("Best: 2nd, 3:12.40");
    button("Time Trial")?.click();
    button("Hard")?.click();
    expect(props.actions.choose).toHaveBeenNthCalledWith(1, { mode: "trial" });
    expect(props.actions.choose).toHaveBeenNthCalledWith(2, { difficulty: "hard" });
    expect(document.activeElement).not.toBe(button("Race"));
    show("title", { saved: { ...SAVED, mode: "trial" } });
    expect(button("Hard")).toBeUndefined();
  });

  it("lists the results and offers the next level after a win", () => {
    const props = show("results", { results: RESULTS });
    for (const text of ["1st place", "3:12.40", "1:02.10", "about 3:21.00", "racing"])
      expect(host.textContent).toContain(text);
    for (const name of ["Try Medium", "Rematch", "Change level", "Title"]) button(name)?.click();
    expect(props.actions.rematch).toHaveBeenNthCalledWith(1, "medium");
    expect(props.actions.rematch).toHaveBeenNthCalledWith(2);
    expect(props.actions.quit).toHaveBeenNthCalledWith(1, true);
    expect(props.actions.quit).toHaveBeenNthCalledWith(2);
    expect(host.querySelector(".spoken")?.textContent).toBe("1st place");
    expect(host.querySelector(".map-credit")).not.toBeNull();
    // Keys reach every button: all are buttons of the panel.
    expect(host.querySelectorAll(".panel button")).toHaveLength(4);
  });

  it("offers Resume, Restart, Settings and Credits when paused", () => {
    const props = show("pause");
    button("Resume")?.click();
    button("Restart")?.click();
    expect(props.actions.resume).toHaveBeenCalled();
    expect(props.actions.restart).toHaveBeenCalled();
    expect(button("Settings")).toBeDefined();
    expect(host.querySelector(".map-credit")).not.toBeNull();
  });

  it("credits the map data and libraries and links the processed map", () => {
    show("credits");
    for (const text of [
      "Map data © OpenStreetMap contributors, available under the Open Database License",
      "Building Footprints, NYC Open Data, City of New York, Office of Technology and Innovation",
      "does not endorse this game",
      "Babylon.js (Apache 2.0), Rapier (Apache 2.0) and Preact (MIT)",
    ])
      expect(host.textContent?.replace(/\s+/g, " ")).toContain(text);
    const links = [...host.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(links).toContain("https://www.openstreetmap.org/copyright");
    expect(links).toContain("https://opendatacommons.org/licenses/odbl/");
    expect(links).toContain("/assets/map.json");
  });

  it("holds touch buttons per finger, and adds Gas when automatic gas is off", () => {
    const touch = new TouchInput();
    show("race", { touch, touchUi: true });
    expect(button("Gas")).toBeUndefined();
    const press = (name: string, type: string, pointerId: number) =>
      button(name)?.dispatchEvent(new PointerEvent(type, { pointerId, bubbles: true }));
    press("Steer right", "pointerdown", 1);
    press("Drift", "pointerdown", 2);
    expect(touch.isHeld("right") && touch.isHeld("handbrake")).toBe(true);
    press("Steer right", "pointerup", 1);
    expect(touch.isHeld("right")).toBe(false);
    expect(touch.isHeld("handbrake")).toBe(true);
    show("race", { touch, touchUi: true, saved: { ...SAVED, autoGas: false } });
    expect(button("Gas")).toBeDefined();
  });

  it("lets go of held buttons when they leave the page", () => {
    const touch = new TouchInput();
    show("race", { touch, touchUi: true });
    for (const [name, pointerId] of [
      ["Steer left", 1],
      ["Brake", 2],
    ] as const)
      button(name)?.dispatchEvent(new PointerEvent("pointerdown", { pointerId, bubbles: true }));
    expect(touch.read(1)).toMatchObject({ steer: -1, throttle: -1 });
    // Layout effects only clean up once they have been committed.
    render(null, host);
    expect(touch.read(1)).toMatchObject({ steer: 0, throttle: 0 });
  });

  it("offers a reload when the picture is lost", () => {
    show("pause", { lost: true });
    expect(host.textContent).toContain("The picture was lost");
    expect(button("Reload")).toBeDefined();
  });

  it("asks for a sideways phone", () => {
    show("pause", { portrait: true });
    expect(host.textContent).toContain("Turn your phone sideways");
  });
});

describe("menu keys and pad", () => {
  const menu = (inMenu: boolean) => ({
    togglePause: vi.fn(),
    move: vi.fn(),
    press: vi.fn(),
    back: vi.fn(),
    inMenu: () => inMenu,
  });

  it("pauses on Esc and P, and moves through a menu with the arrows", () => {
    const actions: MenuActions = menu(true);
    const target = new EventTarget();
    const stop = bindMenuKeys(target, actions);
    for (const code of ["Escape", "KeyP", "ArrowDown", "ArrowUp"])
      target.dispatchEvent(new KeyboardEvent("keydown", { code }));
    expect(actions.togglePause).toHaveBeenCalledTimes(2);
    expect(actions.move).toHaveBeenNthCalledWith(1, 1);
    expect(actions.move).toHaveBeenNthCalledWith(2, -1);
    stop();
  });

  it("presses with Space and Enter in a menu, once and without the browser's own click", () => {
    const actions = menu(true);
    const target = new EventTarget();
    const stop = bindMenuKeys(target, actions);
    for (const code of ["Space", "Enter"]) {
      const event = new KeyboardEvent("keydown", { code, cancelable: true });
      target.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    target.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", repeat: true }));
    expect(actions.press).toHaveBeenCalledTimes(2);
    stop();
  });

  it("presses the focused button of the panel, or its first one", () => {
    const props = show("pause");
    pressInPanel(host, document.body);
    expect(props.actions.resume).toHaveBeenCalledTimes(1);
    pressInPanel(host, button("Restart") ?? null);
    expect(props.actions.restart).toHaveBeenCalledTimes(1);
  });

  it("reads Start once per press and leaves A to the car while racing", () => {
    const actions = menu(false);
    let pressed = new Set([9, 0]);
    const poll = createMenuPad(
      () => [
        {
          axes: [],
          buttons: Array.from({ length: 16 }, (_, i) => ({ value: 0, pressed: pressed.has(i) })),
        },
      ],
      actions,
    );
    poll();
    poll();
    pressed = new Set();
    poll();
    expect(actions.togglePause).toHaveBeenCalledTimes(1);
    expect(actions.press).not.toHaveBeenCalled();
  });
});

it("offers the three routes and says what each is like", () => {
  const props = show("title");
  expect(button("Harbor Loop")?.getAttribute("aria-pressed")).toBe("true");
  expect(host.textContent).toContain("four sharp corners");
  button("Seaport Dash")?.click();
  expect(props.actions.route).toHaveBeenCalledWith("seaport-dash");
  show("title", { saved: { ...SAVED, route: "hudson-run" } });
  expect(host.textContent).toContain("fast straights");
  expect(routeAddress("https://a.test/?fps&route=x", "hudson-run")).toBe(
    "https://a.test/?fps=&route=hudson-run",
  );
});

describe("corner sign", () => {
  const sign = () => host.querySelector('[data-testid="corner"]')?.textContent;

  it.each([
    ["ready", false, "Sharp left", "60 m"],
    ["brake", false, "Brake", "\u2193 or S"],
    ["drift", false, "Drift left", "Space + \u2190"],
    ["drift", true, "Drift left", "Drift + \u25C0"],
    ["steer", false, "Turn left", "Hold \u2190"],
  ] as const)("says what to press: %s, touch %s", (action, touchUi, title, keys) => {
    show("race", { touchUi, hud: { ...HUD, corner: { action, turn: -1, metres: 62 } } });
    expect(sign()).toContain(title);
    expect(sign()).toContain(keys);
  });

  it("is gone without a corner, and can be turned off in Settings", () => {
    show("race");
    expect(sign()).toBeUndefined();
    const props = show("settings");
    button("Corner signs: on")?.click();
    expect(props.actions.set).toHaveBeenCalledWith({ cornerSigns: false });
    button("Sound: on")?.click();
    expect(props.actions.set).toHaveBeenCalledWith({ sound: false });
    button("Brake for me at corners: off")?.click();
    expect(props.actions.set).toHaveBeenCalledWith({ autoBrake: true });
  });

  it("lights the buttons to press on a phone", () => {
    show("race", {
      touchUi: true,
      hud: { ...HUD, corner: { action: "drift", turn: 1, metres: 0 } },
    });
    const layer = host.querySelector(".touch-layer");
    expect(layer?.matches(".ask-drift.ask-right")).toBe(true);
    expect(layer?.matches(".ask-left, .ask-brake")).toBe(false);
  });
});
