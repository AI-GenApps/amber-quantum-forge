import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { noiseTexture } from "./noise";
import { FRAGMENT, VERTEX } from "./shaders/city";

/** 0 Low, 1 Medium, 2 High, as the shaders see it. */
export type Level = 0 | 1 | 2;

export type Kind = "plain" | "ground" | "facade" | "paint" | "leaf" | "sky" | "water" | "barrier";

const KINDS: readonly Kind[] = [
  "plain",
  "ground",
  "facade",
  "paint",
  "leaf",
  "sky",
  "water",
  "barrier",
];

/** What every city material of a scene shares. */
export interface CityLook {
  level: Level;
  noise: BaseTexture;
  shade: BaseTexture | null;
  /** By the water, and in a canyon. */
  cubeSun: BaseTexture | null;
  cubeShade: BaseTexture | null;
  /** Seconds, for clouds and water. */
  time: number;
  plugins: CityPlugin[];
}

const looks = new WeakMap<Scene, CityLook>();

export function lookOf(scene: Scene): CityLook {
  let look = looks.get(scene);
  if (!look) {
    look = {
      level: 2,
      noise: noiseTexture(scene),
      shade: null,
      cubeSun: null,
      cubeShade: null,
      time: 0,
      plugins: [],
    };
    looks.set(scene, look);
  }
  return look;
}

export function setLevel(scene: Scene, level: Level): void {
  const look = lookOf(scene);
  look.noise.anisotropicFilteringLevel = [1, 4, 8][level] as number;
  if (look.level === level) return;
  look.level = level;
  for (const plugin of look.plugins) plugin.markAllDefinesAsDirty();
}

const DEFINES = {
  CITY_LEVEL: 2,
  ...Object.fromEntries(KINDS.map((kind) => [`CITY_${kind.toUpperCase()}`, false])),
};

class CityPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly kind: Kind,
    private readonly look: CityLook,
  ) {
    super(material, "City", 150, { ...DEFINES }, false);
    // Added by hand: the manager asks for the defines and samplers as soon as it has the plugin.
    this._pluginManager._addPlugin(this);
    this._enable(true);
    look.plugins.push(this);
  }

  override getClassName(): string {
    return "CityPlugin";
  }

  override prepareDefines(defines: MaterialDefines): void {
    const values = defines as unknown as Record<string, number | boolean>;
    values.CITY_LEVEL = this.look.level;
    for (const kind of KINDS) values[`CITY_${kind.toUpperCase()}`] = kind === this.kind;
  }

  override getAttributes(attributes: string[]): void {
    if (this.kind === "facade") attributes.push("facadeUv", "facadeInfo");
    if (this.kind === "leaf") attributes.push("facadeUv", "cityPaint");
    if (this.kind === "paint") attributes.push("cityPaint");
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("cityShade", "cityNoise", "cityCubeSun", "cityCubeShade");
  }

  override getUniforms() {
    return {
      ubo: [{ name: "cityParams", size: 4, type: "vec4" }],
      fragment: "uniform vec4 cityParams;",
    };
  }

  override isReadyForSubMesh(): boolean {
    return true;
  }

  override bindForSubMesh(uniforms: UniformBuffer): void {
    const { look } = this;
    uniforms.updateFloat4("cityParams", look.time, 0, 0, 0);
    uniforms.setTexture("cityShade", look.shade);
    uniforms.setTexture("cityNoise", look.noise);
    uniforms.setTexture("cityCubeSun", look.cubeSun);
    uniforms.setTexture("cityCubeShade", look.cubeShade ?? look.cubeSun);
  }

  override getCustomCode(shaderType: string): Record<string, string> {
    return shaderType === "vertex" ? VERTEX : FRAGMENT;
  }
}

/** A material under the sun, the sky and the buildings' shade. */
export function cityMaterial(scene: Scene, name: string, kind: Kind = "plain"): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.specularColor = Color3.Black();
  new CityPlugin(material, kind, lookOf(scene));
  return material;
}
