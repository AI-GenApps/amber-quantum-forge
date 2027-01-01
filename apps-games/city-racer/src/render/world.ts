import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createScene } from "@city-drive/app/src/render/scene";
import { RACER, Track } from "@city-racer/core";
import { type CityMap, CM } from "@city-racer/core/map";
import { buildBridge } from "./bridge";
import { buildBuildings } from "./buildings";
import { type ChaseCamera, createChaseCamera } from "./camera";
import { buildCarView, type CarView } from "./carView";
import { type Cells, cellMeshes } from "./cells";
import { cityMaterial, type Level, lookOf, setLevel } from "./cityPlugin";
import { buildEffects, type Effects } from "./effects";
import { cubeProbe } from "./environment";
import { buildFurniture } from "./furniture";
import { buildGates, type Gates } from "./gates";
import { Builder } from "./geometry";
import { buildGround, buildWater } from "./ground";
import { createLook } from "./look";
import { unlit } from "./materials";
import { COLOR, SUN_TRAVEL } from "./palette";
import { buildParked } from "./parked";
import { patchesOf } from "./patches";
import { groundOf } from "./placing";
import { type ShadeMap, shadeMap } from "./shadeMap";
import { createShadows } from "./shadows";
import { centroid, toMetres } from "./shapes";
import { buildSky } from "./sky";
import { buildSkyline } from "./skyline";
import { buildBarriers, buildChevrons, buildViaducts, type Chevrons } from "./street";
import { buildTrees } from "./trees";
import { buildVehicles, type VehiclesView } from "./vehicles";

export interface Detail {
  /** 0 Low, 1 Medium, 2 High, for the shaders, textures and shadows. */
  level: Level;
  /** Metres to where the fog is solid. Nothing further is drawn. */
  view: number;
  /** Share of the trees and parked vehicles that are drawn. */
  trees: number;
  /** Metres beyond which parked vehicles are left out. */
  parked: number;
  /** Most pixels rendered in a frame. */
  pixels: number;
  streaks: boolean;
  puffs: number;
}

export const DETAIL: Record<"high" | "medium" | "low", Detail> = {
  high: { level: 2, view: 1500, trees: 1, parked: 400, pixels: 3.7e6, streaks: true, puffs: 48 },
  medium: {
    level: 1,
    view: 1300,
    trees: 0.6,
    parked: 250,
    pixels: 2.1e6,
    streaks: true,
    puffs: 32,
  },
  low: { level: 0, view: 1000, trees: 0.3, parked: 120, pixels: 1.3e6, streaks: false, puffs: 16 },
};

const FOG_START = 220;

export interface World {
  scene: Scene;
  track: Track;
  camera: ChaseCamera;
  car: CarView;
  vehicles: VehiclesView;
  effects: Effects;
  gates: Gates;
  chevrons: Chevrons;
  /** Where the tall tower stands, for the opening shot. */
  tower: { x: number; z: number };
  setDetail(detail: Detail): void;
  /** Before each render: hide what is too far and move the water. */
  update(seconds: number): void;
  /** 1 where the road beside the car is in building shade. */
  shadedAt(index: number): boolean;
  /** Resolves once the shade map, the reflections and the shaders can be drawn. */
  prepare(): Promise<void>;
}

/** Await this before showing the first frame, so nothing pops in. */
export const prepareWorld = (world: World): Promise<void> => world.prepare();

export function buildWorld(engine: AbstractEngine, map: CityMap): World {
  const scene = createScene(engine);
  scene.clearColor = new Color4(...COLOR.fog, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = new Color3(...COLOR.fog);
  scene.fogStart = FOG_START;
  scene.skipPointerMovePicking = true;

  const sun = new DirectionalLight("sun", new Vector3(...SUN_TRAVEL), scene);
  sun.diffuse = new Color3(...COLOR.sun);
  sun.specular = Color3.Black();
  sun.intensity = 1;

  const track = new Track(map.circuit);
  const camera = createChaseCamera(scene, track);
  const look = lookOf(scene);
  const post = createLook(scene, camera.camera);
  const ground = groundOf(map, track);

  const sky = buildSky(scene);
  const skyline = buildSkyline(scene);
  const bridge = buildBridge(scene);
  const land = buildGround(scene, map, track);
  const water = buildWater(scene);

  const beacons = new Builder();
  const buildings = buildBuildings(
    scene,
    map.buildings,
    cityMaterial(scene, "facade", "facade"),
    track,
    beacons,
  );
  const street: Cells = new Map();
  buildBarriers(track, street);
  buildFurniture(scene, map, track, ground, street);
  const barriers = cellMeshes("barriers", scene, street, cityMaterial(scene, "street", "barrier"));
  /** Meshes left out once they are wholly past the fog. */
  const cells: AbstractMesh[] = [
    ...buildings,
    ...barriers,
    ...buildViaducts(scene, map, cityMaterial(scene, "viaduct")),
  ];
  if (beacons.triangles > 0) beacons.mesh("beacons", scene, unlit(scene, "beacon"));
  const trees = buildTrees(scene, map.trees, ground);
  const parked = buildParked(scene, track, ground);
  const chevrons = buildChevrons(scene, track, ground);
  const gates = buildGates(scene, track);
  const car = buildCarView(scene, RACER, () => camera.reducedMotion);
  const vehicles = buildVehicles(scene);
  const effects = buildEffects(scene, (amount) => post.rush(amount));
  const patches = patchesOf(scene);
  const shadows = createShadows(scene, sun);
  for (const mesh of [...land.slice(0, 2), ...barriers]) mesh.receiveShadows = true;

  let detail = DETAIL.high;
  let shade: ShadeMap | undefined;
  const probes: ReflectionProbe[] = [];
  /** Sampled in the cubes' place while they are drawn, as a texture cannot read itself. */
  const blank = new RenderTargetTexture("blank", 1, scene, {
    isCube: true,
    generateMipMaps: false,
  });
  const reflect = (on: boolean) => {
    look.cubeSun = (on && probes[0]?.cubeTexture) || blank;
    look.cubeShade = (on && probes[1]?.cubeTexture) || look.cubeSun;
  };
  /** True while the shade map and cubes are waiting to be drawn. */
  let pending = true;
  let asked = 0;

  /** Make the textures this level uses, and let the others go. */
  const prepareTextures = (level: Level): boolean => {
    let changed = false;
    const size = level === 0 ? 1024 : 2048;
    if (shade?.texture.getSize().width !== size) {
      shade?.dispose();
      shade = shadeMap(scene, map.buildings, size);
      look.shade = shade.texture;
      changed = true;
    }
    const wanted = level === 0 ? 1 : 2;
    if (probes.length !== wanted) {
      const seen = [sky, skyline, bridge, ...land, water, ...buildings, ...barriers];
      for (const probe of probes.splice(wanted)) probe.dispose();
      while (probes.length < wanted) probes.push(cubeProbe(scene, probes.length, seen));
      reflect(true);
      changed = true;
    }
    return changed;
  };

  /** Draw the shade map and then the cubes, once their shaders are ready. */
  const bake = (): Promise<void> => {
    pending = true;
    const ticket = ++asked;
    // Untouched colours go into the cubes; tone mapping is put back afterwards.
    post.apply(detail.level, false);
    scene.customRenderTargets.length = 0;
    shade?.redraw();
    return new Promise((resolve) => {
      scene.executeWhenReady(() => {
        resolve();
        if (ticket !== asked || scene.isDisposed || !shade) return;
        for (const mesh of cells) mesh.setEnabled(true);
        const targets = [shade.texture, ...probes.map((p) => p.cubeTexture)];
        for (const target of targets) target.resetRefreshCounter();
        for (const probe of probes) probe.cubeTexture.refreshRate = 0;
        scene.customRenderTargets.push(...targets);
        reflect(false);
        targets.at(-1)?.onAfterUnbindObservable.addOnce(() => {
          pending = false;
          reflect(true);
          post.apply(detail.level, true);
        });
      });
    });
  };
  engine.onContextRestoredObservable.add(() => void bake());

  const landmark = map.buildings.find((b) => b.landmark === "one-wtc");
  const [tx, tz] = landmark ? centroid(toMetres(landmark.ring, CM)) : [0, 0];
  let ready: Promise<void> | undefined;

  const world: World = {
    scene,
    track,
    camera,
    car,
    vehicles,
    effects,
    gates,
    chevrons,
    tower: { x: tx, z: tz },
    setDetail(next) {
      detail = next;
      scene.fogEnd = next.view;
      setLevel(scene, next.level);
      const pixels = engine.getRenderWidth() * engine.getRenderHeight();
      if (pixels > next.pixels)
        engine.setHardwareScalingLevel(
          engine.getHardwareScalingLevel() * Math.sqrt(pixels / next.pixels),
        );
      shadows.setLevel(next.level);
      car.setGlow(next.level === 2);
      // Low leaves out the flat extras that its triangle budget has no room for.
      for (const name of ["tyre-marks", "light-pools"])
        scene.getMeshByName(name)?.setEnabled(next.level > 0);
      effects.set({ streaks: next.streaks && !camera.reducedMotion, puffs: next.puffs });
      if (prepareTextures(next.level)) ready = bake();
      else if (!pending) post.apply(next.level, true);
    },
    update(seconds) {
      look.time += seconds;
      const eye = camera.camera.position;
      shadows.follow(eye, camera.camera.getDirection(Vector3.Forward(true)));
      trees.spread.refresh(eye.x, eye.z, detail.trees, detail.view);
      for (const spread of parked.spreads)
        spread.refresh(eye.x, eye.z, detail.trees, detail.parked);
      patches.commit();
      // The cubes see the whole city, so nothing is culled until they are drawn.
      if (pending && scene.customRenderTargets.length > 0) return;
      for (const mesh of cells) {
        const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
        mesh.setEnabled(Vector3.Distance(eye, centerWorld) - radiusWorld < detail.view);
      }
    },
    shadedAt: (index) => map.circuit.shade[index] === 1,
    prepare: () => ready ?? Promise.resolve(),
  };
  world.setDetail(detail);
  return world;
}
