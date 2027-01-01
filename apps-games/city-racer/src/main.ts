import { Engine } from "@babylonjs/core/Engines/engine.js";
import { interpolateCar } from "@city-drive/app/src/game/interpolate";
import { GameLoop } from "@city-drive/app/src/game/loop";
import type { PlayerInput } from "@city-drive/app/src/input/types";
import { quatFromForward } from "@city-drive/core";
import { createAutopilot, RACER, RaceSim } from "@city-racer/core";
import { h, render } from "preact";
import { GAME_TITLE } from "./brand";
import { loadMap } from "./game/load";
import { FIXTURE_URL, MAP_URL } from "./game/mapUrl";
import { createQuality, type Quality } from "./game/quality";
import { Session } from "./game/session";
import { deviceStore, load } from "./game/storage";
import { createControls } from "./input/controls";
import { bindMenuKeys, createMenuPad, type MenuActions, pressInPanel } from "./input/pause";
import { frameStats } from "./render/stats";
import { buildWorld, DETAIL } from "./render/world";
import { App } from "./ui/App";
import type { MapShape } from "./ui/Minimap";
import "./ui/ui.css";

document.title = GAME_TITLE;

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found;
}

function notice(host: HTMLElement, text: string, retry?: () => void): void {
  render(
    h("div", { class: "notice", role: "alert" }, [
      h("p", null, text),
      retry && h("button", { type: "button", onClick: retry }, "Try again"),
    ]),
    host,
  );
}

async function start(): Promise<void> {
  const canvas = element("game") as HTMLCanvasElement;
  const host = element("ui");
  if (!document.createElement("canvas").getContext("webgl2")) {
    notice(host, "This game needs WebGL2, which this browser did not provide.");
    return;
  }
  const params = new URLSearchParams(window.location.search);
  const dev = import.meta.env.DEV;
  const url = dev && params.get("map") === "fixture" ? FIXTURE_URL : MAP_URL;
  notice(host, "Loading the city...");
  const map = await loadMap(url);
  const sim = await RaceSim.create(map);

  const media = (query: string) => window.matchMedia(query);
  const coarse = media("(pointer: coarse)").matches;
  const reducedMotion = media("(prefers-reduced-motion: reduce)").matches;
  const touchUi = params.has("touch") || coarse;
  const store = deviceStore();
  const device = {
    coarsePointer: coarse,
    memory: (navigator as { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency,
  };
  const forced = params.get("quality");
  const saved = load(store);
  const quality: Quality = createQuality(
    forced === "low" || forced === "high" ? forced : saved.quality,
    device,
  );

  const engine = new Engine(canvas, quality.tier.level === "high", { stencil: false }, false);
  const world = buildWorld(engine, map);
  world.camera.reducedMotion = reducedMotion;
  const applyQuality = () => {
    const { level, ratio } = quality.tier;
    engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, ratio));
    world.setDetail(DETAIL[level]);
  };
  applyQuality();

  const { input, touch } = createControls(window, navigator);
  const pilot = dev && params.has("auto") ? createAutopilot(sim.track, RACER) : undefined;
  const readInput = (dt: number): PlayerInput => {
    const read = input.read(dt);
    return pilot ? { ...pilot(sim.state().car), reset: read.reset } : read;
  };

  const portraitQuery = media("(orientation: portrait)");
  let contextLost = false;
  let chosen = saved.quality;
  const session = new Session({
    sim,
    input: readInput,
    store,
    touch: touchUi && !pilot,
    intro: !params.has("skipintro") && !reducedMotion,
    onChange: () => {
      // Only a change in Settings overrides `?quality`.
      if (session.saved.quality !== chosen) {
        chosen = session.saved.quality;
        quality.choose(chosen);
        applyQuality();
      }
      draw();
    },
    onRestart: () => {
      world.effects.clear();
      world.camera.snap();
    },
    covered: () => contextLost || (touchUi && portraitQuery.matches),
  });

  const outline = Array.from({ length: sim.track.count }, (_, i) => sim.track.point(i));
  const shape: MapShape = {
    path: `M${outline.map((p) => `${p.x.toFixed(0)},${p.z.toFixed(0)}`).join("L")}Z`,
    checkpoints: map.circuit.checkpoints.map((i) => sim.track.point(i)),
  };
  const actions = {
    drive: () => session.drive(),
    resume: () => session.resume(),
    restart: () => session.restart(),
    back: () => session.back(),
    skipIntro: () => session.skipIntro(),
    togglePause: () => session.togglePause(),
    open: (screen: "settings" | "credits") => session.open(screen),
    set: (change: Parameters<Session["set"]>[0]) => session.set(change),
  };

  function draw(): void {
    render(
      h(App, {
        screen: session.screen,
        hud: session.hud(),
        shape,
        actions,
        saved: { quality: session.saved.quality, autoGas: session.saved.autoGas },
        touch,
        touchUi,
        portrait: touchUi && portraitQuery.matches,
        lost: contextLost,
        mapUrl: url,
      }),
      host,
    );
  }

  // The render loop stands still while the context is lost, so these draw the overlay themselves.
  engine.onContextLostObservable.add(() => {
    contextLost = true;
    session.pause();
    draw();
  });
  engine.onContextRestoredObservable.add(() => {
    contextLost = false;
    draw();
  });

  const buttons = () => [...host.querySelectorAll<HTMLButtonElement>(".panel button")];
  const menu: MenuActions = {
    inMenu: () => session.screen !== "race",
    togglePause: actions.togglePause,
    back: actions.back,
    press() {
      if (contextLost) window.location.reload();
      else if (session.screen === "intro") session.skipIntro();
      else pressInPanel(host, document.activeElement);
    },
    move(by) {
      const list = buttons();
      const at = list.indexOf(document.activeElement as HTMLButtonElement);
      list[(at + by + list.length) % list.length]?.focus();
    },
  };
  // Before the menu keys, so the Space or Enter that starts the shot does not also skip it.
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Escape" && event.code !== "KeyP") session.skipIntro();
  });
  bindMenuKeys(window, menu);
  const menuPad = createMenuPad(() => navigator.getGamepads?.() ?? [], menu);

  const onPortrait = () => {
    if (touchUi && portraitQuery.matches) session.pause();
    draw();
  };
  portraitQuery.addEventListener("change", onPortrait);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) session.pause();
  });
  window.addEventListener("resize", () => engine.resize());

  const readout = params.has("fps")
    ? document.body.appendChild(document.createElement("div"))
    : null;
  if (readout)
    readout.style.cssText =
      "position:fixed;left:8px;top:45%;font:12px monospace;color:#9f9;background:#0008;padding:4px;pointer-events:none";

  let sinceDraw = 0;
  const loop = new GameLoop({
    step: () => session.step(),
    render(alpha, seconds) {
      menuPad();
      const pose = interpolateCar(session.previous, session.current, session.running ? alpha : 1);
      const state = sim.state();
      world.car.update(pose, session.braking, world.shadedAt(state.position.index));
      if (session.screen === "intro") {
        world.camera.flyover(session.introTime / 5, pose, world.tower);
      } else {
        if (session.running && state.hit > 1) world.camera.shake(state.hit);
        world.camera.update(
          session.screen === "pause" ? 0 : seconds,
          pose,
          state.car.velocity,
          state.drifting,
        );
      }
      if (session.running) {
        const smoking = state.drifting && state.car.wheelContacts.some((c) => c);
        world.effects.update(seconds, pose, smoking, world.camera.camera);
        if (quality.record(seconds * 1000)) applyQuality();
      }
      world.gates.show(state.lap.next);
      world.update(session.screen === "pause" ? 0 : seconds);
      world.scene.render();
      sinceDraw += seconds;
      if (session.screen === "race" && sinceDraw > 0.066) {
        sinceDraw = 0;
        draw();
      }
      if (readout) {
        const stats = frameStats(world.scene);
        readout.textContent = `${Math.round(engine.getFps())} fps | ${stats.drawCalls} draws | ${stats.triangles} tris`;
      }
    },
  });
  draw();
  onPortrait();
  engine.runRenderLoop(() => loop.frame(performance.now()));

  if (dev) {
    // For screenshots and checks by hand: jump to a sample and drive a number of steps.
    Object.assign(window, {
      __race: {
        session,
        sim,
        world,
        stats: () => frameStats(world.scene),
        warp(index: number) {
          const p = sim.track.point(index);
          const d = sim.track.direction(index);
          sim.place({
            position: { x: p.x, y: 0.9, z: p.z },
            rotation: quatFromForward(d.x, d.z),
          });
          session.previous = session.current = sim.state().car;
          world.camera.snap();
        },
        run(steps: number) {
          for (let i = 0; i < steps; i++) session.step();
          draw();
        },
      },
    });
  }
}

function boot(): void {
  start().catch((error: unknown) => {
    console.error(`${GAME_TITLE} could not start`, error);
    notice(element("ui"), "The game could not load. Check your connection and try again.", () =>
      window.location.reload(),
    );
  });
}

boot();
