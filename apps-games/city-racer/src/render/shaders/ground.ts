/** The surface kind is the vertex's fourth colour value, set by `ground.ts`. */
export const GROUND_DIFFUSE = `
vec2 gp = vPositionW.xz;
float gKind = floor(vCityId * 10.0 + 0.5);
float gFlat = step(0.5, normalW.y);
float gRough = 1.0;
vec4 n1 = texture2D(cityNoise, gp * 0.45);
vec4 n2 = texture2D(cityNoise, gp * 0.061);
vec4 n3 = texture2D(cityNoise, gp * 0.0093);
// Low reads fewer times: the fine grain comes from the first read.
#if CITY_LEVEL > 0
vec4 n4 = texture2D(cityNoise, gp * 2.3 / 8.0);
#else
vec4 n4 = n1;
#endif
if (gFlat > 0.5 && gKind == 1.0) {
  float tone = 0.305 + (n4.r - 0.5) * 0.07 + (n1.r - 0.5) * 0.03 + (n2.g - 0.5) * 0.06 + (n3.b - 0.5) * 0.07;
  // Repair patches with a tar line round them.
  vec2 pc = floor(gp / vec2(7.0, 11.0));
  vec2 pf = fract(gp / vec2(7.0, 11.0)) * vec2(7.0, 11.0);
  vec2 pd = abs(pf - vec2(3.0, 5.0)) - vec2(1.9, 2.4);
  float edge = max(pd.x, pd.y);
  float patched = step(0.86, cityHash(pc));
  float inside = patched * step(edge, 0.0);
  tone *= 1.0 - inside * 0.12;
  tone *= 1.0 - patched * (1.0 - smoothstep(0.02, 0.09, abs(edge))) * 0.26;
#if CITY_LEVEL > 0
  float crack = (1.0 - texture2D(cityNoise, gp * 0.19).a) * smoothstep(0.56, 0.68, n3.g);
  tone *= 1.0 - crack * 0.24;
#endif
  gRough = mix(0.64, 0.36, smoothstep(0.45, 0.7, n2.b * 0.6 + n3.b * 0.5)) - inside * 0.1;
  baseColor.rgb = vec3(tone * 1.05, tone * 0.99, tone);
} else if (gFlat > 0.5 && (gKind == 2.0 || gKind == 5.0)) {
  // Paving slabs; planks on the piers.
  vec2 size = gKind == 5.0 ? vec2(0.3, 2.4) : vec2(1.5);
  vec2 s = gp / size;
  s.y += gKind == 5.0 ? cityHash(vec2(floor(s.x), 3.0)) : 0.0;
  vec2 e = (0.5 - abs(fract(s) - 0.5)) * size;
  float w = max(fwidth(gp.x), fwidth(gp.y));
  float joint = (1.0 - smoothstep(0.008, 0.012 + w, min(e.x, e.y))) * (1.0 - smoothstep(0.12, 0.5, w));
  float tone = 0.9 + 0.16 * cityHash(floor(s)) * (1.0 - smoothstep(0.3, 1.2, w)) + (n1.g - 0.5) * 0.2 + (n4.r - 0.5) * 0.12;
  baseColor.rgb *= vec3(0.8, 0.79, 0.8) * tone * (1.0 - 0.4 * joint) * (0.86 + 0.28 * n3.b);
  gRough = 0.78;
} else if (gFlat > 0.5 && gKind == 4.0) {
  float dry = smoothstep(0.52, 0.7, n2.b);
  vec3 grass = mix(vec3(0.36, 0.48, 0.23), vec3(0.494, 0.58, 0.267), smoothstep(0.35, 0.65, n1.g));
  grass = mix(grass, vec3(0.655, 0.604, 0.345), dry);
  baseColor.rgb = grass * (0.72 + (n4.r - 0.5) * 0.7 + n3.g * 0.4);
} else {
  baseColor.rgb *= 0.85 + (n1.g - 0.5) * 0.3 + (n2.b - 0.5) * 0.3;
}
`;

export const GROUND_END = `
#if CITY_LEVEL > 0
if (gFlat > 0.5 && gRough < 0.99) {
  vec3 gv = normalize(vEyePosition.xyz - vPositionW);
  vec3 gn = normalize(vec3((n4.r - 0.5) * 0.06 + (n1.g - 0.5) * 0.05, 1.0, (n4.g - 0.5) * 0.06 + (n1.b - 0.5) * 0.05));
  vec3 gr = reflect(-gv, gn);
  gr.y = abs(gr.y);
  float fres = 0.02 + 0.5 * pow(1.0 - max(gv.y, 0.0), 4.0);
  color.rgb += cityEnv(gr, gRough * 6.0) * fres * (1.0 - gRough) * (0.5 + 0.5 * citySun);
  color.rgb += vec3(1.0, 0.62, 0.32) * pow(max(dot(gr, CITY_TO_SUN), 0.0), mix(60.0, 14.0, gRough)) * (1.0 - gRough) * 1.2 * citySun;
}
#endif
`;
