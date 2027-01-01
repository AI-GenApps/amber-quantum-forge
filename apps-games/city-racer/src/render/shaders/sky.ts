/** The whole sky, from the direction looked in: gradient, sun, two layers of streaked cloud. */
export const SKY_END = `
{
  vec3 ray = normalize(vPositionW - vEyePosition.xyz);
  float up = max(ray.y, 0.0);
  vec3 sky = mix(vec3(0.98, 0.79, 0.57), vec3(0.93, 0.60, 0.46), smoothstep(0.0, 0.09, up));
  sky = mix(sky, vec3(0.42, 0.49, 0.70), smoothstep(0.07, 0.30, up));
  sky = mix(sky, vec3(0.16, 0.23, 0.46), smoothstep(0.25, 0.75, up));
  float near = max(dot(ray, CITY_TO_SUN), 0.0);
  sky += vec3(1.0, 0.55, 0.26) * (pow(near, 8.0) * 0.22 + pow(near, 90.0) * 0.4);
  float angle = atan(ray.z, ray.x) + cityParams.x * 0.0000873;
  // Two layers of cloud, stretched along the horizon.
  vec2 p = vec2(angle * 2.0 / 6.2832, ray.y);
  float low = texture2D(cityNoise, p * vec2(1.0, 3.4) + vec2(0.13, 0.31)).b * 0.65 + texture2D(cityNoise, p * vec2(3.0, 11.0)).g * 0.35;
  float high = texture2D(cityNoise, p * vec2(2.0, 2.1) + vec2(0.57, 0.11)).b * 0.5 + texture2D(cityNoise, p * vec2(4.0, 15.0) + ray.y * 2.0).g * 0.5;
  float lowBank = smoothstep(0.5, 0.74, low) * smoothstep(0.035, 0.09, up) * (1.0 - smoothstep(0.17, 0.3, up));
  float highBank = smoothstep(0.55, 0.78, high) * smoothstep(0.16, 0.26, up) * (1.0 - smoothstep(0.42, 0.62, up));
  vec3 warm = mix(vec3(0.66, 0.40, 0.52), vec3(1.06, 0.66, 0.44), pow(near, 2.0) * 0.8 + 0.2 * (1.0 - up * 3.0));
  sky = mix(sky, warm, lowBank * 0.82);
  sky = mix(sky, mix(vec3(0.55, 0.40, 0.60), vec3(1.1, 0.72, 0.52), pow(near, 2.0)), highBank * 0.6);
  sky = mix(sky, vec3(1.35, 1.12, 0.78), smoothstep(0.99976, 0.99984, near) * (1.0 - lowBank * 0.6));
  // Haze low down.
  sky = mix(sky, vec3(0.941, 0.690, 0.541), (1.0 - smoothstep(0.0, 0.035, up)) * 0.7);
  sky += (texture2D(cityNoise, gl_FragCoord.xy / 512.0).r - 0.5) / 160.0;
  color.rgb = sky;
}
`;
