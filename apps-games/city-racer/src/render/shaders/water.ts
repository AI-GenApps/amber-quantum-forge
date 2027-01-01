export const WATER_END = `
{
  vec3 toEye = vEyePosition.xyz - vPositionW;
  float far = length(toEye);
  vec3 eye = toEye / far;
  float t = cityParams.x;
  vec4 a = texture2D(cityNoise, vPositionW.xz * 0.021 + vec2(t * 0.006, t * 0.004));
  vec4 b = texture2D(cityNoise, vPositionW.xz * 0.063 - vec2(t * 0.011, t * 0.007));
  float calm = 1.0 / (1.0 + far * 0.004);
  vec3 n = normalize(vec3((a.g - 0.5) * 0.5 + (b.g - 0.5) * 0.35, 1.0, (a.b - 0.5) * 0.3 + (b.r - 0.5) * 0.25 * calm));
  vec3 ray = reflect(-eye, n);
  ray.y = abs(ray.y);
  float fresnel = 0.05 + 0.85 * pow(1.0 - clamp(dot(eye, n), 0.0, 1.0), 4.0);
  vec3 deep = mix(vec3(0.122, 0.31, 0.36), vec3(0.19, 0.44, 0.49), smoothstep(0.4, 0.65, a.g));
  vec3 water = mix(deep, cityEnv(ray, 0.5), fresnel);
  // A broken gold path toward the sun.
  float path = pow(max(dot(ray, CITY_TO_SUN), 0.0), 40.0);
  water += vec3(1.0, 0.70, 0.46) * path * (0.35 + 1.3 * smoothstep(0.55, 0.75, b.g));
  color.rgb = water;
}
`;
