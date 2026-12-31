// @fullscreen: true
// GENERATED from silk-parts/silk-4.glsl by scripts/hearth-silk-build.mjs. Edit the parts.
// @mobile: true
// @tags: hearth, mosaic, fire, silk, garden
// @name: hearth silk 4
// The garden from above: three dancers whirl around the great fire, their ribbons looping behind them.
#define SILKS 3
#define COLUMNS 40
#define SLACK_SCALE 0.25
uniform vec4 h_view;   // hearth-mosaic: centre x, y and size of the piece of the picture this phone shows
uniform vec2 h_scene;  // hearth-mosaic: half width of the whole picture, 1 when this phone is one tile
uniform float hs_half;  // half width of the picture that has to be filled: the wall's, or a wide screen's
uniform float hs_time;  // shared clock, wrapped
uniform float hs_swell; // this phone's music, about 1 s average: light only, never position
uniform float hs_spark; // this phone's highs: small glints only

float px; // size of one pixel in picture units

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.3; a *= 0.5; }
    return v;
}
float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}
float inside(float d) { return clamp(0.5 - d / px, 0.0, 1.0); }

vec2 picturePosition(vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy - 0.5;
    float scale = max(h_view.z / iResolution.x, h_view.w / iResolution.y) * 1.0;
    px = scale;
    return h_view.xy + uv * iResolution.xy * scale;
}

vec3 finish(vec3 col, vec2 fragCoord) {
    col = col / (1.0 + max(max(col.r, col.g), col.b) * 0.28);
    col = pow(clamp(col, 0.0, 1.0), vec3(0.88));
    return clamp(col + (hash(fragCoord) - 0.5) / 255.0, 0.0, 0.94);
}

const vec3 LAPIS = vec3(0.045, 0.085, 0.30);
const vec3 TEAL = vec3(0.03, 0.34, 0.38);
const vec3 GOLD = vec3(1.0, 0.66, 0.22);
const vec3 EMBER = vec3(0.96, 0.27, 0.06);
const vec3 MOON = vec3(0.80, 0.87, 0.92);

float stars(vec2 p) {
    vec2 q = p * 26.0, id = floor(q);
    float h = hash(id);
    vec2 at = vec2(hash(id + 3.1), hash(id + 8.7)) * 0.7 + 0.15;
    float r = length(fract(q) - at);
    return step(0.86, h) * smoothstep(0.075, 0.0, r) * (0.6 + 0.4 * sin(hs_time * (0.6 + h) + h * 40.0));
}

// Height of a palace roof line at x: a flat wall, onion domes and slim towers.
float dome(float x, float w, float h) {
    float u = abs(x) / w;
    if (u > 1.0) return -9.0;
    float bulb = sqrt(max(0.0, 1.0 - u * u)) * h * 0.72;
    float tip = h * 0.62 * pow(max(0.0, 1.0 - u * 1.5), 2.2);
    return bulb + tip;
}
float skyline(float x) {
    float u = abs(x), y = 0.10;
    y = max(y, 0.16 + dome(u - 0.36, 0.115, 0.17));
    y = max(y, 0.12 + dome(u - 0.62, 0.07, 0.10));
    y = max(y, abs(u - 0.215) < 0.017 ? 0.34 : -9.0);
    y = max(y, 0.34 + dome(u - 0.215, 0.027, 0.05));
    y = max(y, abs(u - 0.77) < 0.02 ? 0.44 : -9.0);
    y = max(y, 0.44 + dome(u - 0.77, 0.032, 0.06));
    y = max(y, 0.20 + dome(u - 0.98, 0.16, 0.22));
    return y;
}

float star8(vec2 p, float r) {
    p = abs(p);
    return min(max(p.x, p.y), (p.x + p.y) * 0.7071) - r;
}

// Pointed arch: distance to the opening. w half width, h height of the straight sides.
float ogee(vec2 p, float w, float h) {
    p.x = abs(p.x);
    float side = p.x - w;
    vec2 q = p - vec2(-w * 0.55, h);
    float head = length(q * vec2(1.0, 0.86)) - w * 1.55;
    float d = p.y < h ? side : head;
    return max(d, -p.y);
}


float flame(vec2 p, float width, float height) {
    float t = hs_time;
    float y = p.y / height;
    float sway = (fbm(vec2(p.x * 3.0 / width * 0.5, p.y * 2.6 - t * 0.95)) - 0.47) * 0.75 * y;
    float x = p.x / width + sway;
    float tongues = fbm(vec2(x * 3.4, p.y * 3.2 - t * 1.5));
    float body = 1.0 - smoothstep(0.0, 1.0, abs(x) * (0.95 + y * 0.9));
    float f = body * 1.5 - y * 1.15 + (tongues - 0.5) * 0.9 - 0.12;
    return clamp(f, 0.0, 1.0) * smoothstep(-0.05, 0.04, y) * smoothstep(1.25, 0.7, y);
}
vec3 fireColor(float f) {
    return EMBER * smoothstep(0.02, 0.5, f) * 0.9 + GOLD * smoothstep(0.25, 0.8, f) * 0.75 + vec3(1.0, 0.9, 0.6) * smoothstep(0.7, 1.1, f) * 0.35;
}

float embers(vec2 p) {
    float sum = 0.0;
    for (int k = 0; k < 2; k++) {
        float s = 9.0 + float(k) * 5.0;
        vec2 q = p * s + vec2(sin(p.y * 3.0 + hs_time * 0.4 + float(k)) * 0.8, -hs_time * (0.9 + float(k) * 0.4));
        vec2 id = floor(q);
        float h = hash(id + float(k) * 31.0);
        vec2 at = vec2(hash(id + 1.7), hash(id + 5.3)) * 0.6 + 0.2;
        sum += step(0.84, h) * smoothstep(0.10, 0.0, length(fract(q) - at));
    }
    return sum;
}

// Light snow: three depths, small and slow, falling past the shared clock.
float snow(vec2 p, float near) {
    float sum = 0.0;
    for (int k = 0; k < 3; k++) {
        float f = float(k), s = mix(13.0, 7.0, near) - f * 2.0;
        vec2 q = p * s + vec2(sin(p.y * 2.2 + hs_time * 0.23 + f * 2.0) * 0.5 + f * 3.7, hs_time * (0.42 + 0.10 * f));
        vec2 id = floor(q);
        float h = hash(id + f * 17.0);
        vec2 at = vec2(hash(id + 2.3), hash(id + 6.1)) * 0.6 + 0.2;
        sum += step(mix(0.74, 0.86, near), h) * smoothstep(0.085, 0.02, length(fract(q) - at)) * (0.55 + 0.45 * h);
    }
    return min(sum, 1.0);
}

// Snow lying on the ground, deeper away from the fire. bare is where it begins to settle.
vec3 snowfield(vec3 col, vec2 p, float bare, vec3 snowLight) {
    float drift = fbm(p * 2.6 + 7.0);
    float lies = smoothstep(bare, bare + 0.55, length(p) + (drift - 0.5) * 0.75);
    float relief = fbm(p * 6.0 + 1.0) - fbm(p * 6.0 + vec2(1.05, 1.05));
    vec3 white = snowLight * (0.80 + 1.5 * relief);
    return mix(col, white, lies * 0.86);
}

// Frost grown in from the upper corners of the whole picture, as on a cold window.
float frost(vec2 p, float halfWidth) {
    vec2 c = vec2(halfWidth - abs(p.x), 1.0 - p.y);
    float away = length(c * vec2(1.0, 0.8)) / min(0.52, halfWidth * 0.62);
    if (away > 1.0) return 0.0;
    float r = length(c), a = atan(c.y, c.x) + 0.35 * (noise(c * 11.0) - 0.5);
    float needles = pow(1.0 - abs(2.0 * noise(vec2(a * 9.0, r * 4.0)) - 1.0), 5.0);
    float barbs = pow(1.0 - abs(2.0 * noise(vec2(a * 14.0 + r * 16.0, r * 26.0)) - 1.0), 4.0);
    return clamp((1.0 - away) * 1.3, 0.0, 1.0) * (0.22 + 0.55 * needles + 0.40 * barbs * needles + 0.18 * barbs);
}

uniform float hs_foldBlur;                  // 1 when the hands move too fast to see a fold
uniform vec4 hs_silk[COLUMNS * SILKS];     // the two edges of the cloth at each column
uniform vec4 hs_cloth[COLUMNS / 2 * SILKS]; // two columns each: distance along, slack width (negative: in front of the dancer)
uniform vec4 hs_silkBox[COLUMNS / 8 * SILKS];

// Transmitted light in back and front layers, plus what the cloth itself glows.
struct Silk { vec3 backGlow; vec3 backPass; vec3 frontGlow; vec3 frontPass; };

#ifndef SLACK_SCALE
#define SLACK_SCALE 1.0
#endif
const float slackScale = SLACK_SCALE;

float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }

vec2 clothAt(int i) { vec4 c = hs_cloth[i / 2]; return i % 2 == 0 ? c.xy : c.zw; }

vec3 bary(vec2 p, vec2 a, vec2 b, vec2 c) {
    float area = cross2(b - a, c - a);
    if (abs(area) < 1e-9) return vec3(-1);
    float u = cross2(b - p, c - p) / area, v = cross2(c - p, a - p) / area;
    return vec3(u, v, 1.0 - u - v);
}

void layer(inout Silk silk, float along, float across, float slack, bool front, float width, float facing, vec3 face, vec3 lining) {
    float gather = 1.0 - smoothstep(0.02 * slackScale, 0.35 * slackScale, slack);
    float drift = sin(along * 2.6 - hs_time * 0.55) * 0.9 + sin(along * 1.1 + hs_time * 0.31) * 1.3;
    float a = across * 15.0 + drift, b = across * 37.0 - drift * 1.6 + along * 1.7;
    // The long free ends trail slowly and keep their folds. Narrow cloth packs its folds so close that a swing across the moon would flash.
    float narrow = 1.0 - smoothstep(0.10 * slackScale, 0.30 * slackScale, slack);
    float blur = max(hs_foldBlur * (1.0 - smoothstep(0.8, 1.5, abs(along))), 0.85 * narrow);
    float fold = sin(a + 0.8 * sin(across * 7.0 + along * 1.9)) * 0.68 * (1.0 - 0.80 * blur) + sin(b) * 0.32 * (1.0 - blur);
    float lit = 0.5 + 0.5 * fold;
    float crease = lit * lit * lit;
    float edgeOn = clamp(slack / max(width, 0.004), 1.0, 5.0);
    float rimAt = min(across, 1.0 - across);
    float hem = smoothstep(0.045, 0.028, rimAt) * (1.0 - gather);
    float soft = smoothstep(0.0, px * 1.5, rimAt * width);
    vec3 dye = facing > 0.0 ? face : lining;
    vec3 deep = dye * dye * 0.55;
    vec3 glow = mix(deep, dye * 1.25, 0.16 + 0.84 * lit * lit) * (0.86 + 0.3 * hs_swell);
    glow += dye * (edgeOn - 1.0) * 0.07 + mix(dye, vec3(1.0, 0.85, 0.55), 0.55) * (hem * 0.45 + crease * crease * crease * (0.30 + 0.45 * hs_spark));
    float density = (0.95 + 0.75 * (1.0 - lit) + 0.5 * gather + 0.8 * hem) * mix(1.0, edgeOn, 0.35);
    float cover = (1.0 - exp(-density)) * soft;
    vec3 pass = 1.0 - cover * (1.0 - dye * 0.35);
    if (front) { silk.frontGlow = silk.frontGlow * pass + glow * cover; silk.frontPass *= pass; }
    else { silk.backGlow = silk.backGlow * pass + glow * cover; silk.backPass *= pass; }
}

// Position inside a cloth cell: x along (0 e .. 1 f), y across. Straight triangles kink the folds; this does not.
vec2 settle(vec2 p, vec2 q, vec4 e, vec4 f) {
    vec2 across0 = e.zw - e.xy, across1 = f.zw - f.xy;
    for (int i = 0; i < 2; i++) {
        vec2 a = mix(e.xy, f.xy, q.x), w = mix(across0, across1, q.x);
        vec2 miss = p - a - w * q.y;
        vec2 dx = f.xy - e.xy + (across1 - across0) * q.y;
        float det = cross2(dx, w);
        if (abs(det) < 1e-7) break;
        q = clamp(q + vec2(cross2(miss, w), cross2(dx, miss)) / det, 0.0, 1.0);
    }
    return q;
}

Silk silkAt(vec2 p, int which, vec3 face, vec3 lining) {
    Silk silk = Silk(vec3(0), vec3(1), vec3(0), vec3(1));
    int first = which * COLUMNS;
    for (int g = 0; g < COLUMNS / 8; g++) {
        vec4 box = hs_silkBox[which * (COLUMNS / 8) + g];
        if (abs(p.x - box.x) > box.z || abs(p.y - box.y) > box.w) continue;
        for (int k = 0; k < 8; k++) {
            int i = first + g * 8 + k;
            if (i + 1 >= first + COLUMNS) break;
            vec4 e = hs_silk[i], f = hs_silk[i + 1];
            vec2 lo = min(min(e.xy, e.zw), min(f.xy, f.zw)), hi = max(max(e.xy, e.zw), max(f.xy, f.zw));
            if (p.x < lo.x || p.y < lo.y || p.x > hi.x || p.y > hi.y) continue;
            vec3 q = bary(p, e.xy, e.zw, f.xy);
            vec3 q2 = bary(p, f.zw, f.xy, e.zw);
            for (int half_ = 0; half_ < 2; half_++) {
                bool hit = half_ == 0 ? min(q.x, min(q.y, q.z)) >= 0.0 : min(q2.x, min(q2.y, q2.z)) > 0.0;
                if (!hit) continue;
                vec2 at = half_ == 0 ? vec2(q.z, q.y) : vec2(1.0 - q2.z, 1.0 - q2.y);
                float facing = half_ == 0 ? cross2(e.zw - e.xy, f.xy - e.xy) : cross2(f.xy - f.zw, e.zw - f.zw);
                at = settle(p, at, e, f);
                vec2 c0 = clothAt(i), c1 = clothAt(i + 1);
                layer(silk, mix(c0.x, c1.x, at.x), at.y, mix(abs(c0.y), abs(c1.y), at.x), c0.y < 0.0, mix(length(e.xy - e.zw), length(f.xy - f.zw), at.x), facing, face, lining);
            }
        }
    }
    return silk;
}

// A dancer seen from above. q: her own frame, turned with her, 1 = arm's reach.
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
}

// Colour and coverage; toLight points at the fire in her frame, s is picture units per arm's reach.
vec4 aboveDancer(vec2 q, vec2 toLight, float s) {
    if (dot(q, q) > 1.7) return vec4(0);
    float pix = px / s;
    float curl = 0.10 * sin(hs_time * 0.9);
    // Right arm sweeps forward, left arm back: the line a turning dancer makes.
    vec2 rs = vec2(0.30, 0.02), re = vec2(0.63, 0.16 + curl), rw = vec2(0.93, 0.08 + curl), rh = vec2(1.10, -0.03 + curl);
    vec2 ls = vec2(-0.30, 0.02), le = vec2(-0.62, -0.13 + curl), lw = vec2(-0.92, -0.08 + curl), lh = vec2(-1.10, 0.04 + curl);
    float arms = min(seg(q, rs, re, 0.120, 0.085), seg(q, ls, le, 0.120, 0.085));
    arms = smin(arms, min(seg(q, re, rw, 0.086, 0.052), seg(q, le, lw, 0.086, 0.052)), 0.05);
    arms = smin(arms, min(seg(q, rw, rh, 0.056, 0.018), seg(q, lw, lh, 0.056, 0.018)), 0.03);
    float shoulders = length(q * vec2(0.62, 1.30) - vec2(0.0, 0.0)) - 0.205;
    float torso = smin(shoulders, arms, 0.10);
    float hair = smin(length((q - vec2(0.0, 0.015)) * vec2(1.08, 0.95)) - 0.150, length(q - vec2(0.0, -0.155)) - 0.075, 0.05);
    float braid = 1e3;
    vec2 a = vec2(0.0, -0.20);
    for (int i = 1; i < 6; i++) {
        float f = float(i);
        vec2 b = vec2(0.055 * f * f * 0.30, -0.20 - 0.075 * f + 0.010 * f * f);
        braid = smin(braid, seg(q, a, b, 0.050 - 0.006 * f, 0.045 - 0.006 * f), 0.02);
        a = b;
    }
    float d = min(torso, min(hair, braid));
    if (d > pix) return vec4(0);
    vec2 n = normalize(toLight + 1e-4);
    float facing = 0.5 + 0.5 * dot(normalize(q + 1e-4), n);
    // Rounded limbs: bright along the top, darker to the edge away from the fire.
    float up = clamp(-torso / 0.085, 0.0, 1.0);
    float form = (0.40 + 0.60 * sqrt(up)) * (0.72 + 0.40 * facing);
    vec3 skin = vec3(0.66, 0.36, 0.19) * form;
    vec3 blouse = vec3(0.90, 0.74, 0.50) * form;
    vec3 bodice = mix(blouse, skin, smoothstep(0.900, 0.915, abs(q.x)));
    bodice *= 1.0 - 0.35 * smoothstep(0.04, 0.0, abs(q.x) - 0.0) * step(q.y, 0.0);
    float neck = abs(length(q * vec2(0.85, 1.0) - vec2(0.0, 0.02)) - 0.205);
    bodice = mix(bodice, GOLD * 0.85, smoothstep(0.020, 0.010, neck));
    float ring = min(min(abs(q.x - 0.86), abs(q.x + 0.86)), min(abs(abs(q.x) - 0.47), abs(abs(q.x) - 0.81)));
    bodice = mix(bodice, GOLD * (0.9 + 0.4 * hs_spark), smoothstep(0.020, 0.012, ring) * step(arms, 0.0));
    bodice = mix(bodice, vec3(0.85, 0.90, 0.95) * form, smoothstep(0.045, 0.035, abs(abs(q.x) - 0.90)) * step(arms, 0.0));
    vec3 col = bodice;
    vec3 dark = vec3(0.030, 0.018, 0.022) + vec3(0.42, 0.20, 0.08) * smoothstep(-0.02, -0.07, min(hair, braid)) * (0.25 + 0.35 * facing);
    col = mix(col, dark, clamp(0.5 - min(hair, braid) / pix, 0.0, 1.0));
    float band = abs(length((q - vec2(0.0, 0.015)) * vec2(1.08, 0.95)) - 0.112);
    col = mix(col, GOLD * (0.95 + 0.3 * hs_spark), smoothstep(0.014, 0.007, band) * step(hair, 0.0));
    col *= 1.0 - 0.55 * smoothstep(-0.022, -0.004, d);
    return vec4(col, clamp(0.5 - d / pix, 0.0, 1.0));
}

uniform vec4 hs_above[3];  // each dancer: x, y, turn, arm's reach

vec3 garden(vec2 p, float light) {
    float r = length(p), a = atan(p.y, p.x);
    // Field of eight-point stars.
    vec2 g = fract(p / 0.16 + 0.5) - 0.5;
    vec2 id = floor(p / 0.16 + 0.5);
    float s = star8(g, 0.30), k = star8(fract(p / 0.16) - 0.5, 0.13);
    vec3 col = mix(vec3(0.030, 0.050, 0.125), vec3(0.035, 0.150, 0.185) * (0.8 + 0.5 * hash(id)), inside(s * 0.16));
    col = mix(col, vec3(0.060, 0.080, 0.24), inside(star8(g, 0.16) * 0.16));
    float lines = smoothstep(0.035, 0.012, abs(s)) + smoothstep(0.03, 0.01, abs(k));
    col = mix(col, vec3(0.24, 0.20, 0.08) * (0.6 + light), 0.75 * min(lines, 1.0));

    // Four channels of water, the old garden plan.
    float ch = min(abs(p.x), abs(p.y));
    float bank = ch - 0.047;
    float along = abs(p.x) < abs(p.y) ? p.y : p.x;
    vec3 water = vec3(0.012, 0.10, 0.17) + vec3(0.10, 0.26, 0.32) * pow(noise(vec2(ch * 40.0, along * 14.0 - hs_time * 0.6)), 3.0);
    water += GOLD * light * 0.8 * pow(noise(vec2(ch * 60.0 + 9.0, abs(along) * 26.0 - hs_time * 1.1)), 4.0);
    col = mix(col, water, inside(bank));
    col = mix(col, vec3(0.42, 0.36, 0.28) * (0.35 + light), smoothstep(0.009, 0.006, abs(bank - 0.006)));

    // The medallion around the fire: rings of petals.
    float R = 0.315;
    if (r < R + 0.02) {
        float p16 = abs(fract(a / 6.28318 * 16.0) - 0.5) * 2.0;
        float p8 = abs(fract(a / 6.28318 * 8.0 + 0.5) - 0.5) * 2.0;
        vec3 med = vec3(0.045, 0.055, 0.17);
        float petal = r - mix(0.215, 0.292, sqrt(1.0 - p16 * p16));
        med = mix(med, vec3(0.022, 0.115, 0.20), inside(petal));
        med = mix(med, vec3(0.62, 0.40, 0.10), smoothstep(0.006, 0.002, abs(petal)));
        float inner = r - mix(0.130, 0.205, sqrt(1.0 - p8 * p8));
        med = mix(med, vec3(0.030, 0.045, 0.16), inside(inner));
        med = mix(med, vec3(0.62, 0.40, 0.10), smoothstep(0.006, 0.002, abs(inner)));
        med = mix(med, vec3(0.62, 0.40, 0.10), smoothstep(0.007, 0.004, abs(r - R + 0.008)));
        col = mix(col, med, inside(r - R));
    }
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float t = hs_time, warmth = 0.85 + 0.35 * hs_swell;
    float r = length(p);
    float light = exp(-r * 1.75) * (0.98 + 0.05 * sin(t * 1.3));
    vec3 col = snowfield(garden(p, light), p, mix(0.62, 0.90, smoothstep(0.7, 1.5, hs_half)), vec3(0.88, 0.70, 0.66));
    vec3 lamp = vec3(0.52, 0.86, 1.15) + vec3(2.3, 1.25, 0.42) * light * warmth;

    // Long shadows run away from the fire.
    float shade = 1.0;
    for (int i = 0; i < 3; i++) {
        vec4 who = hs_above[i];
        float far = length(who.xy);
        vec2 out_ = who.xy / max(far, 1e-3);
        float along = dot(p, out_) - far, across = abs(dot(p, vec2(-out_.y, out_.x)));
        float wide = who.w * 0.92 * (1.0 + max(along, 0.0) / far * 0.9);
        shade *= 1.0 - 0.72 * smoothstep(wide, wide * 0.72, across) * smoothstep(-0.03, 0.04, along) * exp(-max(along, 0.0) * 2.2);
    }
    col *= lamp * shade;

    // Ribbons.
    for (int i = 0; i < 3; i++) {
        vec3 face = i == 0 ? vec3(1.0, 0.47, 0.10) : i == 1 ? vec3(0.06, 0.60, 0.60) : vec3(0.98, 0.72, 0.26);
        vec3 lining = i == 0 ? vec3(0.06, 0.52, 0.54) : i == 1 ? vec3(0.98, 0.68, 0.24) : vec3(0.90, 0.24, 0.06);
        Silk silk = silkAt(p, i, face, lining);
        col = col * silk.backPass + silk.backGlow * (0.72 + 0.8 * light);
    }

    // Skirts and dancers.
    for (int i = 0; i < 3; i++) {
        vec4 who = hs_above[i];
        vec2 q = rot(who.z) * (p - who.xy) / who.w;
        vec2 toFire = rot(who.z) * (-who.xy);
        float rr = length(q);
        if (rr > 1.7) continue;
        float a = atan(q.y, q.x);
        float hem = 0.94 + 0.045 * sin(a * 3.0 + t * 0.6) + 0.024 * sin(a * 5.0 - t * 0.5);
        float u = rr / hem;
        float swirl = a + 1.15 * u;
        float pleat = sin(swirl * 10.0 + 0.8 * sin(swirl * 3.0));
        vec2 tangent = vec2(-sin(swirl), cos(swirl));
        float shine = 0.55 + 0.30 * pleat * dot(tangent, normalize(toFire));
        vec3 base = i == 0 ? vec3(0.07, 0.15, 0.46) : i == 1 ? vec3(0.42, 0.085, 0.03) : vec3(0.03, 0.24, 0.27);
        vec3 cloth = base * (0.55 + 0.85 * shine);
        float petals = abs(fract(swirl / 6.28318 * 8.0) - 0.5) * 2.0;
        float trim = 0.8 * smoothstep(0.030, 0.012, abs(u - mix(0.70, 0.82, sqrt(1.0 - petals * petals))));
        trim = max(trim, smoothstep(0.028, 0.016, abs(u - 0.955)) + 0.7 * smoothstep(0.014, 0.007, abs(u - 0.52)));
        cloth = mix(cloth, vec3(1.0, 0.70, 0.20) * 0.85, min(trim, 1.0));
        float side = 0.5 + 0.5 * dot(q / max(rr, 1e-3), normalize(toFire));
        cloth *= (vec3(0.46, 0.52, 0.56) + vec3(1.35, 0.88, 0.42) * (0.25 + side * 0.75) * (0.35 + 1.1 * light) * warmth);
        cloth *= 0.45 + 0.55 * smoothstep(0.10, 0.55, rr);
        col = mix(col, cloth, clamp(0.5 - (rr - hem) * who.w / px, 0.0, 1.0));
        vec4 her = aboveDancer(q, toFire, who.w);
        col = mix(col, her.rgb * (0.85 + 0.5 * light + 0.15 * hs_swell), her.a);
    }

    // The fire, straight down: tongues turning around a white-gold heart.
    float a = atan(p.y, p.x);
    vec2 d = p / max(r, 1e-3);
    float tongue = fbm(vec2(d * 1.6 + 3.0) + vec2(0.0, 0.0) + vec2(r * 9.0 - t * 1.4, t * 0.35)) * 0.6 + fbm(p * 13.0 + vec2(t * 0.5, -t * 0.7)) * 0.4;
    float fire = clamp((0.175 + 0.02 * hs_swell - r) * 6.0 + (tongue - 0.48) * 2.2, 0.0, 1.0) * smoothstep(0.29, 0.17, r);
    col = col * (1.0 - 0.9 * smoothstep(0.05, 0.6, fire)) + fireColor(fire) * 1.1 * warmth;
    col += vec3(0.8, 0.30, 0.06) * exp(-r * 6.0) * 0.55 * warmth;
    col += (EMBER + GOLD) * embers(p) * smoothstep(0.8, 0.1, r) * (0.5 + 0.6 * hs_spark);
    col += vec3(0.80, 0.88, 0.96) * snow(p + 5.3, 0.4) * 0.42 * smoothstep(0.15, 0.6, r);
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
