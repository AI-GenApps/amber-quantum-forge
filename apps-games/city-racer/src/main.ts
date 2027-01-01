import { Engine } from "@babylonjs/core/Engines/engine.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { interpolateCar } from "@city-drive/app/src/game/interpolate";
import { GameLoop } from "@city-drive/app/src/game/loop";
import type { PlayerInput } from "@city-drive/app/src/input/types";
import { type CarInput, quatFromForward } from "@city-drive/core";
import { createAutopilot, type Difficulty, RACER, RaceSim, rightOf } from "@city-racer/core";
import { h, render } from "preact";
import { GameSound } from "./audio/sound";
import { makeSounds } from "./audio/synth";
import { GAME_TITLE } from "./brand";
import { loadMap } from "./game/load";
import { createQuality, type Quality } from "./game/quality";
import { FIXTURE_URL, isRoute, ROUTES, type RouteId, routeAddress } from "./game/routes";
import { Session } from "./game/session";
import { deviceStore, load } from "./game/storage";
import { createControls } from "./input/controls";
import { bindMenuKeys, createMenuPad, type MenuActions, pressInPanel } from "./input/pause";
import { frameStats } from "./render/stats";
import type { RivalFrame } from "./render/vehicles";
import { buildWorld, DETAIL, prepareWorld } from "./render/world";
import { App } from "./ui/App";
import { createLoading } from "./ui/Loading";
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

/** Stops the loading bar from drawing over whatever comes next. */
let stopLoading = () => {};

async function start(): Promise<void> {
  const canvas = element("game") as HTMLCanvasElement;
  const host = element("ui");
  if (!document.createElement("canvas").getContext("webgl2")) {
    notice(host, "This game needs WebGL2, which this browser did not provide.");
    return;
  }
  const params = new URLSearchParams(window.location.search);
  const dev = import.meta.env.DEV;
  const store = deviceStore();
  const saved = load(store);
  const asked = params.get("route");
  const route = isRoute(asked) ? asked : saved.route;
  const url = dev && params.get("map") === "fixture" ? FIXTURE_URL : ROUTES[route].url;
  const loading = createLoading(host);
  stopLoading = loading.done;
  const map = await loadMap(url, fetch, (share) => loading.show("Loading the map...", 0.4 * share));
  await loading.next("Laying out the streets...", 0.4);
  const sim = await RaceSim.create(map);

  const media = (query: string) => window.matchMedia(query);
  const coarse = media("(pointer: coarse)").matches;
  const reducedMotion = media("(prefers-reduced-motion: reduce)").matches;
  const touchUi = params.has("touch") || coarse;
  const device = {
    coarsePointer: coarse,
    memory: (navigator as { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency,
  };
  const forced = params.get("quality");
  const quality: Quality = createQuality(
    forced === "low" || forced === "medium" || forced === "high" ? forced : saved.quality,
    device,
  );

  const engine = new Engine(canvas, quality.tier.level !== "low", { stencil: false }, false);
  await loading.next("Building the city...", 0.55);
  const world = buildWorld(engine, map);
  world.camera.reducedMotion = reducedMotion;
  const applyQuality = () => {
    const { level, ratio } = quality.tier;
    engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, ratio));
    world.setDetail(DETAIL[level]);
  };
  applyQuality();
  await loading.next("Warming up the engines...", 0.8);
  const sound = new GameSound(makeSounds(), saved.sound);
  sound.listen(window);

  const { input, touch } = createControls(window, navigator);
  const auto = dev && params.has("auto");
  const trialPilot = auto ? createAutopilot(sim.track, RACER) : undefined;
  let racePilot: (() => CarInput) | undefined;
  const pilot = auto
    ? () => {
        if (session.saved.mode === "trial") return trialPilot?.(sim.state().car);
        racePilot ??= sim.script("quick");
        return racePilot();
      }
    : undefined;
  const readInput = (dt: number): PlayerInput => {
    const read = input.read(dt);
    const driven = pilot?.();
    return driven ? { ...driven, reset: read.reset } : read;
  };

  const portraitQuery = media("(orientation: portrait)");
  let contextLost = false;
  let chosen = saved.quality;
  /** When the results came up: a thumb or Space still racing must not press a button there. */
  let resultsAt: number | undefined;
  const settled = () => resultsAt === undefined || performance.now() - resultsAt > 900;
  const session = new Session({
    sim,
    input: readInput,
    store,
    touch: touchUi && !pilot,
    intro: !params.has("skipintro") && !reducedMotion,
    seed: () => Date.now() % 2147483647,
    onChange: () => {
      resultsAt = session.screen === "results" ? (resultsAt ?? performance.now()) : undefined;
      // Only a change in Settings overrides `?quality`.
      if (session.saved.quality !== chosen) {
        chosen = session.saved.quality;
        quality.choose(chosen);
        applyQuality();
      }
      sound.set(session.saved.sound);
      draw();
    },
    onRestart: () => {
      racePilot = undefined;
      sound.restart();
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
    route: (id: RouteId) => {
      if (id === route) return;
      session.set({ route: id });
      window.location.replace(routeAddress(window.location.href, id));
    },
    choose: (change: Parameters<Session["choose"]>[0]) => session.choose(change),
    rematch: (difficulty?: Difficulty) => {
      if (settled()) session.rematch(difficulty);
    },
    quit: (toLevels?: boolean) => {
      if (settled()) session.quit(toLevels);
    },
  };

  function draw(): void {
    const hud = session.hud();
    sound.hud(session, hud);
    render(
      h(App, {
        screen: session.screen,
        hud,
        shape,
        actions,
        saved: {
          quality: session.saved.quality,
          autoGas: session.saved.autoGas,
          cornerSigns: session.saved.cornerSigns,
          autoBrake: session.saved.autoBrake,
          sound: session.saved.sound,
          mode: session.saved.mode,
          route,
          difficulty: session.saved.difficulty,
        },
        best: session.saved.races[map.circuit.id]?.[session.saved.difficulty],
        results: session.results(),
        focusLevel: session.focusLevel,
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
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyM" && !event.repeat) actions.set({ sound: !session.saved.sound });
  });
  host.addEventListener("click", (event) => {
    if ((event.target as Element).closest(".panel button, .pause-button")) sound.tap();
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
    sound.hide(document.hidden);
  });
  window.addEventListener("resize", () => {
    engine.resize();
    applyQuality();
  });

  const readout = params.has("fps")
    ? document.body.appendChild(document.createElement("div"))
    : null;
  if (readout)
    readout.style.cssText =
      "position:fixed;left:8px;top:45%;font:12px monospace;color:#9f9;background:#0008;padding:4px;pointer-events:none";

  /** The others, between their last two steps. */
  const hints = new Map<string, number>();
  const showOthers = (alpha: number) => {
    const rivals: RivalFrame[] = session.rivals.map((rival, i) => {
      const before = rival.respawned ? rival : (session.previousRivals[i] ?? rival);
      const pose = interpolateCar(before.car, rival.car, alpha);
      const { index } = sim.track.locate(pose.position.x, pose.position.z, hints.get(rival.id));
      hints.set(rival.id, index);
      return {
        id: rival.id,
        pose,
        braking: rival.braking,
        ghost: rival.ghost,
        shaded: world.shadedAt(index),
      };
    });
    const mix = (a: number, b: number) => a + (b - a) * alpha;
    const traffic = session.traffic.map((car, i) => {
      const before = session.previousTraffic[i] ?? car;
      return {
        ...car,
        x: mix(before.x, car.x),
        z: mix(before.z, car.z),
        fx: mix(before.fx, car.fx),
        fz: mix(before.fz, car.fz),
      };
    });
    world.vehicles.update(rivals, traffic);
    // For their tyre smoke and marks.
    return rivals.map(({ pose, ghost }, i) => {
      const rival = session.rivals[i] as (typeof session.rivals)[number];
      const sliding = rival.drifting && rival.car.wheelContacts.some((c) => c);
      return { pose, smoking: sliding && !ghost };
    });
  };

  const orbit = new Vector3();
  let circled = 0;
  /** The camera goes round the car, which is kept clear of the panel on the left. */
  const circle = (seconds: number, at: { x: number; y: number; z: number }) => {
    if (!reducedMotion) circled += seconds;
    const eye = world.camera.camera.position;
    const x = at.x + Math.cos(circled * 0.4) * 7;
    const z = at.z + Math.sin(circled * 0.4) * 7;
    const near = sim.track.locate(x, z, hints.get("camera"));
    hints.set("camera", near.index);
    // Never beyond the walls, where the buildings stand.
    const offset = Math.min(near.right - 0.5, Math.max(0.5 - near.left, near.offset));
    const side = rightOf(near.tx, near.tz);
    eye.set(x + side.x * (offset - near.offset), at.y + 1.8, z + side.z * (offset - near.offset));
    const dx = at.x - eye.x;
    const dz = at.z - eye.z;
    const size = Math.hypot(dx, dz) || 1;
    // Looking to one side of the car puts it right of the middle, clear of the panel.
    orbit.set(at.x + (dz / size) * 2.2, at.y, at.z - (dx / size) * 2.2);
    world.camera.camera.setTarget(orbit);
  };

  let sinceDraw = 0;
  /** Seconds a new quality level has waited for the car to slow, as compiling it can stutter. */
  let held: number | undefined;
  /** Metres the camera stands to the left, so a menu does not cover the car. */
  let aside = 0;
  const standAside = (seconds: number) => {
    const wanted =
      session.screen === "race" || engine.getAspectRatio(world.camera.camera) < 1 ? 0 : 2.2;
    aside = reducedMotion ? wanted : aside + (wanted - aside) * Math.min(1, seconds * 5);
    const { camera } = world.camera;
    camera.position.subtractInPlace(camera.getDirection(Vector3.Right()).scale(aside));
  };
  const loop = new GameLoop({
    step: () => session.step(),
    render(alpha, seconds) {
      menuPad();
      const pose = interpolateCar(session.previous, session.current, session.running ? alpha : 1);
      const state = sim.state();
      world.car.update(pose, session.braking, world.shadedAt(state.position.index));
      const others = showOthers(session.running || session.screen === "results" ? alpha : 1);
      const knocks = session.takeKnocks();
      sound.frame(seconds, session, knocks);
      for (const knock of knocks) {
        world.vehicles.sparks(knock.x, knock.z, knock.speed);
        if (knock.player) world.camera.shake(knock.speed);
      }
      if (session.screen === "results") {
        circle(seconds, pose.position);
      } else if (session.screen === "intro") {
        world.camera.flyover(session.introTime / 5, pose, world.tower);
      } else {
        if (session.running && state.hit > 1) world.camera.shake(state.hit);
        world.camera.update(
          session.screen === "pause" ? 0 : seconds,
          pose,
          state.car.velocity,
          state.drifting,
        );
        standAside(seconds);
      }
      world.chevrons.clear(world.camera.camera.position, pose.position);
      if (session.running || session.screen === "results") {
        const smoking = state.drifting && state.car.wheelContacts.some((c) => c);
        world.effects.update(seconds, pose, smoking, world.camera.camera, others);
        if (quality.record(seconds * 1000)) held ??= 0;
      }
      if (held !== undefined) {
        held += seconds;
        if (!session.running || Math.abs(state.car.speedKmh) < 60 || held >= 3) {
          held = undefined;
          applyQuality();
        }
      }
      world.gates.show(state.lap.next);
      world.update(session.screen === "pause" ? 0 : seconds);
      world.scene.render();
      sinceDraw += seconds;
      // The results keep changing while the others finish.
      if ((session.screen === "race" || session.screen === "results") && sinceDraw > 0.066) {
        sinceDraw = 0;
        draw();
      }
      if (readout) {
        const stats = frameStats(world.scene);
        readout.textContent = `${Math.round(engine.getFps())} fps | ${stats.drawCalls} draws | ${stats.triangles} tris`;
      }
    },
  });
  // The shade and reflections are drawn before the first frame; never wait on them for ever.
  await loading.next("Lighting the evening...", 0.85);
  await Promise.race([prepareWorld(world), new Promise((done) => setTimeout(done, 8000))]);
  loading.done();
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
        sound,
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
    stopLoading();
    notice(element("ui"), "The game could not load. Check your connection and try again.", () =>
      window.location.reload(),
    );
  });
}

boot();
