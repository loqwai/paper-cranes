// @fullscreen: true
// GENERATED from silk-parts/silk-3.glsl by scripts/hearth-silk-build.mjs. Edit the parts.
// @mobile: true
// @tags: hearth, mosaic, fire, silk, shadow
// @name: hearth silk 3
// Shadow dancers: two dancers by the fire and their giant shadows, saffron and lapis, on a palace wall.
#define DANCERS 2
#define SILKS 1
#define COLUMNS 48
#define SLACK_SCALE 0.4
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

const int NODES = 42;
const int ROWS = 9;
uniform vec4 hs_pleatBlur; // per dancer: 1 when turning too fast to see a pleat
uniform vec4 hs_node[NODES * DANCERS];   // x, y, radius, joint: 0 start, 1 skin or hair, 2 sleeve, 3 sleeve end, 4 coat
uniform vec4 hs_skirt[ROWS * DANCERS];   // x, y, half width, turn
uniform vec4 hs_box[DANCERS];            // centre and half size of everything the dancer covers

float cuffAt; // how far inside the open end of a sleeve, in dancer units

// Distances to skin and hair, to the sleeves and to the coat.
vec3 bodyParts(vec2 p, int who, float size) {
    vec3 d = vec3(1e3);
    vec4 a = vec4(0);
    cuffAt = 1.0;
    for (int i = 0; i < NODES; i++) {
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
    pleat = mix(pleat, 0.375, hs_pleatBlur[who]);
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

const float FLOOR = -0.78;
uniform vec4 hs_set;    // size of the dancers, how far out each lamp stands, 1 on a lone wide screen
#define S hs_set.x


// How much of a lamp a dancer hides at this point of the wall; edges soften with height, as real ones do.
float shadowOf(vec2 p, int who, float grow, float soft) {
    vec4 box = hs_box[who];
    if (abs(p.x - box.x) > box.z + soft || abs(p.y - box.y) > box.w + soft) return 0.0;
    float d = min(bodyDist(p, who, S), skirtAt(p, who, S).x);
    return smoothstep(soft, -soft * 0.6, d);
}

// A tall window between the two shadows: winter outside, the fire's warmth inside. Wide screens only.
vec4 window(vec2 p, float light) {
    vec2 q = p - vec2(0.0, -0.20);
    float open = ogee(q, 0.30, 0.99);
    if (open > 0.06) return vec4(0);
    vec2 m = p - vec2(0.045, 0.40);
    vec3 col = mix(vec3(0.07, 0.17, 0.36), LAPIS * 0.4, smoothstep(-0.1, 0.8, p.y)) + 0.6 * stars(p);
    col += vec3(0.16, 0.24, 0.36) * exp(-length(m) * 4.0);
    col = mix(col, MOON * (0.84 + 0.18 * fbm(m * 7.0 + 4.0)), inside(length(m) - 0.135));
    float far = -0.02 + 0.030 * sin(p.x * 9.0 + 1.0) + max(dome(abs(p.x + 0.07) - 0.0, 0.085, 0.14), 0.0);
    col = mix(col, vec3(0.045, 0.075, 0.17), inside(p.y - far));
    col = mix(col, vec3(0.62, 0.74, 0.90), inside(max(p.y - far, far - 0.016 - p.y)));
    col += vec3(0.80, 0.88, 0.96) * (0.7 * snow(p, 0.0) + 0.5 * snow(p * 1.3 + 3.1, 0.5));
    float rim = smoothstep(-0.13, 0.0, open);
    col = mix(col, vec3(0.62, 0.79, 0.93), 0.55 * rim * rim * (0.35 + 0.65 * noise(p * 34.0)));
    float bars = min(abs(p.x), abs(p.y - 0.10));
    col = mix(vec3(0.10, 0.045, 0.03), col, smoothstep(0.008, 0.008 + px * 1.5, bars));
    vec3 frame = mix(vec3(0.16, 0.06, 0.03), GOLD * 0.75, smoothstep(0.012, 0.006, abs(open - 0.030))) * (0.55 + 0.9 * light);
    col = mix(col, frame, inside(-open));
    return vec4(col, inside(open - 0.045));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float t = hs_time;
    float warmth = 0.85 + 0.35 * hs_swell;

    // The wall: plaster, a carved star lattice and a tiled frieze, all lit from the fire at its foot.
    vec2 toFire = p - vec2(0.0, -0.62);
    float reach = length(toFire * vec2(mix(0.95, 0.60, hs_set.w), 0.62));
    float light = exp(-reach * 1.05) * (0.97 + 0.05 * sin(t * 1.3) + 0.03 * sin(t * 2.1 + 1.0));
    vec3 wall = mix(vec3(0.20, 0.035, 0.02), vec3(1.0, 0.60, 0.22), sqrt(light)) * (0.42 + 1.0 * light);
    vec2 k = fract(p / 0.155 + vec2(0.5, 0.0)) - 0.5;
    float star = star8(k, 0.27);
    float groove = smoothstep(0.035, 0.0, abs(star)) + 0.6 * smoothstep(0.03, 0.0, abs(star8(k, 0.12)));
    float shine = smoothstep(0.035, 0.0, abs(star8(k - vec2(0.0, 0.022), 0.27)));
    wall *= 1.0 - 0.20 * groove + 0.13 * shine;
    wall *= (0.90 + 0.22 * fbm(p * 7.0)) * mix(1.0, 1.45, hs_set.w);

    // The shadows: each dancer has a lamp of her own, so the two colours cross.
    vec2 sway = vec2(0.010 * sin(t * 0.9), 0.006 * sin(t * 1.2));
    vec2 lampA = vec2(-hs_set.y, -0.90) + sway, lampB = vec2(hs_set.z, -0.90) - sway;
    float A = mix(2.55, 2.15, hs_set.w), B = mix(2.10, 1.95, hs_set.w);
    float high = smoothstep(-0.8, 0.8, p.y);
    vec2 a = lampA + (p - lampA) / A, b = lampB + (p - lampB) / B;
    vec2 sh = vec2(0.0);
    for (int i = 0; i < 2; i++) sh[i] = shadowOf(i == 0 ? a : b, i, i == 0 ? A : B, i == 0 ? mix(0.0015, 0.0075, high) : mix(0.002, 0.012, high));
    float shA = sh.x, shB = sh.y;
    Silk thrown = silkAt(a, 0, vec3(1.0, 0.45, 0.12), vec3(0.10, 0.55, 0.60));
    wall *= mix(vec3(1.0), thrown.frontPass * 0.65 + thrown.frontGlow * 0.45, 0.95);
    wall *= mix(vec3(1.0), vec3(0.34, 0.10, 0.07), shB * 0.92);
    wall = mix(wall, wall * vec3(0.07, 0.15, 0.40) + vec3(0.008, 0.034, 0.105), shA * 0.95);
    vec3 col = wall * warmth;

    // Frieze.
    float fr = abs(p.y - 0.90);
    if (fr < 0.055) {
        vec2 g = fract(vec2(p.x, p.y - 0.90) / 0.11 + 0.5) - 0.5;
        float s8 = star8(g, 0.27);
        vec3 tile = mix(vec3(0.03, 0.07, 0.22), vec3(0.04, 0.25, 0.28), inside(s8 * 0.11)) * (0.5 + light);
        tile += GOLD * 0.5 * smoothstep(0.05, 0.02, abs(s8));
        col = mix(col, tile * (1.0 - 0.6 * shA) * thrown.frontPass, 0.92);
    }
    col = mix(col, GOLD * 0.55, smoothstep(0.006, 0.003, abs(fr - 0.057)));

    if (hs_set.w > 0.5) {
        vec4 pane = window(p, light);
        col = mix(col, pane.rgb * mix(vec3(1.0), warmth * vec3(1.0), 0.4), pane.a);
    }

    // Floor and the fire.
    if (p.y < FLOOR) {
        float depth = 0.14 / (FLOOR + 0.14 - p.y);
        vec2 g = vec2(p.x * depth * 6.0, depth * 8.0);
        vec2 c = abs(fract(g) - 0.5);
        float line = smoothstep(0.43, 0.48, max(c.x, c.y));
        float near = exp(-length(vec2(p.x * 1.4, (FLOOR - p.y) * 2.5)) * 2.4);
        col = (vec3(0.05, 0.03, 0.05) + vec3(0.95, 0.40, 0.10) * near * (0.75 - 0.35 * line)) * warmth;
    }
    vec2 f = p - vec2(0.0, FLOOR - 0.045);
    float fire = flame(f, mix(0.155, 0.20, hs_set.w), mix(0.42, 0.50, hs_set.w));
    col += vec3(0.80, 0.30, 0.06) * exp(-length(f - vec2(0.0, 0.10)) * 7.0) * 0.8 * warmth;
    col = col * (1.0 - 0.9 * smoothstep(0.05, 0.5, fire)) + fireColor(fire) * 1.15 * warmth;
    float bowl = max(length(f * vec2(1.0, 1.9) - vec2(0.0, 0.0)) - 0.105, f.y);
    col = mix(col, vec3(0.05, 0.025, 0.03) + GOLD * 0.7 * smoothstep(-0.008, 0.0, bowl), inside(bowl));

    // The dancers themselves.
    Dress dress = Dress(vec3(0.030, 0.020, 0.040), vec3(0.035, 0.10, 0.24), vec3(0.05, 0.13, 0.30), vec3(0.020, 0.030, 0.095), vec3(0.03, 0.09, 0.16), vec3(0.85, 0.32, 0.07),
        vec3(0.45, 0.18, 0.04), GOLD, GOLD, 0.0, 1.0);
    for (int i = 0; i < 2; i++) {
        if (i == 1) {
            dress.cloth = vec3(0.10, 0.025, 0.02);
            dress.pleat = vec3(0.18, 0.05, 0.02);
        }
        vec4 her = dancer(p, i, S, dress);
        col = mix(col, her.rgb, her.a);
    }
    Silk silk = silkAt(p, 0, vec3(1.0, 0.50, 0.12), vec3(0.05, 0.52, 0.54));
    col = col * silk.frontPass + silk.frontGlow;

    col += (EMBER + GOLD) * embers(p) * smoothstep(0.9, 0.1, length(toFire)) * (0.6 + 0.6 * hs_spark);
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
