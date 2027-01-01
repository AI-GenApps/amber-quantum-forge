/** Crown cards: the leaf shapes are cut out of each card by the noise. `facadeUv` runs -1 to 1. */
export const LEAF_DIFFUSE = `
float leafCard = step(-5.0, vFacadeUv.x);
baseColor.rgb *= vCityPaint.rgb;
if (leafCard > 0.5) {
  vec2 cut = vFacadeUv * 0.22 + vPositionW.xz * 0.0011 + floor(vPositionW.y) * 0.37;
  float leaf = texture2D(cityNoise, cut).g;
  float small = texture2D(cityNoise, cut * 3.1).g;
  if (leaf * 0.5 + small * 0.75 - dot(vFacadeUv, vFacadeUv) * 0.42 < 0.34) discard;
  baseColor.rgb *= 0.62 + small * 0.75;
}
`;

export const LEAF_END = `
if (leafCard > 0.5) {
  // Sunlight shining through from behind.
  vec3 eye = normalize(vEyePosition.xyz - vPositionW);
  color.rgb += baseColor.rgb * vec3(1.0, 0.72, 0.36) * pow(max(dot(-eye, CITY_TO_SUN), 0.0), 3.0) * 1.1 * citySun;
}
`;
