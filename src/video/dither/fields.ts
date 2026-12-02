const FALL =  `
float fall(float a, float b, float x) {
  return 1.0 - smoothstep(a, b, x);
}
`;

export const RINGS =  `
${FALL}
float ringSource(vec2 p, vec2 c, float t, float seed) {
  vec2 d = p - c;
  d.x *= 0.8;
  float r = length(d);
  float angle = atan(d.y, d.x);
  float wobble = 0.012 * snoise(vec2(angle * 2.5 + seed, t * 0.3 + seed));
  float rr = r + wobble;
  float bands = 0.5 + 0.5 * cos(rr * 52.0 - t * 2.8);
  bands = smoothstep(0.25, 0.95, bands);
  float glow = exp(-rr * 4.2);
  float reach = fall(ringsReach - 0.16, ringsReach, rr);
  return (bands * 0.8 + 0.2) * glow * 1.45 * reach;
}

float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float top = ringSource(p, vec2(0.0, 1.04), t, 0.0) * ringsTop;
  float bottom = ringSource(p, vec2(0.0, -0.04), t, 7.3) * ringsBottom;
  float tone = max(top, bottom);
  tone = max(tone - 0.05, 0.0) * 1.06;
  return clamp(tone * intro, 0.0, 1.0);
}
`;

export const BLOBS =  `
float blob(vec2 p, vec2 c, float size, float t, float seed) {
  vec2 q = p - c;
  float n = fbm(q * 1.6 + vec2(t * 0.11 + seed, -t * 0.08));
  float ang = atan(q.y, q.x);
  float lobes = 0.18 * sin(ang * 3.0 + t * 0.4 + seed);
  float d = length(q * vec2(1.0, 1.35)) / (size * (0.75 + 0.6 * n + lobes));
  return exp(-d * d * 2.2);
}

float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 a = vec2(blobA.x * aspect, blobA.y) + 0.05 * vec2(sin(t * 0.3), cos(t * 0.25));
  vec2 b = vec2(blobB.x * aspect, blobB.y) + 0.05 * vec2(cos(t * 0.27), sin(t * 0.33));
  float tone = max(blob(p, a, blobSize, t, 0.0), blob(p, b, blobSize * 0.9, t, 5.0));
  float shimmer = 0.06 * snoise(p * 5.0 + t * 0.2);
  return clamp((tone + shimmer * tone) * intro, 0.0, 1.0);
}
`;

export const CONTOURS =  `
${FALL}
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y) * 2.4;
  float h = fbm(p + vec2(t * 0.04, t * 0.025));
  float lines = fract(h * 9.0 - t * 0.12);
  float line = smoothstep(0.0, 0.08, lines) * fall(0.08, 0.24, lines);
  float height = smoothstep(0.35, 0.8, h);
  float edge = smoothstep(contourClear, contourClear + 0.18, abs(uv.y - contourCentre));
  float tone = (line * (0.45 + 0.55 * height) + height * 0.12) * edge;
  return clamp(tone * intro, 0.0, 1.0);
}
`;

export const HORIZON =  `
${FALL}
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  float horizon = 0.36;
  float tone = 0.0;
  if (uv.y < horizon) {
    float depth = horizon - uv.y;
    float z = 1.0 / depth;
    float x = (uv.x - 0.5) * aspect * z * 3.0;
    float gx = abs(fract(x) - 0.5);
    float wx = 0.02 * z * 3.0 * aspect;
    float gz = abs(fract(z * 0.8 - t * 1.4) - 0.5);
    float wz = 0.006 / (depth * depth) * 0.8;
    float grid = max(fall(wx * 0.5, wx, gx), fall(wz * 0.5, wz, gz));
    float fade = smoothstep(0.0, 0.2, depth);
    tone = grid * fade * 0.9 + (1.0 - fade) * 0.55;
  } else {
    float sky = uv.y - horizon;
    vec2 q = vec2((uv.x - 0.5) * aspect, sky - 0.1);
    float disc = fall(0.12, 0.13, length(q));
    float stripe = step(0.45 - 0.35 * fall(-0.02, 0.1, sky), fract(sky * 30.0 + t * 0.5));
    float cut = sky > 0.1 ? 1.0 : stripe;
    tone = disc * cut * (0.5 + sky * 2.5);
    tone += exp(-sky * 22.0) * 0.45;
  }
  return clamp(tone * intro, 0.0, 1.0);
}
`;

export const RISE =  `
${FALL}
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float n = fbm(p * 2.2 + vec2(0.0, -t * 0.18));
  float reach = riseHeight + 0.12 * snoise(vec2(p.x * 1.5, t * 0.2));
  float body = fall(reach - 0.35, reach, uv.y);
  float tone = body * (0.35 + 0.75 * n);
  return clamp(tone * intro, 0.0, 1.0);
}
`;
