import { SUN_TRAVEL } from "../palette";
import { FACADE_DIFFUSE, FACADE_END, FACADE_FUNCTIONS } from "./facade";
import { GROUND_DIFFUSE, GROUND_END } from "./ground";
import { LEAF_DIFFUSE, LEAF_END } from "./leaf";
import { PAINT_DIFFUSE, PAINT_END } from "./paint";
import { SKY_END } from "./sky";
import { WATER_END } from "./water";

const toSun = `vec3(${SUN_TRAVEL.map((v) => (-v).toFixed(3)).join(", ")})`;

const VERTEX_DEFINITIONS = `
#ifdef CITY_FACADE
attribute vec2 facadeUv;
attribute vec3 facadeInfo;
varying vec2 vFacadeUv;
varying vec3 vFacadeInfo;
#endif
#ifdef CITY_LEAF
attribute vec2 facadeUv;
attribute vec4 cityPaint;
varying vec2 vFacadeUv;
varying vec4 vCityPaint;
#endif
#ifdef CITY_PAINT
attribute vec4 cityPaint;
varying vec4 vCityPaint;
varying float vCityId;
#endif
#ifdef CITY_GROUND
varying float vCityId;
#endif
`;

const VERTEX_MAIN = `
#ifdef CITY_FACADE
vFacadeUv = facadeUv;
vFacadeInfo = facadeInfo;
#endif
#ifdef CITY_LEAF
vFacadeUv = facadeUv;
vCityPaint = cityPaint;
#endif
#ifdef CITY_PAINT
vCityPaint = cityPaint;
vCityId = color.a;
#endif
#ifdef CITY_GROUND
vCityId = color.a;
#endif
`;

const DEFINITIONS = `
uniform sampler2D cityShade;
uniform sampler2D cityNoise;
uniform samplerCube cityCubeSun;
uniform samplerCube cityCubeShade;
float citySun = 1.0;
const vec3 CITY_TO_SUN = ${toSun};

#ifdef CITY_FACADE
varying vec2 vFacadeUv;
varying vec3 vFacadeInfo;
#endif
#ifdef CITY_LEAF
varying vec2 vFacadeUv;
varying vec4 vCityPaint;
#endif
#ifdef CITY_PAINT
varying vec4 vCityPaint;
varying float vCityId;
#endif
#ifdef CITY_GROUND
varying float vCityId;
#endif

float cityHash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
// 1 in sunlight: the point is above the height the buildings' shade reaches there.
float cityUnder(vec2 uv, float y) {
  return 1.0 - smoothstep(0.3, 2.1, texture2D(cityShade, uv).r * 320.0 - y);
}
float cityLit(vec3 p) {
  vec2 uv = vec2((p.x + 900.0) / 1800.0, (p.z + 800.0) / 1600.0);
#if defined(CITY_GROUND) && CITY_LEVEL > 0
  // Compare at the four nearest texels, then blend, or a shadow's edge climbs in metre steps.
  vec2 texel = uv * 2048.0 - 0.5;
  vec2 f = fract(texel);
  vec2 at = (floor(texel) + 0.5) / 2048.0;
  const vec2 next = vec2(1.0 / 2048.0, 0.0);
  return mix(
    mix(cityUnder(at, p.y), cityUnder(at + next.xy, p.y), f.x),
    mix(cityUnder(at + next.yx, p.y), cityUnder(at + next.xx, p.y), f.x),
    f.y);
#else
  return cityUnder(uv, p.y);
#endif
}
vec3 cityEnv(vec3 ray, float lod) {
#if CITY_LEVEL > 0
  return mix(textureLod(cityCubeShade, ray, lod).rgb, textureLod(cityCubeSun, ray, lod).rgb, citySun);
#else
  return textureLod(cityCubeSun, ray, lod).rgb;
#endif
}
vec3 citySky(vec3 n) {
  vec3 sky = mix(vec3(0.44, 0.345, 0.345), vec3(0.55, 0.555, 0.70), n.y * 0.5 + 0.5);
  // Shade is filled more, and less blue, so the canyons stay readable.
  return sky * mix(vec3(1.5, 1.42, 1.25), vec3(0.95), citySun);
}
#ifdef CITY_FACADE
${FACADE_FUNCTIONS}
#endif
`;

const DIFFUSE = `
#ifdef CITY_GROUND
${GROUND_DIFFUSE}
#endif
#ifdef CITY_FACADE
${FACADE_DIFFUSE}
#endif
#ifdef CITY_PAINT
${PAINT_DIFFUSE}
#endif
#ifdef CITY_LEAF
${LEAF_DIFFUSE}
#endif
#ifdef CITY_BARRIER
{
  vec2 at = vec2(vPositionW.x + vPositionW.z, vPositionW.y * 2.0);
  float scuff = texture2D(cityNoise, at * vec2(0.09, 0.4)).g;
  baseColor.rgb *= 0.93 + 0.14 * texture2D(cityNoise, at * 0.7).r;
  baseColor.rgb = mix(baseColor.rgb, vec3(0.2, 0.17, 0.18), smoothstep(0.68, 0.84, scuff) * 0.22);
  baseColor.rgb *= 1.0 - 0.45 * (1.0 - smoothstep(0.05, 0.3, vPositionW.y));
}
#endif
`;

const END = `
#if !defined(CITY_SKY) && !defined(CITY_WATER)
color.rgb += baseColor.rgb * citySky(normalW);
#endif
#ifdef CITY_GROUND
${GROUND_END}
#endif
#ifdef CITY_FACADE
${FACADE_END}
#endif
#ifdef CITY_PAINT
${PAINT_END}
#endif
#ifdef CITY_LEAF
${LEAF_END}
#endif
#ifdef CITY_SKY
${SKY_END}
#endif
#ifdef CITY_WATER
${WATER_END}
#endif
color.rgb = clamp(color.rgb, 0.0, 1.6);
color.a = 1.0;
`;

export const VERTEX: Record<string, string> = {
  CUSTOM_VERTEX_DEFINITIONS: VERTEX_DEFINITIONS,
  CUSTOM_VERTEX_MAIN_END: VERTEX_MAIN,
};

export const FRAGMENT: Record<string, string> = {
  CUSTOM_FRAGMENT_DEFINITIONS: DEFINITIONS,
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE: DIFFUSE,
  // Looked up a little way out from the face, or a wall picks up the edge of its own roof.
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:
    "citySun = cityLit(vPositionW + vec3(normalW.x, 0.0, normalW.z) * 1.8);",
  "!diffuseBase\\+=info\\.diffuse\\*shadow;": "diffuseBase+=info.diffuse*shadow*citySun;",
  CUSTOM_FRAGMENT_BEFORE_FOG: END,
};
