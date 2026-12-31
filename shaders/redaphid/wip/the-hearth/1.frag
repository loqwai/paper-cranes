#version 300 es
// @fullscreen: true
// @mobile: true
// @tags: hearth, mosaic, dance, fire
// The Hearth: a fire in a moonlit palace courtyard, danced around, and drawn by several phones at once.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/1&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-dance&controller=hearth-ears
//
// Position and motion come only from the shared clock (h_time, h_scroll, hs_*, h_scarf). On tiles, sound changes light only.
precision highp float;

#define DANCERS 3
#define RIBBON 12
#define hs_spark h_air                  // names the shared body and weather code use
#define hs_time h_hour

uniform vec3 iResolution;
uniform vec4 h_view;                    // centre x, centre y, width, height of what this phone shows
uniform vec2 h_scene;                   // half width of the whole picture, 1 when this phone is one tile
uniform vec4 h_scroll;                  // wrapped clocks: fire, slow, slower, seconds
uniform vec4 h_cast[DANCERS];           // back to front: size, which dancer, where their feet are
uniform vec4 h_scarf[RIBBON * (DANCERS + 1)]; // x, y, half width, how far it is turned towards us
uniform vec4 h_scarfBox[DANCERS + 1];
uniform vec4 h_blur;                    // per dancer, back to front: 1 when turning too fast to see a pleat
uniform float h_behind;                 // how many dancers, counted from the back, are behind the fire
uniform float h_heat, h_swell, h_beat, h_air, h_hour, h_tension;
// A build turns the courtyard cold so the drop can warm it. Phones hear builds differently, so tiles do not.
#define ALONE (1.0 - h_scene.y)
#define TENSE (h_tension * ALONE)
#define HEAT (h_heat * (1.0 - 0.55 * TENSE))

out vec4 fragColor;

const float GROUND = -0.46;
const float POOL = -0.735;
const vec2 HEARTH = vec2(0.0, -0.43);
#define WIDE smoothstep(0.7, 1.5, h_scene.x)   // 0 on a wall of phones, 1 on a landscape projector
#define MOON (vec2(0.205, 0.665) + vec2(0.30, -0.055) * WIDE)

const vec3 TEAL = vec3(0.03, 0.27, 0.31);
const vec3 MOONLIGHT = vec3(0.68, 0.82, 1.0);
const vec3 GOLD = vec3(1.0, 0.66, 0.22);
const vec3 EMBER = vec3(1.0, 0.33, 0.05);

float gPx;                              // scene units per pixel

float hash(vec2 p) {
    p = fract(mod(p, 256.0) * vec2(0.1031, 0.1130));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x * 43.17);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}
float inside(float d) { return clamp(0.5 - d / gPx, 0.0, 1.0); }
float ink(float d) { return clamp(0.5 - d / gPx, 0.0, 1.0); }
float soft(float d, float w) { return smoothstep(w, 0.0, d); }

// ---------------------------------------------------------------- courtyard

float star8(vec2 p, float r) {
    vec2 a = abs(p);
    return min(max(a.x, a.y), (a.x + a.y) * 0.7071) - r;
}
// A pointed arch, w half wide, springing at y 0 and h tall above it.
float archway(vec2 p, float w, float h) {
    float c = (h * h - w * w) / (2.0 * w);
    float x = abs(p.x);
    return p.y < 0.0 ? x - w : length(vec2(x + c, p.y)) - (w + c);
}
// Onion dome standing on y 0.
float dome(vec2 p, float r) {
    float y = p.y / r;
    float w = y < 0.0 ? 0.86 : y < 0.75 ? 0.86 + 0.17 * sin(y / 0.75 * 3.1416) : 0.86 * pow(max(0.0, 1.0 - (y - 0.75) / 1.05), 0.62);
    if (y > 1.72) w = 0.022 + 0.05 * smoothstep(0.06, 0.0, abs(y - 2.0));
    if (y > 2.25) return max(p.y - 2.25 * r, abs(p.x) - 0.02 * r);
    return (abs(p.x) - w * r) * 0.75;
}
float minaret(vec2 p, float h) {
    float w = 0.017 - 0.006 * clamp(p.y / h, 0.0, 1.0);
    float d = max(abs(p.x) - w, p.y - h);
    d = min(d, max(abs(p.x) - 0.026, abs(p.y - h * 0.8) - 0.008));
    return min(d, dome(p - vec2(0, h), 0.02));
}

vec3 sky(vec2 p) {
    vec3 col = mix(vec3(0.07, 0.27, 0.42), vec3(0.045, 0.095, 0.32), smoothstep(-0.1, 0.55, p.y));
    col = mix(col, vec3(0.018, 0.034, 0.145), smoothstep(0.4, 1.05, p.y));
    float m = length(p - MOON);
    float haze = noise(p * vec2(3.0, 9.0) + vec2(h_scroll.z, 0.0)) * noise(p * vec2(6.0, 15.0) - vec2(h_scroll.z, 0.0));
    col += MOONLIGHT * (0.12 * exp(-m * 5.0) + 0.16 * exp(-m * 16.0));
    col += MOONLIGHT * haze * (0.03 + 0.2 * exp(-m * 4.5));

    vec2 g = p * 34.0, id = floor(g);
    float h = hash(id + 7.0);
    vec2 at = fract(g) - 0.5 - 0.6 * (vec2(hash(id + 31.0), hash(id + 57.0)) - 0.5);
    float twinkle = 0.65 + 0.35 * sin(h_scroll.w * floor(1.0 + 3.0 * h) + h * 40.0);
    col += MOONLIGHT * step(0.72, h) * twinkle * smoothstep(0.10, 0.0, length(at)) * (h - 0.6) * 2.2 * smoothstep(0.1, 0.3, m - 0.05 * WIDE);

    float disc = length(p - MOON) - 0.082 - 0.058 * WIDE;
    if (disc > gPx) return col;
    vec2 face = (p - MOON) * (1.0 - 0.41 * WIDE);
    float seas = noise(face * 26.0) * 0.5 + noise(face * 52.0) * 0.25;
    col = mix(col, vec3(0.93, 0.95, 0.90) * (0.93 - 0.32 * smoothstep(0.35, 0.65, seas)), ink(disc));
    return col;
}

vec3 palace(vec2 p, vec3 col, float glow) {
    float x = p.x;
    float d = dome(p - vec2(-0.13, 0.14), 0.125);
    d = min(d, max(abs(x + 0.13) - 0.135, p.y - 0.15));
    d = min(d, dome(p - vec2(-0.315, 0.10), 0.062));
    d = min(d, dome(p - vec2(0.075, 0.09), 0.066));
    d = min(d, dome(p - vec2(0.32, 0.12), 0.078));
    d = min(d, max(abs(x) - 0.41, p.y - 0.10));
    d = min(d, minaret(p - vec2(-0.41, 0.0), 0.44));
    d = min(d, minaret(p - vec2(0.18, 0.0), 0.40));
    d = min(d, minaret(p - vec2(0.425, 0.0), 0.36));
    if (h_scene.x > 0.6) {
        vec2 q = vec2(abs(x) - 0.75, p.y);
        d = min(d, dome(q - vec2(0.0, 0.12), 0.10));
        d = min(d, dome(q - vec2(0.42, 0.10), 0.14));
        d = min(d, minaret(q - vec2(0.2, 0.0), 0.5));
        d = min(d, p.y - 0.08);
    }
    float a = ink(d);
    if (a <= 0.0) return col;
    vec3 stone = mix(vec3(0.045, 0.110, 0.215), vec3(0.018, 0.042, 0.135), smoothstep(0.0, 0.45, p.y));
    stone += vec3(0.20, 0.30, 0.42) * soft(-d, 0.010) * 0.55;
    stone += EMBER * glow * 0.10;
    vec2 w = vec2(abs(fract(x * 17.0) - 0.5) / 17.0, p.y - 0.055);
    float lit = step(0.45, hash(vec2(floor(x * 17.0), 3.0)));
    stone += GOLD * lit * soft(max(archway(w, 0.0075, 0.016), -w.y - 0.02), 0.004) * 0.75;
    return mix(col, stone, a);
}

vec3 arcade(vec2 p, vec3 col, float glow) {
    float top = 0.012 + 0.018 * step(0.5, fract(p.x * 21.0));
    float a = ink(p.y - top);
    if (a <= 0.0) return col;
    float bay = 0.1555, i = floor(p.x / bay + 0.5);
    vec2 q = vec2(p.x - i * bay, p.y);
    vec3 wall = mix(vec3(0.095, 0.105, 0.165), vec3(0.060, 0.085, 0.175), smoothstep(-0.4, 0.0, p.y));
    float firelight = glow * (0.85 + 0.15 * noise(p * 60.0));
    wall += (EMBER * 0.42 + GOLD * 0.24) * firelight;

    vec2 t = vec2(fract(p.x * 32.15 + 0.5) - 0.5, (p.y + 0.035) * 32.15);
    float frieze = step(abs(p.y + 0.035), 0.017);
    wall += (TEAL * 0.30 + GOLD * glow * 0.35) * frieze * smoothstep(0.07, 0.0, abs(star8(t, 0.30)));
    wall += GOLD * glow * 0.4 * soft(abs(abs(p.y + 0.035) - 0.020), 0.0025);

    float d = archway(q - vec2(0, -0.215), 0.052, 0.088);
    float rim = soft(abs(d - 0.008), 0.0035);
    wall += (GOLD * 0.35 * glow + MOONLIGHT * 0.02) * rim;
    float deep = ink(d);
    vec3 within = mix(vec3(0.012, 0.026, 0.062), vec3(0.05, 0.09, 0.13), smoothstep(-0.46, -0.13, p.y));
    float lamp = length((q - vec2(0.0, -0.215)) * vec2(1.0, 0.8));
    within += GOLD * (0.38 * exp(-lamp * 26.0) + 0.8 * soft(lamp, 0.0065)) * (0.75 + 0.5 * HEAT);
    vec2 l = q * 90.0;
    float lattice = min(abs(fract(l.x + l.y) - 0.5), abs(fract(l.x - l.y) - 0.5));
    within += TEAL * 0.22 * step(-0.215, p.y) * smoothstep(0.12, 0.0, lattice);
    wall = mix(wall, within, deep);
    return mix(col, wall, a);
}

vec3 court(vec2 p, vec3 col, float glow) {
    float a = ink(p.y - GROUND);
    if (a <= 0.0) return col;
    float z = 0.20 / (GROUND - p.y + 0.12);
    vec2 f = vec2(p.x * z * 5.2, z * 7.5);
    vec2 c = fract(f) - 0.5;
    float line = smoothstep(0.10, 0.0, abs(star8(c, 0.32)));
    float inner = smoothstep(0.02, -0.02, star8(c, 0.32));
    float far = smoothstep(1.75, 0.7, z);
    float near = exp(-length((p - HEARTH - vec2(0, -0.05)) * vec2(1.0, 2.2)) * 3.6);
    vec3 floorCol = mix(vec3(0.045, 0.075, 0.150), vec3(0.030, 0.130, 0.170), inner * far);
    floorCol += (EMBER * 0.40 + GOLD * 0.22) * near * (0.45 + 0.9 * HEAT) * (0.72 + 0.28 * inner * far);
    floorCol += GOLD * line * far * (0.05 + near * 0.35);
    return mix(col, floorCol, a);
}

// ---------------------------------------------------------------- fire

// x: how much flame, y: how hot it is there
vec2 flame(vec2 p) {
    vec2 q = p - HEARTH;
    q.x /= 1.0 + 0.55 * WIDE;
    // The fire crosses from phone to phone, so on a tile its height may not follow that phone's own ears.
    float tall = 0.86 + (h_scene.y > 0.5 ? 0.12 : 0.22 * HEAT + 0.24 * h_swell - 0.50 * TENSE);
    float y = q.y / tall;
    if (y < -0.03 || y > 1.15 || abs(q.x) > 0.42) return vec2(0);
    float w = 0.265 * pow(max(0.0, 1.0 - y), 0.72) * smoothstep(-0.10, 0.12, y);
    float thin = 1.1 * smoothstep(0.55, 1.12, y), wild = 0.9 + 2.1 * y;
    // Leave early where even the liveliest noise could not light a flame.
    float closest = max(0.0, abs(q.x) - 0.075 * abs(y) - 0.05 * (0.25 + abs(y)));
    if ((1.0 - closest / max(w, 0.02) - thin) * 1.15 + 0.48 * wild <= 0.0) return vec2(0);
    float s = h_scroll.x;
    float bend = (noise(vec2(3.0, q.y * 3.2 - s)) - 0.5) * 0.15 * y;
    float curl = noise(vec2(q.x * 7.0 + 11.0, q.y * 5.0 - s)) - 0.5;
    vec2 u = vec2(q.x + bend + curl * 0.10 * (0.25 + y), q.y);
    float lick = noise(vec2(u.x * 11.0, u.y * 4.0 - s));
    lick += 0.5 * noise(vec2(u.x * 23.0 + 5.0, u.y * 8.0 - s * 2.0));
    lick += 0.14 * noise(vec2(u.x * 46.0, u.y * 16.0 - s * 4.0));
    lick /= 1.64;
    float body = 1.0 - abs(u.x) / max(w, 0.02) - thin;
    float f = body * 1.15 + (lick - 0.52) * wild;
    if (f <= 0.0) return vec2(0);
    float tongues = noise(vec2(u.x * 17.0 + 40.0, u.y * 6.0 - s * 1.0)) - noise(vec2(u.x * 31.0, u.y * 9.0 - s * 2.0));
    return vec2(smoothstep(0.0, 0.34, f) * smoothstep(1.04, 0.88, y), clamp(f * 0.72 - y * 0.42 + 0.16 + 0.34 * tongues, 0.0, 1.0));
}
vec3 fireColour(float h) {
    vec3 c = mix(vec3(0.74, 0.19, 0.025), vec3(0.99, 0.35, 0.05), smoothstep(0.0, 0.30, h));
    c = mix(c, vec3(1.0, 0.62, 0.16), smoothstep(0.26, 0.62, h));
    return mix(c, vec3(1.0, 0.84, 0.47), smoothstep(0.6, 1.0, h));
}

vec3 brazier(vec2 p, vec3 col) {
    vec2 q = p - HEARTH;
    q.x /= 1.0 + 0.55 * WIDE;
    float bowl = max(length(q * vec2(1.0, 2.3) - vec2(0, 0.02)) - 0.235, q.y - 0.012);
    float d = max(bowl, -q.y - 0.075);
    vec3 brass = vec3(0.10, 0.055, 0.025) + GOLD * 0.75 * soft(abs(q.y - 0.004), 0.009) * step(bowl, 0.0);
    vec2 t = vec2(fract(q.x * 24.0) - 0.5, (q.y + 0.036) * 24.0);
    brass += GOLD * 0.35 * smoothstep(0.09, 0.0, abs(star8(t, 0.28))) * step(abs(t.y), 0.5);
    brass += GOLD * 0.22 * soft(-d, 0.006);
    return mix(col, brass, ink(d));
}

vec3 embers(vec2 p) {
    vec3 sum = vec3(0);
    for (float i = 0.0; i < 3.0; i++) {
        float size = 7.0 + 4.0 * i;
        vec2 g = p * size;
        g.x += 0.35 * sin(p.y * 6.0 + h_scroll.w * 0.5 + i * 2.0);
        g.y -= h_scroll.y * (1.0 + i);
        vec2 id = floor(g);
        float h = hash(id + 91.0 * i);
        if (h < 0.66) continue;
        vec2 at = fract(g) - 0.5 - 0.6 * (vec2(hash(id + 13.0), hash(id + 29.0)) - 0.5);
        float life = exp(-abs(p.x) * 3.2) * smoothstep(-0.45, -0.1, p.y) * smoothstep(1.0, 0.1, p.y);
        float d = length(at) / size;
        sum += mix(EMBER, GOLD, h) * life * (soft(d, 0.0045) * 1.3 + 0.10 * exp(-d * 130.0)) * (0.7 + 0.6 * h_air);
    }
    return sum;
}

// ---------------------------------------------------------------- dancers

// The series' shared figure, from hearth-silk: silk-parts/dancer.glsl. Change it there.
const int NODES = 42;
const int ROWS = 9;
uniform vec4 hs_node[NODES * DANCERS];   // x, y, radius, joint: 0 start, 1 skin or hair, 2 sleeve, 3 sleeve end, 4 coat
uniform vec4 hs_skirt[ROWS * DANCERS];   // x, y, half width, turn
uniform vec4 hs_box[DANCERS];            // centre and half size of everything the dancer covers

uniform vec4 h_part[4 * DANCERS];        // corners of the torso, head, right arm and left arm, with room to blend

float cuffAt; // how far inside the open end of a sleeve, in dancer units

// Distances to skin and hair, to the sleeves and to the coat.
vec3 bodyParts(vec2 p, int who, float size) {
    vec3 d = vec3(1e3);
    vec4 a = vec4(0);
    cuffAt = 1.0;
    for (int part = 0; part < 4; part++) {
      vec4 box = h_part[who * 4 + part];
      // An empty box means an older hearth-dance from the phone's cache, which sends none: measure every part.
      if (box.z > box.x && (p.x < box.x || p.y < box.y || p.x > box.z || p.y > box.w)) continue;
      int from = part == 0 ? 0 : part == 1 ? 15 : part == 2 ? 22 : 32;
      int to = part == 0 ? 15 : part == 1 ? 22 : part == 2 ? 32 : NODES;
      for (int i = from; i < to; i++) {
        vec4 b = hs_node[who * NODES + i];
        if (b.w > 0.5) {
            vec2 pa = p - a.xy, ba = b.xy - a.xy;
            float l2 = max(dot(ba, ba), 1e-7);
            float h = clamp(dot(pa, ba) / l2, 0.0, 1.0);
            float r = mix(a.z, b.z, h);
            float e = length(pa - ba * h) - r;
            float k = min(0.022 * size, r * 0.7);
            if (b.w > 3.5) d.z = smin(d.z, e, k);
            else if (b.w > 1.5) {
                if (b.w > 2.5) {
                    float past = dot(pa - ba, ba) / sqrt(l2);
                    if (e < 0.0 && past < 0.0) cuffAt = min(cuffAt, -past / size);
                    e = max(e, past);
                }
                d.y = smin(d.y, e, k);
            } else d.x = smin(d.x, e, k);
        }
        a = b;
      }
    }
    return d;
}
float bodyDist(vec2 p, int who, float size) {
    vec3 d = bodyParts(p, who, size);
    return smin(d.x, smin(d.y, d.z, 0.02 * size), 0.006 * size);
}

// Distance, position across (-1..1), position down (0 waist .. 1 hem), turn of the cloth there.
vec4 skirtAt(vec2 p, int who, float size) {
    vec4 top = hs_skirt[who * ROWS], hem = hs_skirt[who * ROWS + ROWS - 1];
    float v = (top.y - p.y) / (top.y - hem.y);
    float s = clamp(v, 0.0, 1.0) * float(ROWS - 1);
    int i = min(int(s), ROWS - 2);
    int o = who * ROWS;
    vec4 r0 = hs_skirt[o + max(i - 1, 0)], r1 = hs_skirt[o + i], r2 = hs_skirt[o + i + 1], r3 = hs_skirt[o + min(i + 2, ROWS - 1)];
    float f = s - float(i);
    vec4 r = 0.5 * (2.0 * r1 + (r2 - r0) * f + (2.0 * r0 - 5.0 * r1 + 4.0 * r2 - r3) * f * f + (3.0 * r1 - r0 - 3.0 * r2 + r3) * f * f * f);
    float u = (p.x - r.x) / r.z;
    float around = asin(clamp(u, -1.0, 1.0));
    float wave = sin((around + r.w) * 6.0) * 0.022 + sin((around + r.w) * 3.0 + 1.0) * 0.014;
    float bottom = hem.y - (0.055 * sqrt(max(0.0, 1.0 - u * u)) + wave) * size;
    float d = max((abs(p.x - r.x) - r.z * (1.0 + 0.02 * sin(v * 9.0 + r.w))) * 0.9, max(p.y - top.y, bottom - p.y));
    return vec4(d, u, v, r.w);
}

struct Dress { vec3 ink; vec3 coat; vec3 sleeve; vec3 cloth; vec3 pleat; vec3 lit; vec3 sash; vec3 rimLow; vec3 rimHigh; float rimFrom; float rimTo; };

const vec3 FUR = vec3(0.80, 0.88, 0.94);

// One dancer against the light: colour and coverage.
float pleatBlur = 0.0;                  // lit pleats sweeping past in a fast turn would flash, so they blur
vec4 dancer(vec2 p, int who, float S, Dress dress) {
    vec4 box = hs_box[who];
    if (abs(p.x - box.x) > box.z || abs(p.y - box.y) > box.w) return vec4(0);
    vec3 parts = bodyParts(p, who, S);
    float cuff = cuffAt;
    vec4 cloth = skirtAt(p, who, S);
    float body = smin(parts.x, smin(parts.y, parts.z, 0.02 * S), 0.006 * S);
    float figure = smin(body, cloth.x, 0.02 * S);

    // The coat: collar, a line of gold down the front, folds towards the waist.
    int o = who * NODES;
    vec2 neck = hs_node[o + 12].xy, waist = 0.5 * (hs_node[o + 2].xy + hs_node[o + 6].xy);
    vec2 down = waist - neck;
    float tall = max(length(down), 1e-4);
    down /= tall;
    vec2 q = vec2(dot(p - neck, vec2(-down.y, down.x)), dot(p - neck, down)) / S;
    float v = q.y * S / tall;
    float round_ = clamp(-parts.z / (0.075 * S), 0.0, 1.0);
    vec3 coat = dress.coat * (0.55 + 0.75 * sqrt(round_)) * (0.86 + 0.22 * sin(q.x * 95.0 * (1.2 - 0.5 * v)));
    float collar = abs(length(q * vec2(1.0, 1.25) - vec2(0.0, -0.045)) - 0.088);
    float gold = smoothstep(0.0085, 0.0055, collar);
    gold = max(gold, smoothstep(0.0055, 0.0035, abs(abs(q.x) - 0.013)) * step(0.055, q.y));
    gold = max(gold, 0.9 * smoothstep(0.0085, 0.006, abs(q.x) + abs(mod(q.y, 0.034) - 0.017)) * step(0.075, q.y));
    coat = mix(coat, GOLD * 0.8, gold);

    vec3 sleeve = dress.sleeve * (0.50 + 0.80 * sqrt(clamp(-parts.y / (0.045 * S), 0.0, 1.0)));
    sleeve = mix(sleeve, GOLD * 0.8, smoothstep(0.006, 0.004, abs(cuff - 0.040)));
    sleeve = mix(sleeve, FUR * (0.72 + 0.2 * noise(p / S * 160.0)), smoothstep(0.027, 0.023, cuff));

    vec3 her = dress.ink;
    vec2 skull = hs_node[o + 15].xy, up = normalize(skull - hs_node[o + 16].xy + 1e-5);
    float brow = dot(p - skull, up) / S - 0.030;
    her = mix(her, GOLD * (0.75 + 0.35 * hs_spark), smoothstep(0.0065, 0.0045, abs(brow)) * smoothstep(0.115, 0.105, length(p - skull) / S));
    her = mix(her, coat, inside(max(parts.z, -0.0)));
    her = mix(her, sleeve, inside(parts.y));

    float around = asin(clamp(cloth.y, -1.0, 1.0)) + cloth.w;
    float pleat = pow(0.5 + 0.5 * sin(around * 11.0 + sin(cloth.z * 3.0 + cloth.w) * 0.9), 2.0);
    pleat = mix(pleat, 0.375, pleatBlur);
    float sheer = smoothstep(0.35, 1.0, cloth.z);
    vec3 skirt = mix(dress.cloth + dress.pleat * pleat * (0.35 + 0.65 * cloth.z), dress.lit, sheer * (0.12 + 0.55 * pleat) * (1.0 - 0.45 * abs(cloth.y)));
    float star = abs(sin(around * 9.0)) * 0.030 + abs(cloth.z - 0.845);
    skirt = mix(skirt, GOLD * 0.8, max(0.8 * smoothstep(0.030, 0.024, star), smoothstep(0.009, 0.005, abs(abs(cloth.z - 0.845) - 0.045))));
    skirt = mix(skirt, FUR * (0.80 + 0.12 * noise(vec2(around * 26.0, cloth.z * 60.0))) * (0.75 + 0.25 * pleat), smoothstep(0.950, 0.962, cloth.z));
    her = mix(her, skirt, inside(cloth.x) * smoothstep(0.02, 0.05, cloth.z));
    float sash = inside(cloth.x) * smoothstep(0.045, 0.052, cloth.z) * smoothstep(0.150, 0.143, cloth.z);
    vec3 band = dress.sash * (0.8 + 0.3 * sin(cloth.z * 150.0 + around * 2.0));
    band = mix(band, GOLD * 0.85, smoothstep(0.010, 0.006, abs(abs(cloth.z - 0.0975) - 0.043)));
    her = mix(her, band, sash);
    her += mix(dress.rimLow, dress.rimHigh, smoothstep(dress.rimFrom, dress.rimTo, p.y)) * smoothstep(-0.0085 * S, -0.001, figure) * 0.8;
    return vec4(her, inside(figure));
}

Dress dressOf(float who) {
    float warm = 0.8 + 0.4 * HEAT;
    vec3 low = GOLD * warm, high = mix(GOLD, MOONLIGHT, 0.55) * 0.8;
    if (who < 0.5) return Dress(vec3(0.034, 0.026, 0.044), vec3(0.020, 0.150, 0.170), vec3(0.030, 0.215, 0.235), vec3(0.012, 0.075, 0.095), vec3(0.02, 0.17, 0.18),
        vec3(0.90, 0.40, 0.09), vec3(0.62, 0.17, 0.04), low, high, -0.2, 0.3);
    if (who < 1.5) return Dress(vec3(0.034, 0.026, 0.050), vec3(0.045, 0.110, 0.30), vec3(0.065, 0.155, 0.40), vec3(0.022, 0.045, 0.16), vec3(0.04, 0.12, 0.30),
        vec3(0.80, 0.36, 0.10), vec3(0.72, 0.42, 0.10), low, high, -0.2, 0.3);
    return Dress(vec3(0.036, 0.024, 0.034), vec3(0.260, 0.062, 0.022), vec3(0.420, 0.290, 0.150), vec3(0.120, 0.030, 0.018), vec3(0.25, 0.07, 0.02),
        vec3(1.00, 0.45, 0.10), vec3(0.05, 0.30, 0.33), low, high, -0.2, 0.3);
}
vec3 silkOf(float who) {
    return who < 0.5 ? vec3(0.62, 0.80, 0.98) : who < 1.5 ? vec3(0.20, 0.62, 0.80) : vec3(0.98, 0.42, 0.09);
}

vec3 scarf(vec2 p, vec3 col, int which, float who, vec3 backlight) {
    vec4 box = h_scarfBox[which];
    if (p.x < box.x || p.y < box.y || p.x > box.z || p.y > box.w) return col;
    vec3 silk = silkOf(who);
    float best = 1e3, along = 0.0, twist = 1.0;
    vec2 across = vec2(0);
    for (int i = 0; i < RIBBON - 1; i++) {
        vec4 a = h_scarf[which * RIBBON + i], b = h_scarf[which * RIBBON + i + 1];
        vec2 ab = b.xy - a.xy, ap = p - a.xy;
        float h = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0);
        vec2 q = ap - ab * h;
        float r = max(mix(a.z, b.z, h), 1e-5), d = length(q) - r;
        if (d < best) {
            best = d;
            along = (float(i) + h) / float(RIBBON - 1);
            twist = mix(a.w, b.w, h);
            across = q / r;
        }
    }
    float edge = min(length(across), 1.0);
    float fold = 0.5 + 0.5 * sin(edge * 7.0 + along * 13.0);
    vec3 lit = silk * (0.26 + 0.10 * fold + 0.24 * twist * twist);
    lit += silk * backlight * (0.42 + 0.16 * fold);
    lit += (silk * 0.5 + GOLD * 0.35) * pow(edge, 5.0) * 0.7;
    return mix(col, lit, ink(best) * mix(0.80, 0.50, along) * smoothstep(1.02, 0.86, along));
}

vec3 turban(vec2 p, vec3 col, int slot, float size) {
    vec2 skull = hs_node[slot * NODES + 15].xy, up = normalize(skull - hs_node[slot * NODES + 16].xy + 1e-5);
    vec2 q = p - skull - up * 0.040 * size;
    q = vec2(dot(q, vec2(up.y, -up.x)), dot(q, up)) / size;
    float d = (length(q * vec2(1.0, 1.32)) - 0.112) * 0.8;
    d = smin(d, length(q - vec2(0.0, 0.085)) - 0.030, 0.03);
    float round_ = clamp(-d / 0.08, 0.0, 1.0);
    vec3 wound = vec3(0.60, 0.40, 0.18) * (0.35 + 0.75 * sqrt(round_)) * (0.72 + 0.28 * sin((q.y + 0.45 * abs(q.x)) * 130.0));
    wound = mix(wound, vec3(0.1, 0.75, 0.72), smoothstep(0.019, 0.015, length(q - vec2(0, 0.012))));
    wound += GOLD * 0.75 * smoothstep(-0.012, -0.001, d);
    return mix(col, wound, inside(d * size));
}

float fireShows = 0.0;                  // how much of this pixel is flame that no dancer hides
vec3 performer(vec2 p, vec3 col, int i, vec3 backlight) {
    // The added zero must stay: with a constant offset the D3D compiler drops a dancer's forearms.
    int slot = i + int(h_scene.x * 0.001);
    vec4 role = h_cast[slot];
    float size = role.x, who = role.y;
    if (who < 0.5) col = scarf(p, col, DANCERS, who, backlight);
    vec2 foot = (p - role.zw - vec2(0.0, 0.02 * size)) / size;
    col *= 1.0 - 0.6 * exp(-dot(foot * vec2(2.6, 11.0), foot * vec2(2.6, 11.0)));
    pleatBlur = h_blur[slot];
    vec4 her = dancer(p, slot, size, dressOf(who));
    col = mix(col, her.rgb, her.a);
    fireShows *= 1.0 - her.a;
    if (who > 1.5) col = turban(p, col, slot, size);
    return scarf(p, col, slot, who, backlight);
}

// ---------------------------------------------------------------- winter, from hearth-silk: silk-parts/night.glsl

// Light snow: three depths, small and slow, falling past the shared clock.
float snow(vec2 p, float near) {
    float sum = 0.0;
    for (int k = 0; k < 3; k++) {
        float f = float(k), s = mix(13.0, 7.0, near) - f * 2.0;
        vec2 q = p * s + vec2(sin(p.y * 2.2 + hs_time * 0.23 + f * 2.0) * 0.5 + f * 3.7, hs_time * (0.42 + 0.10 * f));
        vec2 id = floor(q);
        float h = hash(id + f * 17.0);
        float rare = mix(0.74, 0.86, near), here = h < rare ? smoothstep(0.0, 0.05, h - rare + 0.42 * TENSE) : 1.0;
        if (here <= 0.0) continue;
        vec2 at = vec2(hash(id + 2.3), hash(id + 6.1)) * 0.6 + 0.2;
        sum += here * smoothstep(0.085, 0.02, length(fract(q) - at)) * (0.55 + 0.45 * h);
    }
    return min(sum, 1.0);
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

// ---------------------------------------------------------------- the arch we look through

vec3 frame(vec2 p, vec3 col, float glow) {
    float w = h_scene.x - 0.035;
    vec2 q = vec2(p.x * 0.42 / w, p.y - 0.42);
    float d = archway(q, 0.42, 0.53);
    float round_ = q.y > 0.0 ? atan(q.y, 0.42 - abs(q.x) + 0.25) * 9.0 : 0.0;
    if (q.y > 0.0) d += 0.020 * (1.0 - WIDE) * (1.0 - abs(sin(round_ * 1.7))) * smoothstep(0.0, 0.05, q.y);
    float a = ink(-d);
    float shade = smoothstep(-0.10, 0.0, d);
    col *= 1.0 - 0.35 * shade;
    if (a <= 0.0) return col;
    vec3 stone = vec3(0.022, 0.040, 0.105);
    vec2 t = fract(p * 11.0) - 0.5;
    float star = star8(t, 0.27);
    stone += TEAL * 0.16 * smoothstep(0.03, -0.03, star);
    stone += (GOLD * (0.10 + 0.32 * glow)) * smoothstep(0.045, 0.0, abs(star));
    stone += GOLD * (0.25 + 0.6 * glow) * (soft(abs(d - 0.010), 0.003) + 0.6 * soft(abs(d - 0.020), 0.0018));
    return mix(col, stone, a);
}

vec3 lamps(vec2 p, vec3 col) {
    float side = h_scene.x * mix(0.62, 0.74, WIDE);
    for (float i = 0.0; i < 2.0; i++) {
        float s = i * 2.0 - 1.0;
        vec2 hook = vec2(s * side, 1.0);
        float swing = 0.035 * sin(h_scroll.w * 0.75 + i * 1.9);
        vec2 q = p - hook;
        q = vec2(q.x * cos(swing) - q.y * sin(swing), q.x * sin(swing) + q.y * cos(swing));
        q.y += i > 0.5 ? 0.72 : 0.60;
        if (abs(q.x) > 0.25 || q.y < -0.3) continue;
        float chain = max(abs(q.x) - 0.0012 - 0.0012 * step(0.5, fract(q.y * 55.0)), 0.05 - q.y);
        float r = 0.030 * (q.y < 0.0 ? sqrt(max(0.0, 1.0 - pow(q.y / 0.048, 2.0))) : pow(max(0.0, 1.0 - q.y / 0.062), 0.8));
        float bulb = max(abs(q.x) - r, abs(q.y - 0.005) - 0.058);
        float glowHere = exp(-length(q) * 15.0);
        col += GOLD * glowHere * (0.16 + 0.16 * HEAT);
        vec2 c = fract(vec2(q.x / max(r, 0.004) * 1.6, q.y * 62.0)) - 0.5;
        float holes = smoothstep(0.05, -0.05, star8(c, 0.24));
        vec3 brass = mix(vec3(0.16, 0.085, 0.03), vec3(1.0, 0.74, 0.34) * (0.75 + 0.25 * h_beat), holes);
        col = mix(col, vec3(0.20, 0.13, 0.06), ink(chain));
        col = mix(col, brass, ink(bulb));
    }
    return col;
}

// How cold it is here, 0 to 1. Cold closes in from the edges, and warmth comes back from the fire outward.
float coldAt(float fromFire) {
    float away = clamp(fromFire / (0.95 + 0.75 * WIDE), 0.0, 1.0);
    return smoothstep(0.0, 1.0, TENSE * 1.9 - 0.8 * (1.0 - away));
}

vec3 picture(vec2 p) {
    float fromFire = length((p - HEARTH - vec2(0, 0.22)) * vec2(1.0 - 0.38 * WIDE, 0.72));
    float glow = exp(-fromFire * (2.7 - 0.9 * h_swell * ALONE)) * (0.55 + 0.75 * HEAT + (0.45 + 0.25 * ALONE) * h_swell);
    float cold = coldAt(fromFire);
    glow *= 1.0 - 0.6 * cold;

    // Each of these hides the one before it, so start from the first that shows.
    vec3 col = vec3(0);
    if (p.y > 0.0) col = palace(p, sky(p), glow);
    if (p.y > GROUND - gPx) col = arcade(p, col, glow);
    col = court(p, col, glow);
    col += mix(EMBER, GOLD, 0.35) * glow * 0.20;

    vec3 backlight = mix(EMBER, GOLD, 0.6) * glow * 1.15;
    vec2 f = flame(p);
    vec3 fire = fireColour(f.y);
    col += vec3(0.75, 0.84, 0.95) * snow(p, 0.0) * 0.5 * (1.0 - f.x);
    for (int i = 0; i <= DANCERS; i++) {
        if (i == int(h_behind + 0.5)) {
            col = mix(col, fire, f.x * 0.96);
            fireShows = f.x;
            col = brazier(p, col);
        }
        if (i < DANCERS) col = performer(p, col, i, backlight);
    }
    col += embers(p);
    col = lamps(p, col);
    // The flame itself stays warm, a small bright heart in the cold.
    float chill = cold * (1.0 - 0.75 * fireShows);
    col = mix(col, dot(col, vec3(0.30, 0.55, 0.15)) * vec3(0.50, 0.86, 1.45), 0.62 * chill) * (1.0 - 0.42 * chill);
    col += vec3(0.80, 0.88, 0.96) * snow(p + 5.3, 1.0) * 0.4;
    col = frame(p, col, glow);
    return mix(col, vec3(0.62, 0.79, 0.93), 0.5 * frost(p, h_scene.x));
}

void main() {
    vec2 fit = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(fit.x, fit.y) : max(fit.x, fit.y);
    vec2 p = h_view.xy + (gl_FragCoord.xy - 0.5 * iResolution.xy) * gPx;

    float below = POOL - p.y;
    vec2 q = p;
    if (below > 0.0) {
        float ripple = sin(below * 160.0 / (1.0 + below * 5.0) - h_scroll.w * 2.0) + sin(p.x * 21.0 + below * 60.0 + h_scroll.w);
        q = vec2(p.x + ripple * 0.0035 * (0.3 + below * 9.0), POOL + below * 1.25 + 0.02);
    }
    vec3 col = picture(q);
    if (below > 0.0) {
        col = col * vec3(0.52, 0.60, 0.66) * (1.0 - 0.9 * below) + vec3(0.004, 0.020, 0.035);
        col += GOLD * 0.35 * soft(below, 0.006);
    }
    col = col / (1.0 + 0.18 * max(col.r, max(col.g, col.b)));
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
