import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { lit } from "./materials";
import { SUN_TRAVEL } from "./palette";

const toSun = SUN_TRAVEL.map((v) => (-v).toFixed(3)).join(", ");

const VERTEX_DEFINITIONS = `
attribute vec2 facadeUv;
attribute vec3 facadeInfo;
varying vec2 vFacadeUv;
varying vec3 vFacadeInfo;
`;

const VERTEX_MAIN = `
vFacadeUv = facadeUv;
vFacadeInfo = facadeInfo;
`;

const FRAGMENT_DEFINITIONS = `
varying vec2 vFacadeUv;
varying vec3 vFacadeInfo;
float facadeHash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float facadeBand(float f, float width, float blur) {
  float edge = (1.0 - width) * 0.5;
  return smoothstep(edge - blur, edge + blur, f) * (1.0 - smoothstep(1.0 - edge - blur, 1.0 - edge + blur, f));
}
`;

/** Floors, bays, lit windows and shop fronts, drawn from metres along and up each wall. */
const FRAGMENT_FACADE = `
if (vFacadeInfo.x > -0.5) {
  float style = floor(vFacadeInfo.x + 0.5);
  float top = vFacadeInfo.y;
  float seed = vFacadeInfo.z;
  // bay width, floor height, window share across and up, how mirror-like
  vec4 grid = vec4(2.4, 3.4, 0.45, 0.55);
  float mirror = 0.35;
  if (style == 1.0) { grid = vec4(2.8, 3.6, 0.5, 0.6); }
  else if (style == 2.0) { grid = vec4(1.8, 3.8, 0.5, 0.72); }
  else if (style == 3.0) { grid = vec4(3.2, 3.5, 0.72, 0.55); mirror = 0.5; }
  else if (style == 4.0) { grid = vec4(4.5, 3.7, 0.96, 0.6); mirror = 0.65; }
  else if (style == 5.0) { grid = vec4(1.6, 4.0, 0.92, 0.86); mirror = 0.8; }
  else if (style == 6.0) { grid = vec4(2.0, 3.9, 0.9, 0.82); mirror = 0.72; }
  else if (style == 7.0) { grid = vec4(2.2, 3.4, 0.42, 0.52); }
  else if (style == 8.0) { grid = vec4(1.6, 3.9, 0.95, 0.9); mirror = 0.95; }
  else if (style == 9.0) { grid = vec4(3.0, 3.4, 0.4, 0.55); mirror = 0.5; }
  const float shop = 4.6;
  vec2 cell = vec2(vFacadeUv.x / grid.x, (vFacadeUv.y - shop) / grid.y);
  vec2 blur = fwidth(cell);
  float detail = 1.0 - smoothstep(0.2, 0.55, max(blur.x, blur.y));
  float pane = facadeBand(fract(cell.x), grid.z, blur.x) * facadeBand(fract(cell.y), grid.w, blur.y);
  pane = mix(grid.z * grid.w, pane, detail);
  pane *= step(0.0, cell.y) * step(vFacadeUv.y, top - 1.2);

  vec3 view = normalize(vEyePosition.xyz - vPositionW);
  vec3 bounce = reflect(-view, normalW);
  vec3 sky = mix(vec3(0.95, 0.66, 0.50), vec3(0.20, 0.27, 0.50), clamp(bounce.y * 1.8 + 0.15, 0.0, 1.0));
  vec3 glass = mix(color.rgb * 0.34 + vec3(0.04, 0.04, 0.09), sky, mirror * 0.75);
  // Whole numbers: the hash magnifies the smallest wobble in an interpolated seed.
  float key = floor(seed * 251.0 + 0.5);
  vec2 id = floor(cell) + vec2(key, key * 3.0);
  float lamp = mix(0.12, step(0.875, facadeHash(id)), detail);
  glass = mix(glass, vec3(1.0, 0.82, 0.48), lamp * 0.85);
  color.rgb = mix(color.rgb, glass, pane);

  if (vFacadeUv.y < shop) {
    float s = vFacadeUv.x / 5.0;
    float blurS = fwidth(s);
    float open = facadeBand(fract(s), 0.76, blurS) * step(0.25, vFacadeUv.y) * step(vFacadeUv.y, 3.2);
    float warm = step(0.45, facadeHash(vec2(floor(s), floor(seed * 251.0 + 0.5) + 13.0)));
    color.rgb = mix(color.rgb, mix(vec3(0.10, 0.08, 0.14), vec3(0.98, 0.68, 0.36), warm * 0.8), open);
    float awning = step(0.6, facadeHash(vec2(floor(s), floor(seed * 251.0 + 0.5) + 29.0))) * step(3.15, vFacadeUv.y) * step(vFacadeUv.y, 3.9);
    float tone = facadeHash(vec2(floor(seed * 251.0 + 0.5) + 7.0, floor(s)));
    vec3 cloth = tone < 0.34 ? vec3(0.72, 0.22, 0.17) : tone < 0.67 ? vec3(0.17, 0.36, 0.40) : vec3(0.90, 0.72, 0.42);
    color.rgb = mix(color.rgb, cloth, awning * facadeBand(fract(s), 0.86, blurS));
  }
  if (top - vFacadeUv.y < 0.9) color.rgb *= 1.22;
  color.rgb *= mix(0.8, 1.0, clamp(vFacadeUv.y / 25.0, 0.0, 1.0));
  float glint = pow(max(dot(bounce, vec3(${toSun})), 0.0), 20.0) * step(0.5, mirror);
  color.rgb += vec3(1.0, 0.72, 0.42) * glint * pane * 0.9;
}
`;

class FacadePlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, "Facade", 200);
    this._enable(true);
  }

  override getClassName(): string {
    return "FacadePlugin";
  }

  override getAttributes(attributes: string[]): void {
    attributes.push("facadeUv", "facadeInfo");
  }

  override getCustomCode(shaderType: string): Record<string, string> {
    return shaderType === "vertex"
      ? { CUSTOM_VERTEX_DEFINITIONS: VERTEX_DEFINITIONS, CUSTOM_VERTEX_MAIN_END: VERTEX_MAIN }
      : {
          CUSTOM_FRAGMENT_DEFINITIONS: FRAGMENT_DEFINITIONS,
          CUSTOM_FRAGMENT_BEFORE_FOG: FRAGMENT_FACADE,
        };
  }
}

/** One material for every ordinary building and landmark. */
export function facadeMaterial(scene: Scene): StandardMaterial {
  const material = lit(scene, "facade");
  new FacadePlugin(material);
  return material;
}
