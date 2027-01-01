export const FACADE_FUNCTIONS = `
float fPane = 0.0;
float fMirror = 0.3;
vec3 fLamp = vec3(0.0);
vec2 fId = vec2(0.0);
// 1 inside [lo, hi], softened by the pixel's width.
float fBand(float v, float lo, float hi, float blur) {
  return smoothstep(lo - blur, lo + blur, v) * (1.0 - smoothstep(hi - blur, hi + blur, v));
}
// Mortar lines of a running bond, fading out before they can shimmer.
float fBond(vec2 uv, vec2 size, float joint) {
  vec2 b = uv / size;
  b.x += 0.5 * mod(floor(b.y), 2.0);
  vec2 e = (0.5 - abs(fract(b) - 0.5)) * size;
  float w = max(fwidth(uv.x), fwidth(uv.y));
  float line = 1.0 - smoothstep(joint, joint + w, min(e.x, e.y));
  float tone = cityHash(floor(b)) - 0.5;
  float fade = 1.0 - smoothstep(size.y * 0.15, size.y * 0.55, w);
  return 1.0 + (tone * 0.18 - line * 0.25) * fade;
}
`;

/**
 * Windows with depth, frames, ledges and shop fronts, all from metres along and up the wall. The
 * styles keep the numbers `buildings.ts` gives them.
 */
export const FACADE_DIFFUSE = `
if (vFacadeInfo.x > -0.5) {
  float style = floor(vFacadeInfo.x + 0.5);
  float top = vFacadeInfo.y;
  float key = floor(vFacadeInfo.z * 251.0 + 0.5);
  vec3 V = normalize(vEyePosition.xyz - vPositionW);
  vec3 T = vec3(normalW.z, 0.0, -normalW.x);
  vec3 vt = vec3(dot(V, T), V.y, max(dot(V, normalW), 0.12));
  // bay width, floor height, window share across and up
  vec4 grid = vec4(2.4, 3.4, 0.46, 0.58);
  float depth = 0.28;
  if (style == 1.0) grid = vec4(2.8, 3.6, 0.5, 0.62);
  else if (style == 2.0) { grid = vec4(2.0, 3.8, 0.54, 0.74); depth = 0.4; }
  else if (style == 3.0) { grid = vec4(3.2, 3.5, 0.74, 0.58); fMirror = 0.45; }
  else if (style == 4.0) { grid = vec4(4.5, 3.7, 1.02, 0.56); fMirror = 0.55; depth = 0.15; }
  else if (style == 5.0) { grid = vec4(1.6, 4.0, 0.93, 0.78); fMirror = 0.7; depth = 0.07; }
  else if (style == 6.0) { grid = vec4(2.0, 3.9, 0.92, 0.74); fMirror = 0.6; depth = 0.08; }
  else if (style == 7.0) grid = vec4(2.2, 3.4, 0.44, 0.56);
  else if (style == 8.0) { grid = vec4(1.6, 3.9, 0.94, 0.8); fMirror = 0.8; depth = 0.05; }
  else if (style == 9.0) { grid = vec4(3.0, 3.4, 0.4, 0.57); fMirror = 0.4; }
  bool curtain = style == 5.0 || style == 6.0 || style == 8.0;
  bool masonry = style < 2.5 || style == 7.0 || style > 8.5;
  // The same ground floor \`groundFloor\` in buildings.ts works out.
  float shopTop = 4.2 + floor(mod(key + 0.5, 4.0)) * 0.4;
  vec2 uv = vFacadeUv;
  float isShop = step(uv.y, shopTop);
  vec2 org = vec2(0.0, shopTop);
  float lobby = isShop * step(mod(key + 0.5, 7.0), 2.0);
  if (isShop > 0.5) {
    grid = vec4(5.0, shopTop, 0.84, 0.74);
    if (lobby > 0.5) grid = vec4(3.2, shopTop, 0.5, 0.74);
    depth = 0.4; fMirror = 0.25; org.y = 0.0;
  }
  vec2 cell = (uv - org) / grid.xy;
  fId = floor(cell);
  vec2 f = fract(cell);
  vec2 b = fwidth(cell);
  float det = 1.0 - smoothstep(0.22, 0.6, max(b.x, b.y));
  vec2 lo = vec2(0.5 - grid.z * 0.5, 0.5 - grid.w * 0.5);
  vec2 hi = 1.0 - lo;
  // A door in every third shop bay.
  float door = isShop * step(mod(fId.x + key, 3.0), 0.5) * step(abs(f.x - 0.5), 0.17);
  if (isShop > 0.5) { lo.y = mix(0.11, 0.0, door); hi.y = 0.7; }
  float hole = fBand(f.x, lo.x, hi.x, b.x) * fBand(f.y, lo.y, hi.y, b.y);
  hole = mix(grid.z * (hi.y - lo.y), hole, det);
  hole *= step(uv.y, top - 1.3);

  vec3 wall = baseColor.rgb * 0.86;
  wall *= 0.8 + 0.16 * texture2D(cityNoise, uv * 0.11 + key * 0.13).g + 0.18 * texture2D(cityNoise, uv * 0.021).b;
#if CITY_LEVEL > 0
  wall *= 1.0 + 0.08 * texture2D(cityNoise, uv * 0.6).r;
  // Streaks of weather under the sills.
  wall *= 1.0 - 0.1 * smoothstep(0.5, 0.75, texture2D(cityNoise, uv * vec2(0.21, 0.013)).g);
#else
  wall *= 1.02;
#endif
#if CITY_LEVEL > 1
  if (style < 1.5 || style == 7.0) wall *= fBond(uv, vec2(0.46, 0.16), 0.012);
#endif
  if (style == 2.0 || style == 9.0) wall *= mix(1.0, fBond(uv, vec2(1.6, 0.8), 0.015), 0.65);
  if (style == 3.0) wall *= 1.0 - 0.12 * fBand(f.x, -0.02, 0.04, b.x) * det;
  float y = f.y * grid.y;
  if (isShop < 0.5) {
    if (masonry || style == 3.0) {
      // Stone sill with its shadow, and a lintel.
      float across = fBand(f.x, lo.x - 0.035, hi.x + 0.035, b.x) * det * step(uv.y, top - 1.3);
      float sill = lo.y * grid.y;
      wall = mix(wall, vec3(0.86, 0.78, 0.68), across * step(sill - 0.2, y) * step(y, sill));
      wall *= 1.0 - 0.4 * across * step(sill - 0.42, y) * step(y, sill - 0.2);
      float lintel = hi.y * grid.y;
      wall = mix(wall, vec3(0.8, 0.71, 0.62), across * step(lintel, y) * step(y, lintel + 0.24) * 0.8);
    }
    // Piers between the bays of the towers.
    if (style == 2.0) wall *= 1.0 + 0.14 * (1.0 - fBand(f.x, 0.1, 0.9, b.x)) * det;
    if (curtain) {
      // A spandrel panel at each floor and thin fins.
      wall = baseColor.rgb * (0.62 + 0.1 * texture2D(cityNoise, uv * 0.03).b);
      wall *= 1.0 + 0.7 * (1.0 - fBand(f.y, 0.03, 0.97, b.y)) * det;
      wall = mix(wall, baseColor.rgb * 1.15, (1.0 - fBand(f.x, 0.025, 0.975, b.x)) * det);
    }
  }
  if (masonry || style == 3.0) {
    float fromTop = top - uv.y;
    wall *= 1.0 + 0.3 * step(fromTop, 0.7) - 0.42 * step(0.7, fromTop) * step(fromTop, 1.3) * det;
    // The string course over the shops.
    wall *= 1.0 + 0.28 * step(shopTop - 0.12, uv.y) * step(uv.y, shopTop + 0.3) - 0.35 * step(shopTop - 0.4, uv.y) * step(uv.y, shopTop - 0.12);
  }
  if (isShop > 0.5) {
    // A stall riser of dark stone, and a plain painted band for the shop's name.
    float tone = cityHash(vec2(fId.x, key + 7.0));
    vec3 fascia = tone < 0.25 ? vec3(0.36, 0.16, 0.14) : tone < 0.5 ? vec3(0.13, 0.25, 0.28) : tone < 0.75 ? vec3(0.6, 0.47, 0.3) : vec3(0.17, 0.16, 0.22);
    float band = step(0.74, f.y) * step(f.y, 0.875) * fBand(f.x, 0.04, 0.96, b.x);
    wall = mix(wall, fascia, band * (1.0 - lobby));
    // A lobby is faced in pale blocks of stone.
    wall = mix(wall, vec3(0.74, 0.66, 0.57) * fBond(uv, vec2(1.6, 0.75), 0.02), lobby * 0.8);
    wall = mix(wall, wall * 0.55, step(uv.y, 0.55));
  }
  // Grime near the street, and a little less sky low down.
  wall *= mix(0.68, 1.0, smoothstep(0.0, 2.2, uv.y)) * mix(0.88, 1.0, smoothstep(0.0, 40.0, uv.y));

  // Where the eye's ray meets the glass, set back from the wall face.
#if CITY_LEVEL > 0
  vec2 inner = f - (vt.xy / vt.z) * depth / grid.xy;
#else
  vec2 inner = f;
#endif
  vec2 soft = b * 0.7;
  float glass = fBand(inner.x, lo.x, hi.x, soft.x) * fBand(inner.y, lo.y, hi.y, soft.y);
  glass = mix(1.0, glass, det);
  vec2 pane = (inner - lo) / (hi - lo);
  vec2 size = (hi - lo) * grid.xy;
  vec2 edge = (0.5 - abs(pane - 0.5)) * size;
  float frame = step(min(edge.x, edge.y), 0.07);
  // One mullion and one transom; sash windows have the transom in the middle.
  if (!curtain && style != 4.0) {
    float transom = (style < 1.5 || style == 7.0) ? 0.5 : 0.72;
    if (style != 1.0 || isShop > 0.5) frame = max(frame, step(abs(pane.x - 0.5) * size.x, 0.035));
    frame = max(frame, step(abs(pane.y - transom) * size.y, 0.04));
  }
  frame *= det * (1.0 - smoothstep(0.015, 0.07, max(b.x, b.y)));
  vec3 reveal = wall * mix(0.5, 0.9, step(inner.y, lo.y));
  vec3 frameColor = (style < 1.5 || style == 7.0) ? vec3(0.78, 0.72, 0.64) : vec3(0.16, 0.15, 0.17);
  fPane = hole * glass * (1.0 - frame);
  baseColor.rgb = mix(wall, mix(reveal, frameColor, glass * frame), hole);
  baseColor.rgb = mix(baseColor.rgb, vec3(0.06, 0.065, 0.085), fPane);

  // Lit rooms behind the pane.
  float chance = cityHash(fId + vec2(key, key * 3.0));
  float on = step(isShop > 0.5 ? 0.4 : 0.79, chance);
  on = mix(isShop > 0.5 ? 0.5 : 0.16, on, det);
  float strong = cityHash(fId * 1.31 + key);
  float glow = isShop > 0.5 ? 0.38 + 0.3 * strong : (strong > 0.87 ? 1.15 : 0.34 + strong * 0.22);
  vec3 room = vec3(1.0, 0.741, 0.44);
#if CITY_LEVEL > 1
  // The ray carried on into a box: floor, ceiling, side walls and a shelved back wall.
  vec3 rd = vec3(-vt.xy / vt.z, 1.0);
  vec2 rp = clamp(inner, 0.0, 1.0) * grid.xy;
  vec3 dim = vec3(grid.xy, isShop > 0.5 ? 4.0 : 3.0);
  // Never divide by nothing, and keep the sign: the other one would put the wall behind the glass.
  vec2 way = step(0.0, rd.xy) * 2.0 - 1.0;
  rd.xy = way * max(abs(rd.xy), vec2(0.001));
  vec3 tt = vec3(
    (step(0.0, rd.x) * dim.x - rp.x) / rd.x,
    (step(0.0, rd.y) * dim.y - rp.y) / rd.y,
    dim.z);
  float th = min(tt.x, min(tt.y, tt.z));
  vec3 hit = vec3(rp, 0.0) + rd * th;
  float shade = 1.15 - 0.18 * hit.z;
  if (th == tt.y) shade *= rd.y > 0.0 ? 1.3 : 0.4;
  else if (th == tt.x) shade *= 0.75;
  else shade *= 0.6 + 0.45 * step(0.45, cityHash(floor(vec2(hit.x / 0.7, hit.y / 0.9)) + fId));
  room *= mix(0.85, shade, det);
#else
  room *= 0.65 + 0.5 * pane.y;
#endif
  if (cityHash(fId * 1.7 + key) > 0.8) room *= vec3(0.75, 0.95, 1.4);
  if (isShop > 0.5 && lobby < 0.5 && cityHash(vec2(fId.x, key + 3.0)) > 0.35) {
    // Goods stacked in the window, each stack its own height and colour.
    float stack = floor(pane.x * 4.0);
    float pick = cityHash(vec2(stack + fId.x * 7.0, key));
    float goods = step(pane.y, 0.12 + 0.4 * pick) * step(0.2, fract(pane.x * 4.0)) * (1.0 - door);
    vec3 ware = mix(vec3(0.8, 0.42, 0.3), vec3(0.4, 0.6, 0.62), cityHash(vec2(pick, stack)));
    room = mix(room, ware * 0.65, goods * det * 0.75);
  }
  fLamp = room * on * glow;
  // Blinds at different heights.
  float blind = step(0.55, cityHash(fId * 2.3 + key)) * step(1.0 - 0.65 * cityHash(fId * 3.1), pane.y) * (1.0 - isShop) * det;
  baseColor.rgb = mix(baseColor.rgb, vec3(0.52, 0.46, 0.4), blind * fPane * 0.75);
  fLamp *= 1.0 - blind * 0.55;
  // The head and one side of the opening shade the top of the pane.
  float over = step(hi.y - depth * 0.45 / grid.y, inner.y) * det;
  baseColor.rgb *= 1.0 - 0.3 * over * fPane;
}
`;

export const FACADE_END = `
if (vFacadeInfo.x > -0.5 && fPane > 0.01) {
  vec3 eye = normalize(vEyePosition.xyz - vPositionW);
  vec3 tilt = (vec3(cityHash(fId), cityHash(fId + 7.0), cityHash(fId + 3.0)) - 0.5) * 0.06;
  vec3 ray = reflect(-eye, normalize(normalW + tilt));
  float fresnel = mix(0.06, 0.9, pow(1.0 - clamp(dot(eye, normalW), 0.0, 1.0), 4.0));
  fresnel = clamp(fresnel + fMirror * 0.45, 0.0, 0.94);
  vec3 env = cityEnv(ray, 1.0) * mix(vec3(1.0), vColor.rgb * 1.4, fMirror * 0.4);
  color.rgb += fPane * (env * fresnel * 0.9 + fLamp * (1.0 - fresnel * 0.55));
  color.rgb += fPane * citySun * vec3(1.0, 0.7, 0.4) * pow(max(dot(ray, CITY_TO_SUN), 0.0), 60.0) * 1.8 * fMirror;
}
`;
