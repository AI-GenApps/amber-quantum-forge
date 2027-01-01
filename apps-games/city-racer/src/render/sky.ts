import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { SUN_TRAVEL } from "./palette";

const VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vRay;
void main() {
  vRay = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

const FRAGMENT = `
precision highp float;
varying vec3 vRay;
uniform vec3 toSun;
void main() {
  vec3 ray = normalize(vRay);
  float up = max(ray.y, 0.0);
  vec3 horizon = vec3(1.0, 0.851, 0.627);
  vec3 color = mix(horizon, vec3(0.949, 0.647, 0.486), smoothstep(0.0, 0.09, up));
  color = mix(color, vec3(0.424, 0.498, 0.710), smoothstep(0.07, 0.30, up));
  color = mix(color, vec3(0.149, 0.208, 0.420), smoothstep(0.25, 0.75, up));
  float near = max(dot(ray, toSun), 0.0);
  color += vec3(1.0, 0.62, 0.32) * pow(near, 12.0) * 0.35;
  color = mix(color, vec3(1.0, 0.94, 0.78), smoothstep(0.9990, 0.9995, near));
  // A few flat cloud bands.
  float angle = atan(ray.z, ray.x);
  float wave = sin(angle * 3.0) * 0.5 + sin(angle * 7.0 + 2.0) * 0.5;
  // Each band thins out toward its ends.
  float low = smoothstep(0.1, 0.6, wave) * 0.008;
  float high = smoothstep(0.15, 0.65, -wave) * 0.012;
  float band = smoothstep(0.005, 0.0, abs(up - 0.11 - wave * 0.012) - low) * step(0.0005, low);
  band += smoothstep(0.006, 0.0, abs(up - 0.2 + wave * 0.018) - high) * step(0.0005, high);
  color = mix(color, vec3(0.851, 0.541, 0.525), clamp(band, 0.0, 1.0) * 0.75);
  gl_FragColor = vec4(color, 1.0);
}
`;

export function buildSky(scene: Scene): Mesh {
  const material = new ShaderMaterial(
    "sky",
    scene,
    { vertexSource: VERTEX, fragmentSource: FRAGMENT },
    { attributes: ["position"], uniforms: ["worldViewProjection", "toSun"] },
  );
  material.backFaceCulling = false;
  material.setArray3(
    "toSun",
    SUN_TRAVEL.map((v) => -v),
  );
  const sky = CreateSphere("sky", { diameter: 4800, segments: 12 }, scene);
  sky.material = material;
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sky.alwaysSelectAsActiveMesh = true;
  return sky;
}
