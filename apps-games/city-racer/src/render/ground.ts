import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { type CityMap, CM, type SurfaceKind } from "@city-racer/core/map";
import { Builder, type P3 } from "./geometry";
import { lit } from "./materials";
import { COLOR, type Rgb, SUN_TRAVEL, shaded } from "./palette";
import { toMetres, type XZ } from "./shapes";

const SURFACES: Record<SurfaceKind, { color: Rgb; height: number }> = {
  road: { color: COLOR.road, height: 0 },
  kerb: { color: COLOR.kerb, height: 0.05 },
  paving: { color: COLOR.paving, height: 0.05 },
  park: { color: COLOR.park, height: 0.05 },
  pier: { color: COLOR.pier, height: 0.05 },
  marking: { color: COLOR.marking, height: 0.015 },
  shade: { color: COLOR.shade, height: 0.07 },
};
const SHADE_ALPHA = 0.4;
const WATER_LEVEL = -1.6;

/** The flat ground and sea wall as one mesh, with markings and shade on top as their own. */
export function buildGround(scene: Scene, map: CityMap): Mesh[] {
  const material = lit(scene, "ground");
  const marking = lit(scene, "marking");
  marking.zOffset = -2;
  const shade = lit(scene, "shade");
  shade.disableLighting = true;
  shade.emissiveColor.set(1, 1, 1);
  shade.diffuseColor.set(0, 0, 0);
  shade.alpha = SHADE_ALPHA;
  shade.zOffset = -2;
  shade.disableDepthWrite = true;

  const solid = new Builder();
  const markings = new Builder();
  const shadows = new Builder();
  for (const [kind, surface] of Object.entries(SURFACES) as [
    SurfaceKind,
    (typeof SURFACES)["road"],
  ][]) {
    const { xz, tri } = map.surfaces[kind];
    const builder = kind === "marking" ? markings : kind === "shade" ? shadows : solid;
    for (let i = 0; i + 2 < tri.length; i += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => {
        const v = tri[i + k] as number;
        return [
          (xz[v * 2] as number) * CM,
          surface.height,
          (xz[v * 2 + 1] as number) * CM,
        ] as const;
      }) as [P3, P3, P3];
      builder.tri(p, q, r, surface.color);
    }
  }
  for (const line of map.shore) {
    const points: XZ[] = toMetres(line, CM);
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, az] = points[i] as XZ;
      const [bx, bz] = points[i + 1] as XZ;
      solid.wall(ax, az, bx, bz, WATER_LEVEL - 0.5, 0.05, shaded(COLOR.paving, 0.75));
    }
  }
  const meshes = [
    solid.mesh("ground", scene, material),
    markings.mesh("marking", scene, marking),
    shadows.mesh("shade", scene, shade),
  ];
  for (const mesh of meshes) mesh.freezeWorldMatrix();
  return meshes;
}

const WATER_VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vAt;
void main() {
  vec4 at = world * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = viewProjection * at;
}
`;

const WATER_FRAGMENT = `
precision highp float;
varying vec3 vAt;
uniform vec3 cameraPosition;
uniform vec3 toSun;
uniform float time;
uniform vec2 haze;
void main() {
  vec3 view = cameraPosition - vAt;
  float distance = length(view);
  vec3 ray = reflect(-view / distance, vec3(0.0, 1.0, 0.0));
  vec2 p = vAt.xz;
  float ripple = sin(p.x * 0.31 + time * 1.1) * sin(p.y * 0.23 - time * 0.8) + sin((p.x + p.y) * 0.71 + time * 1.7) * 0.5;
  vec3 color = vec3(0.150, 0.400, 0.480);
  color = mix(color, vec3(0.95, 0.66, 0.5), pow(1.0 - clamp(ray.y, 0.0, 1.0), 6.0) * 0.45);
  color += ripple * 0.025;
  float glitter = pow(max(dot(normalize(ray + vec3(ripple * 0.05, 0.0, ripple * 0.04)), toSun), 0.0), 40.0);
  color += vec3(0.969, 0.698, 0.478) * glitter * (0.6 + 0.4 * step(0.4, sin(p.x * 1.9 - time * 2.0) * sin(p.y * 2.3 + time)));
  float fog = clamp((distance - haze.x) / (haze.y - haze.x), 0.0, 1.0);
  gl_FragColor = vec4(mix(color, vec3(0.941, 0.690, 0.541), fog), 1.0);
}
`;

export function buildWater(scene: Scene): { mesh: Mesh; material: ShaderMaterial } {
  const material = new ShaderMaterial(
    "water",
    scene,
    { vertexSource: WATER_VERTEX, fragmentSource: WATER_FRAGMENT },
    {
      attributes: ["position"],
      uniforms: ["world", "viewProjection", "cameraPosition", "toSun", "time", "haze"],
    },
  );
  material.setArray3(
    "toSun",
    SUN_TRAVEL.map((v) => -v),
  );
  material.setFloat("time", 0);
  const mesh = CreateGround("water", { width: 3600, height: 3600 }, scene);
  mesh.position.y = WATER_LEVEL;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  return { mesh, material };
}
