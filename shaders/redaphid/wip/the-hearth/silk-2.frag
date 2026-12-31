// @fullscreen: true
// GENERATED from silk-parts/silk-2.glsl by scripts/hearth-silk-build.mjs. Edit the parts.
// @mobile: true
// @tags: hearth, mosaic, silk, palace
// @name: hearth silk 2
// Dancers in palace arches, one per phone, moving in canon while one silk weaves along every row.
#define DANCERS 3
uniform vec4 h_view;   // hearth-mosaic: centre x, y and size of the piece of the picture this phone shows
uniform vec2 h_scene;  // hearth-mosaic: half width of the whole picture, 1 when this phone is one tile
uniform float hs_time; // shared clock, wrapped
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
    float y = 0.10;
    y = max(y, 0.16 + dome(abs(x) - 0.36, 0.115, 0.17));
    y = max(y, 0.12 + dome(abs(x) - 0.62, 0.07, 0.10));
    y = max(y, abs(abs(x) - 0.215) < 0.017 ? 0.34 : -9.0);
    y = max(y, 0.34 + dome(abs(x) - 0.215, 0.027, 0.05));
    y = max(y, abs(abs(x) - 0.79) < 0.02 ? 0.42 : -9.0);
    y = max(y, 0.42 + dome(abs(x) - 0.79, 0.032, 0.06));
    return y;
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

const int NODES = 46;
const int ROWS = 9;
uniform vec4 hs_node[NODES * DANCERS];   // x, y, radius, 1 = joined to the node before it
uniform vec4 hs_skirt[ROWS * DANCERS];   // x, y, half width, turn
uniform vec4 hs_box[DANCERS];            // centre and half size of everything the dancer covers

float bodyDist(vec2 p, int who, float size) {
    float d = 1e3;
    vec4 a = vec4(0);
    for (int i = 0; i < NODES; i++) {
        vec4 b = hs_node[who * NODES + i];
        if (b.w > 0.5) {
            vec2 pa = p - a.xy, ba = b.xy - a.xy;
            float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0.0, 1.0);
            float r = mix(a.z, b.z, h);
            d = smin(d, length(pa - ba * h) - r, min(0.022 * size, r * 0.7));
        }
        a = b;
    }
    return d;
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

// Gold rings on wrists and upper arms.
float bangles(vec2 p, int who, float size) {
    float g = 0.0;
    for (int k = 0; k < 4; k++) {
        int i = who * NODES + 22 + (k / 2) * 8 + (k % 2 == 0 ? 1 : 4);
        vec4 a = hs_node[i], b = hs_node[i - 1];
        vec2 dir = normalize(a.xy - b.xy + 1e-5);
        vec2 q = p - a.xy;
        float along = abs(dot(q, dir)) / size;
        if (length(q) < 0.055 * size) g += smoothstep(0.008, 0.005, abs(along - 0.004)) + 0.7 * smoothstep(0.005, 0.003, abs(along - 0.018));
    }
    return min(g, 1.0);
}

struct Dress { vec3 ink; vec3 cloth; vec3 pleat; vec3 lit; vec3 scarf; vec3 rimLow; vec3 rimHigh; float rimFrom; float rimTo; };

// One dancer against the light: colour and coverage.
vec4 dancer(vec2 p, int who, float S, Dress dress) {
    vec4 box = hs_box[who];
    if (abs(p.x - box.x) > box.z || abs(p.y - box.y) > box.w) return vec4(0);
    float body = bodyDist(p, who, S);
    vec4 cloth = skirtAt(p, who, S);
    float figure = smin(body, cloth.x, 0.02 * S);
    float around = asin(clamp(cloth.y, -1.0, 1.0)) + cloth.w;
    float pleat = pow(0.5 + 0.5 * sin(around * 11.0 + sin(cloth.z * 3.0 + cloth.w) * 0.9), 2.0);
    float sheer = smoothstep(0.35, 1.0, cloth.z);
    vec3 skirt = mix(dress.cloth + dress.pleat * pleat * (0.35 + 0.65 * cloth.z), dress.lit, sheer * (0.12 + 0.55 * pleat) * (1.0 - 0.45 * abs(cloth.y)));
    skirt += GOLD * smoothstep(0.022, 0.012, abs(cloth.z - 0.955)) * 0.75;
    skirt += GOLD * smoothstep(0.010, 0.004, abs(cloth.z - 0.90)) * 0.45;
    vec3 her = mix(dress.ink, GOLD * (0.75 + 0.4 * hs_spark), bangles(p, who, S));
    her = mix(her, skirt, inside(cloth.x) * smoothstep(0.02, 0.10, cloth.z));
    float scarf = inside(cloth.x) * smoothstep(0.12, 0.13, cloth.z) * smoothstep(0.205, 0.195, cloth.z + 0.018 * cos(around * 14.0));
    float coin = smoothstep(0.35, 0.15, length(vec2(fract(around * 5.0) - 0.5, (cloth.z - 0.175) * 14.0)));
    her = mix(her, dress.scarf + GOLD * coin * (0.55 + 0.5 * hs_spark), scarf);
    her += mix(dress.rimLow, dress.rimHigh, smoothstep(dress.rimFrom, dress.rimTo, p.y)) * smoothstep(-0.0085 * S, -0.001, figure);
    return vec4(her, inside(figure));
}

uniform vec4 hs_grid;   // pitch of the arches in x and y, then columns and rows
uniform float hs_size;

// Pointed arch: distance to the opening. w half width, h height of the straight sides.
float ogee(vec2 p, float w, float h) {
    p.x = abs(p.x);
    float side = p.x - w;
    vec2 q = p - vec2(-w * 0.55, h);
    float head = length(q * vec2(1.0, 0.86)) - w * 1.55;
    float d = p.y < h ? side : head;
    return max(d, -p.y);
}

float star8(vec2 p, float r) {
    p = abs(p);
    return min(max(p.x, p.y), (p.x + p.y) * 0.7071) - r;
}

// Interlaced eight-point stars, the wall between the arches.
vec3 tilework(vec2 p, float size) {
    vec2 g = p / size;
    vec2 q = fract(g) - 0.5;
    float star = star8(q, 0.30);
    vec2 k = fract(g + 0.5) - 0.5;
    float cross_ = star8(k, 0.13);
    vec3 col = mix(vec3(0.018, 0.045, 0.15), vec3(0.03, 0.17, 0.22), smoothstep(0.01, -0.01, star));
    col = mix(col, vec3(0.05, 0.085, 0.27), smoothstep(0.01, -0.01, star8(q, 0.17)));
    float lines = smoothstep(0.030, 0.012, abs(star)) + smoothstep(0.024, 0.010, abs(cross_)) + 0.6 * smoothstep(0.018, 0.008, abs(star8(q, 0.17)));
    return col + GOLD * 0.42 * min(lines, 1.0);
}

// The silk of one row: a band around a slow wave, narrowing where it turns over.
vec4 weave(vec2 p, float row) {
    float way = mod(row, 2.0) * 2.0 - 1.0;
    float x = p.x * way / hs_grid.x;
    float t = hs_time;
    float mid = 0.13 * sin(x * 3.1 - t * 0.55 + row * 1.7) + 0.05 * sin(x * 7.3 - t * 0.9 + row);
    float slope = 0.13 * 3.1 * cos(x * 3.1 - t * 0.55 + row * 1.7) + 0.05 * 7.3 * cos(x * 7.3 - t * 0.9 + row);
    float turn = cos(x * 1.35 - t * 0.37 + row * 2.1);
    float wide = (0.105 * abs(turn) + 0.014) * sqrt(1.0 + slope * slope * 0.35);
    float y = p.y / hs_grid.y;
    float across = (y - mid) / wide;
    if (abs(across) > 1.0) return vec4(0);
    vec3 dye = turn > 0.0 ? vec3(1.0, 0.47, 0.10) : vec3(0.05, 0.52, 0.54);
    float fold = sin(across * 7.0 + 1.5 * sin(x * 2.3 + t * 0.4)) * 0.65 + sin(across * 17.0 - x * 2.0) * 0.35;
    float lit = 0.5 + 0.5 * fold;
    float edge = smoothstep(0.86, 0.94, abs(across));
    vec3 col = mix(dye * dye * 0.55, dye * 1.2, 0.16 + 0.84 * lit * lit) * (0.86 + 0.3 * hs_swell);
    col += mix(dye, vec3(1.0, 0.85, 0.55), 0.55) * (0.4 * edge + pow(lit, 9.0) * (0.3 + 0.4 * hs_spark));
    return vec4(col, smoothstep(1.0, 1.0 - px / (wide * hs_grid.y) * 1.5, abs(across)) * (0.80 + 0.15 * edge));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float warmth = 0.85 + 0.35 * hs_swell;
    vec2 cell = floor(p / hs_grid.xy + hs_grid.zw * 0.5);
    vec2 q = p - (cell + 0.5 - hs_grid.zw * 0.5) * hs_grid.xy;
    float voice = mod(cell.x - cell.y + 60.0, 3.0);
    float H = hs_grid.y, W = hs_grid.x;

    // Wall of tiles, lit from the fire below the picture's middle.
    float fromFire = length(p - vec2(0.0, -0.5));
    vec3 col = tilework(p, H * 0.082) * (0.55 + 0.75 * exp(-fromFire * 0.9)) * warmth;

    vec2 a = q - vec2(0.0, -0.40 * H);
    float open = ogee(a, W * 0.415, H * 0.475);
    float frame = abs(open - H * 0.016);
    col = mix(col, vec3(0.30, 0.13, 0.04) + GOLD * 0.35 * smoothstep(0.0, H * 0.7, a.y), inside(open - H * 0.030));
    col += GOLD * 0.55 * smoothstep(H * 0.005, H * 0.002, frame);

    if (open < px) {
        // Lamplight inside, a different colour for each voice of the canon.
        vec3 low = voice < 0.5 ? vec3(1.0, 0.45, 0.10) : voice < 1.5 ? vec3(0.98, 0.62, 0.20) : vec3(0.16, 0.62, 0.62);
        vec3 high = voice < 0.5 ? vec3(0.32, 0.07, 0.05) : voice < 1.5 ? vec3(0.34, 0.12, 0.03) : vec3(0.02, 0.10, 0.22);
        float breathe = 0.92 + 0.08 * sin(hs_time * 0.8 + voice * 2.1);
        vec2 l = (q - vec2(0.0, 0.02 * H)) / H;
        vec3 room = mix(high, low, exp(-dot(l, l) * 9.0) * breathe) * warmth;
        // Pierced screen: small stars of light in the back wall.
        vec2 s = fract(vec2(q.x, q.y) / (H * 0.050)) - 0.5;
        float holes = smoothstep(0.03, -0.03, star8(s, 0.27));
        room *= 0.74 + 0.42 * holes * smoothstep(-0.30 * H, -0.05 * H, q.y);
        // Hanging lamp.
        vec2 lamp = q - vec2(sin(hs_time * 0.6 + voice * 2.0) * 0.006, 0.315) * H * vec2(1.0, 1.0);
        room += vec3(1.0, 0.75, 0.40) * (0.30 * exp(-length(lamp) / H * 26.0) + smoothstep(0.016, 0.010, length(lamp * vec2(1.3, 0.8)) / H));
        room *= 1.0 - 0.8 * step(0.0, lamp.y) * smoothstep(0.003, 0.0015, abs(lamp.x) / H);
        // Floor of the arch.
        float ground = -0.375 * H;
        if (q.y < ground) {
            room = low * 0.34 * warmth * (0.8 + 0.4 * smoothstep(0.02, 0.0, abs(fract(q.x / (H * 0.07) * (H * 0.09 / (H * 0.09 + ground - q.y))) - 0.5) - 0.44));
            room *= 1.0 - 0.7 * exp(-pow(q.x / (0.12 * H), 2.0) - pow((q.y - ground) / (0.018 * H), 2.0));
        }
        room *= 0.45 + 0.55 * smoothstep(0.0, -0.05 * H, open);
        col = mix(col, room, inside(open));
    }

    // One silk per row: behind the dancer, in front of the arch.
    vec4 silk = weave(q + vec2((cell.x + 0.5 - hs_grid.z * 0.5) * W, 0.10 * H), cell.y);
    col = mix(col, silk.rgb, silk.a);

    float mirror = mod(cell.y, 2.0) < 0.5 ? 1.0 : -1.0;
    Dress dress = Dress(vec3(0.020, 0.022, 0.060), vec3(0.016, 0.026, 0.085), vec3(0.03, 0.07, 0.14), vec3(0.80, 0.30, 0.07),
        vec3(0.42, 0.17, 0.04), GOLD * 0.7, GOLD * 0.7, 0.0, 1.0);
    vec4 her = dancer(vec2(q.x * mirror, q.y), int(voice), hs_size, dress);
    col = mix(col, her.rgb, her.a);

    // A second pass of the silk crosses low in front of her.
    vec4 veil = weave(vec2(-(q.x + (cell.x + 0.5 - hs_grid.z * 0.5) * W) + 0.31, q.y * 1.15 + 0.31 * H), cell.y + 1.0);
    col = mix(col, veil.rgb, veil.a * 0.9);

    col += (EMBER + GOLD) * embers(p) * 0.5 * (0.6 + 0.6 * hs_spark);
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
