/**
 * Vehicles. The vertex's fourth colour value names the material, in tenths: 10 the instance's
 * paint, 9 fixed glossy colour, 8 glass, 7 matte, 6 metal, 5 headlamp, 4 tail lamp, 3 left or right
 * amber (by the side of the car it is on), 2 always glowing, 1 reversing lamp. \`cityPaint.w\` holds
 * the light state: 1 braking, 2 hazards lit, 4 ghost, 8 reversing.
 */
export const PAINT_DIFFUSE = `
float part = floor(vCityId * 10.0 + 0.5);
float state = floor(vCityPaint.w + 0.5);
if (mod(floor(state / 4.0), 2.0) > 0.5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;
if (part == 10.0) {
  float flake = texture2D(cityNoise, vPositionW.xz * 1.9 + vPositionW.y * 2.7).r;
  baseColor.rgb = vCityPaint.rgb * (0.96 + 0.1 * smoothstep(0.7, 0.9, flake));
}
`;

export const PAINT_END = `
{
  vec3 eye = normalize(vEyePosition.xyz - vPositionW);
  vec3 n = normalW * (dot(normalW, eye) < 0.0 ? -1.0 : 1.0);
  vec3 ray = reflect(-eye, n);
  float edge = pow(1.0 - clamp(dot(eye, n), 0.0, 1.0), 4.0);
  if (part >= 8.0) {
    float coat = part == 8.0 ? 0.28 + 0.6 * edge : 0.06 + 0.6 * edge;
    // Paint keeps its colour in the shade.
    if (part > 8.5) color.rgb += baseColor.rgb * 0.12;
    vec3 env = cityEnv(ray, part == 8.0 ? 0.0 : 0.8);
    color.rgb = mix(color.rgb, env, coat * (0.6 + 0.4 * citySun));
    color.rgb += vec3(1.0, 0.75, 0.5) * pow(max(dot(ray, CITY_TO_SUN), 0.0), 160.0) * 1.6 * citySun;
  } else if (part == 6.0) {
    color.rgb = mix(color.rgb, cityEnv(ray, 1.5) * baseColor.rgb * 1.6, 0.55);
  }
  // Less of the sky reaches the underside.
  if (part >= 6.0) color.rgb *= 0.72 + 0.28 * clamp(n.y + 1.0, 0.0, 1.0);
  bool braking = mod(state, 2.0) > 0.5;
  bool hazard = mod(floor(state / 2.0), 2.0) > 0.5;
  bool reversing = mod(floor(state / 8.0), 2.0) > 0.5;
  if (part == 5.0) color.rgb = vec3(1.25, 1.15, 0.92);
  else if (part == 4.0) {
    // A pale vertex colour marks the bright core of a lamp.
    float core = step(0.3, baseColor.g);
    color.rgb = braking ? mix(vec3(0.95, 0.02, 0.01), vec3(1.15, 0.4, 0.25), core) : vec3(0.62, 0.056, 0.031);
  }
  else if (part == 3.0) color.rgb = hazard ? vec3(1.6, 0.8, 0.1) : vec3(0.5, 0.24, 0.05);
  else if (part == 2.0) color.rgb = baseColor.rgb * 1.25;
  else if (part == 1.0) color.rgb = reversing ? vec3(1.4) : vec3(0.42, 0.4, 0.4);
}
`;
