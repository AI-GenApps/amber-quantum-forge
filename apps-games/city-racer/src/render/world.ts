import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createScene } from "@city-drive/app/src/render/scene";
import { RACER, Track } from "@city-racer/core";
import { type CityMap, CM } from "@city-racer/core/map";
import { buildBridge } from "./bridge";
import { buildBuildings } from "./buildings";
import { type ChaseCamera, createChaseCamera } from "./camera";
import { buildCarView, type CarView } from "./carView";
import { buildEffects, type Effects } from "./effects";
import { facadeMaterial } from "./facade";
import { buildGates, type Gates } from "./gates";
import { buildGround, buildWater } from "./ground";
import { lit } from "./materials";
import { COLOR, SUN_TRAVEL } from "./palette";
import { centroid, toMetres } from "./shapes";
import { buildSky } from "./sky";
import { buildSkyline } from "./skyline";
import { buildBarriers, buildChevrons, buildLamps, buildViaducts } from "./street";
import { buildTrees } from "./trees";

export interface Detail {
  /** Metres to where the fog is solid. Nothing further is drawn. */
  view: number;
  /** Share of the trees that are drawn. */
  trees: number;
  streaks: boolean;
  puffs: number;
}

export const DETAIL: Record<"high" | "low", Detail> = {
  high: { view: 1500, trees: 1, streaks: true, puffs: 48 },
  low: { view: 1000, trees: 0.5, streaks: false, puffs: 20 },
};

const FOG_START = 220;

export interface World {
  scene: Scene;
  track: Track;
  camera: ChaseCamera;
  car: CarView;
  effects: Effects;
  gates: Gates;
  /** Where the tall tower stands, for the opening shot. */
  tower: { x: number; z: number };
  setDetail(detail: Detail): void;
  /** Before each render: hide what is too far and move the water. */
  update(seconds: number): void;
  /** 1 where the road beside the car is in building shade. */
  shadedAt(index: number): boolean;
}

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
  sun.intensity = 1.15;
  const sky = new HemisphericLight("sky-light", Vector3.Up(), scene);
  sky.diffuse = new Color3(...COLOR.skyTop);
  sky.groundColor = new Color3(...COLOR.skyGround);
  sky.specular = Color3.Black();
  sky.intensity = 0.9;

  const track = new Track(map.circuit);
  const camera = createChaseCamera(scene, track);
  const facade = facadeMaterial(scene);
  const plain = lit(scene, "street");

  buildSky(scene);
  buildSkyline(scene);
  buildBridge(scene);
  buildGround(scene, map);
  const water = buildWater(scene);
  /** Meshes left out once they are wholly past the fog. */
  const cells: AbstractMesh[] = [
    ...buildBuildings(scene, map.buildings, facade),
    ...buildBarriers(scene, track, plain),
    ...buildViaducts(scene, map, plain),
  ];
  const trees = buildTrees(scene, map.trees);
  const treeCounts = trees.map((mesh) => mesh.thinInstanceCount);
  buildLamps(scene, map.lamps);
  buildChevrons(scene, track);
  const gates = buildGates(scene, track);
  const car = buildCarView(scene, RACER);
  const effects = buildEffects(scene);
  let detail = DETAIL.high;
  let time = 0;

  const landmark = map.buildings.find((b) => b.landmark === "one-wtc");
  const [tx, tz] = landmark ? centroid(toMetres(landmark.ring, CM)) : [0, 0];

  const world: World = {
    scene,
    track,
    camera,
    car,
    effects,
    gates,
    tower: { x: tx, z: tz },
    setDetail(next) {
      detail = next;
      scene.fogEnd = next.view;
      trees.forEach((mesh, i) => {
        if ((treeCounts[i] as number) > 0)
          mesh.thinInstanceCount = Math.max(1, Math.round((treeCounts[i] as number) * next.trees));
      });
      effects.set({ streaks: next.streaks && !camera.reducedMotion, puffs: next.puffs });
    },
    update(seconds) {
      time += seconds;
      water.material.setFloat("time", time);
      water.material.setVector3("cameraPosition", camera.camera.position);
      water.material.setArray2("haze", [FOG_START, detail.view]);
      const eye = camera.camera.position;
      for (const mesh of cells) {
        const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
        mesh.setEnabled(Vector3.Distance(eye, centerWorld) - radiusWorld < detail.view);
      }
    },
    shadedAt: (index) => map.circuit.shade[index] === 1,
  };
  world.setDetail(detail);
  return world;
}
