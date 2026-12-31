#version 300 es
// @fullscreen: true
// @mobile: true
// @tags: hearth, mosaic, dance, fire
// The Hearth: a fire in a moonlit palace courtyard, danced around, and drawn by several phones at once.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/1&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-dance&controller=hearth-ears
//
// Position and motion come only from the shared clock (h_time, h_scroll, h_body). Sound changes light only.
precision highp float;

#define DANCERS 3
#define STRIDE 56
#define RIBBON 14

uniform vec3 iResolution;
uniform vec4 h_view;                    // centre x, centre y, width, height of what this phone shows
uniform vec2 h_scene;                   // half width of the whole picture, 1 when this phone is one tile
uniform vec4 h_scroll;                  // wrapped clocks: fire, slow, slower, seconds
uniform vec4 h_body[DANCERS * STRIDE];
uniform vec4 h_reach[DANCERS];
uniform float h_behind;                 // how many dancers, counted from the back, are behind the fire
uniform float h_heat, h_swell, h_beat, h_air;

out vec4 fragColor;

const float TAU = 6.2831853;
const float GROUND = -0.46;
const float POOL = -0.735;
const vec2 HEARTH = vec2(0.0, -0.43);
const vec2 MOON = vec2(0.205, 0.665);

const vec3 LAPIS = vec3(0.028, 0.055, 0.19);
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
    vec3 col = mix(vec3(0.03, 0.15, 0.24), LAPIS, smoothstep(-0.1, 0.55, p.y));
    col = mix(col, vec3(0.010, 0.018, 0.075), smoothstep(0.4, 1.05, p.y));
    float m = length(p - MOON);
    float haze = noise(p * vec2(3.0, 9.0) + vec2(h_scroll.z, 0.0)) * noise(p * vec2(6.0, 15.0) - vec2(h_scroll.z, 0.0));
    col += MOONLIGHT * (0.12 * exp(-m * 5.0) + 0.16 * exp(-m * 16.0));
    col += MOONLIGHT * haze * (0.03 + 0.2 * exp(-m * 4.5));

    vec2 g = p * 34.0, id = floor(g);
    float h = hash(id + 7.0);
    vec2 at = fract(g) - 0.5 - 0.6 * (vec2(hash(id + 31.0), hash(id + 57.0)) - 0.5);
    float twinkle = 0.65 + 0.35 * sin(h_scroll.w * floor(1.0 + 3.0 * h) + h * 40.0);
    col += MOONLIGHT * step(0.72, h) * twinkle * smoothstep(0.10, 0.0, length(at)) * (h - 0.6) * 2.2 * smoothstep(0.1, 0.3, m);

    float disc = length(p - MOON) - 0.082;
    float seas = noise((p - MOON) * 26.0) * 0.5 + noise((p - MOON) * 52.0) * 0.25;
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
    vec3 stone = mix(vec3(0.030, 0.085, 0.165), vec3(0.016, 0.034, 0.105), smoothstep(0.0, 0.45, p.y));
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
    vec3 wall = mix(vec3(0.050, 0.062, 0.115), vec3(0.030, 0.048, 0.110), smoothstep(-0.4, 0.0, p.y));
    float firelight = glow * (0.85 + 0.15 * noise(p * 60.0));
    wall += (EMBER * 0.33 + GOLD * 0.14) * firelight;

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
    within += GOLD * (0.17 * exp(-lamp * 26.0) + 0.8 * soft(lamp, 0.0065)) * (0.75 + 0.5 * h_heat);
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
    vec3 floorCol = mix(vec3(0.022, 0.042, 0.095), vec3(0.018, 0.075, 0.105), inner * far);
    floorCol += (EMBER * 0.40 + GOLD * 0.22) * near * (0.45 + 0.9 * h_heat) * (0.72 + 0.28 * inner * far);
    floorCol += GOLD * line * far * (0.05 + near * 0.35);
    return mix(col, floorCol, a);
}

// ---------------------------------------------------------------- fire

// x: how much flame, y: how hot it is there
vec2 flame(vec2 p) {
    vec2 q = p - HEARTH;
    float tall = 0.80 + 0.22 * h_heat + 0.16 * h_swell;
    float y = q.y / tall;
    if (y < -0.03 || y > 1.15 || abs(q.x) > 0.42) return vec2(0);
    float s = h_scroll.x;
    float bend = (noise(vec2(3.0, q.y * 3.2 - s)) - 0.5) * 0.15 * y;
    float curl = noise(vec2(q.x * 7.0 + 11.0, q.y * 5.0 - s)) - 0.5;
    vec2 u = vec2(q.x + bend + curl * 0.10 * (0.25 + y), q.y);
    float lick = noise(vec2(u.x * 11.0, u.y * 4.0 - s));
    lick += 0.5 * noise(vec2(u.x * 23.0 + 5.0, u.y * 8.0 - s * 2.0));
    lick += 0.25 * noise(vec2(u.x * 46.0, u.y * 16.0 - s * 4.0));
    lick /= 1.75;
    float w = 0.265 * pow(max(0.0, 1.0 - y), 0.72) * smoothstep(-0.10, 0.12, y);
    float body = 1.0 - abs(u.x) / max(w, 1e-3) - 1.1 * smoothstep(0.55, 1.12, y);
    float f = body * 1.15 + (lick - 0.52) * (0.9 + 2.1 * y);
    float tongues = noise(vec2(u.x * 17.0 + 40.0, u.y * 6.0 - s * 1.0)) - noise(vec2(u.x * 31.0, u.y * 9.0 - s * 2.0));
    return vec2(smoothstep(0.0, 0.34, f), clamp(f * 0.72 - y * 0.42 + 0.16 + 0.34 * tongues, 0.0, 1.0));
}
vec3 fireColour(float h) {
    vec3 c = mix(vec3(0.74, 0.19, 0.025), vec3(0.99, 0.35, 0.05), smoothstep(0.0, 0.30, h));
    c = mix(c, vec3(1.0, 0.62, 0.16), smoothstep(0.26, 0.62, h));
    return mix(c, vec3(1.0, 0.84, 0.47), smoothstep(0.6, 1.0, h));
}

vec3 brazier(vec2 p, vec3 col) {
    vec2 q = p - HEARTH;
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
        vec2 at = fract(g) - 0.5 - 0.6 * (vec2(hash(id + 13.0), hash(id + 29.0)) - 0.5);
        float life = exp(-abs(p.x) * 3.2) * smoothstep(-0.45, -0.1, p.y) * smoothstep(1.0, 0.1, p.y);
        float d = length(at) / size;
        sum += mix(EMBER, GOLD, h) * step(0.66, h) * life * (soft(d, 0.0045) * 1.3 + 0.10 * exp(-d * 130.0)) * (0.7 + 0.6 * h_air);
    }
    return sum;
}

// ---------------------------------------------------------------- dancers

// A tapered limb: x is distance, yz is where across the limb we are (-1..1), which gives its roundness.
vec3 limb(vec2 p, vec4 a, vec4 b, float swellAmount) {
    vec2 ab = b.xy - a.xy, ap = p - a.xy;
    float h = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0);
    float r = mix(a.z, b.z, h) + swellAmount * sin(3.1416 * h);
    vec2 q = ap - ab * h;
    return vec3(length(q) - r, q / r);
}
vec3 join(vec3 a, vec3 b, float k) {
    float h = clamp(0.5 + 0.5 * (b.x - a.x) / k, 0.0, 1.0);
    vec3 m = mix(b, a, h);
    m.x -= k * h * (1.0 - h);
    return m;
}

vec3 silkOf(float costume) {
    return costume < 0.5 ? vec3(0.62, 0.80, 0.98) : costume < 1.5 ? vec3(0.20, 0.62, 0.80) : vec3(0.95, 0.30, 0.07);
}
vec3 clothOf(float costume) {
    return costume < 0.5 ? vec3(0.02, 0.34, 0.36) : costume < 1.5 ? vec3(0.07, 0.15, 0.52) : vec3(0.62, 0.36, 0.10);
}

vec3 lightBody(vec3 cloth, vec3 part, vec2 p, float size) {
    vec2 across = part.yz;
    float k = min(dot(across, across), 1.0);
    vec3 n = vec3(across, sqrt(1.0 - k));
    vec2 toFire = normalize(HEARTH + vec2(0.0, 0.32) - p + vec2(0.0, 1e-4));
    float behind = exp(-length((p - HEARTH - vec2(0, 0.25)) * vec2(1.3, 0.8)) * 1.6);
    float rim = pow(1.0 - n.z, 1.3) * smoothstep(-0.015 * size, -0.001 * size, part.x);
    vec3 col = cloth * (0.055 + 0.16 * max(0.0, dot(n, normalize(vec3(0.45, 0.6, 0.65)))) );
    col += cloth * GOLD * 0.10 * max(0.0, n.z);
    col += mix(EMBER, GOLD, 0.6) * rim * (0.45 + 1.1 * max(0.0, dot(across, toFire))) * (0.35 + behind) * (0.75 + 0.6 * h_heat);
    return col;
}

vec3 ribbons(vec2 p, vec3 col, int o, float size, float costume, vec3 backlight) {
    vec3 silk = silkOf(costume);
    for (int side = 0; side < 2; side++) {
        int first = o + 28 + side * RIBBON;
        float best = 1e3, along = 0.0, twist = 1.0;
        vec2 across = vec2(0);
        for (int i = 0; i < RIBBON - 1; i++) {
            vec4 a = h_body[first + i], b = h_body[first + i + 1];
            vec2 ab = b.xy - a.xy, ap = p - a.xy;
            float h = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0);
            vec2 q = ap - ab * h;
            float r = mix(a.z, b.z, h), d = length(q) - r;
            if (d < best) {
                best = d;
                along = (float(i) + h) / float(RIBBON - 1);
                twist = mix(a.w, b.w, h);
                across = q / r;
            }
        }
        float a = ink(best);
        if (a <= 0.0) continue;
        float edge = min(length(across), 1.0);
        float fold = 0.5 + 0.5 * sin(edge * 7.0 + along * 13.0);
        vec3 lit = silk * (0.16 + 0.22 * fold + 0.34 * twist * twist);
        lit += silk * backlight * (0.35 + 0.35 * fold);
        lit += (silk * 0.5 + GOLD * 0.35) * pow(edge, 5.0) * 0.7;
        col = mix(col, lit, a * mix(0.88, 0.52, along) * smoothstep(1.02, 0.86, along));
    }
    return col;
}

// Eyes, brows and a gauzy half veil, wrapped round the head so they turn with it.
vec3 face(vec2 p, vec3 col, vec4 head, vec4 chin, float size, vec3 cloth, bool turban) {
    vec2 q = (p - head.xy) / size;
    float inside = ink(length(p - head.xy) - head.z * 1.01);
    float yaw = atan(chin.x - head.x, (chin.w - head.w) * size);
    vec3 hairCol = vec3(0.030, 0.018, 0.022) + GOLD * 0.05 * soft(abs(fract(q.x * 90.0) - 0.5), 0.3);
    float round_ = sqrt(max(0.0, 1.0 - q.x * q.x / 0.00134));
    float a = asin(clamp(q.x / 0.0366, -1.0, 1.0)) - yaw;
    a -= TAU * floor(a / TAU + 0.5);
    float brow = 0.020 - 0.55 * a * a * 0.02;
    float isFace = smoothstep(1.18, 1.06, abs(a)) * smoothstep(brow + 0.003, brow - 0.001, q.y);
    if (!turban) col = mix(col, hairCol, inside * (1.0 - isFace));
    if (isFace <= 0.0) return col;
    vec2 e = vec2(abs(a) - 0.42, q.y + 0.001 - 0.004 * (abs(a) - 0.42));
    float lid = abs(e.y + 0.10 * e.x * e.x * 0.25 + 0.002) - 0.0012;
    float eye = max(lid, abs(e.x) - 0.20);
    float arch = max(abs(q.y - 0.0095 + 0.05 * e.x * e.x) - 0.0009, abs(e.x) - 0.23);
    col = mix(col, vec3(0.015, 0.008, 0.012), smoothstep(gPx / size, -gPx / size, min(eye, arch)) * 0.95 * isFace * inside);
    return col;
}

vec3 dancer(vec2 p, vec3 col, int n, vec3 backlight) {
    vec4 reach = h_reach[n];
    if (p.x < reach.x - 0.02 || p.x > reach.z + 0.02 || p.y < reach.y - 0.02 || p.y > reach.w + 0.02) return col;
    // The added zero must stay: with a constant offset the D3D compiler drops this dancer's forearms.
    int o = n * STRIDE + int(h_scene.x * 0.001);
    vec4 info = h_body[o + 26];
    float size = info.w, costume = info.z;
    vec3 cloth = clothOf(costume);
    col = ribbons(p, col, o, size, costume, backlight);

    vec4 box = h_body[o + 27];
    if (p.x < box.x - 0.05 || p.x > box.z + 0.05 || p.y < box.y - 0.05 || p.y > box.w + 0.03) return col;
    #define J(i) h_body[o + i]
    bool trousers = costume > 1.5;
    float puff = trousers ? 0.026 * size : 0.004 * size;
    vec3 vest = trousers ? vec3(0.42, 0.10, 0.03) : cloth;
    vec3 sleeve = trousers ? vec3(0.62, 0.55, 0.44) : cloth * 1.15;

    vec3 legs = vec3(1e3, 0, 0);
    for (int s = 0; s < 2; s++) {
        int l = 14 + s * 4;
        vec3 leg = join(limb(p, J(l), J(l + 1), puff), limb(p, J(l + 1), J(l + 2), puff), 0.02 * size);
        leg = join(leg, limb(p, J(l + 2), J(l + 3), 0.0), 0.008 * size);
        if (leg.x < legs.x) legs = leg;
    }
    float hidden = trousers ? 0.0 : step(J(25).y, p.y);
    vec3 legCloth = cloth * (trousers ? 0.75 + 0.45 * sin(legs.y * 7.0 + 1.0) : 0.7);
    col = mix(col, lightBody(legCloth, legs, p, size), ink(legs.x) * (1.0 - hidden));

    vec3 hair = limb(p, J(0), J(22), 0.0);
    if (!trousers) {
        hair = join(hair, limb(p, J(22), J(23), 0.0), 0.012 * size);
        hair = join(hair, limb(p, J(23), J(24), 0.0), 0.012 * size);
    }
    col = mix(col, lightBody(vec3(0.05, 0.035, 0.05), hair, p, size), ink(hair.x));

    vec3 trunk = join(limb(p, J(3), J(4), 0.0), limb(p, J(4), J(5), 0.0), 0.03 * size);
    trunk = join(trunk, limb(p, J(6), J(10), 0.0), 0.035 * size);
    trunk = join(trunk, limb(p, J(3), J(2), 0.0), 0.03 * size);
    col = mix(col, lightBody(vest, trunk, p, size), ink(trunk.x));
    vec3 skull = join(limb(p, J(0), J(1), 0.0), limb(p, J(2), vec4(J(0).xy, J(2).z * 0.86, 0.0), 0.0), 0.007 * size);
    for (int s = 0; s < 2; s++) {
        int l = 6 + s * 4;
        vec3 arm = join(limb(p, J(l), J(l + 1), 0.002 * size), limb(p, J(l + 1), J(l + 2), 0.003 * size), 0.010 * size);
        arm = join(arm, limb(p, J(l + 2), J(l + 3), 0.0025 * size), 0.006 * size);
        // Where the sleeve meets the shoulder there is no edge to catch the light.
        float seam = smoothstep(0.03, 0.10, length(p - J(l).xy) / size);
        vec3 lit = vec3(mix(min(trunk.x, arm.x), arm.x, seam), mix(trunk.yz, arm.yz, max(seam, 0.35)));
        float inFront = step(J(3).w - 0.01, J(l + 1).w);
        float over = mix(clamp(0.5 + trunk.x / gPx, 0.0, 1.0), 1.0, inFront);
        col = mix(col, lightBody(mix(vest, sleeve, seam), lit, p, size), ink(arm.x) * over);
        float cuff = abs(dot(p - J(l + 2).xy, normalize(J(l + 2).xy - J(l + 1).xy)));
        col = mix(col, GOLD * (0.45 + 0.4 * h_beat), ink(max(cuff - 0.006 * size, length(p - J(l + 2).xy) - J(l + 2).z * 1.35)));
    }
    col = mix(col, lightBody(vec3(0.30, 0.16, 0.10), skull, p, size), ink(skull.x));
    col = face(p, col, J(0), J(1), size, trousers ? vest : cloth, trousers);
    vec2 crown = p - J(0).xy - vec2(0.0, 0.018 * size);
    if (trousers) {
        vec2 t = (crown - vec2(0.0, 0.016 * size)) / size;
        float wrap = (length(t * vec2(1.0, 1.35)) - 0.047) * size;
        float cloths = 0.6 + 0.4 * sin((t.y + 0.5 * abs(t.x)) * 260.0);
        col = mix(col, lightBody(vec3(0.85, 0.72, 0.50) * cloths, vec3(wrap, t / 0.047), p, size) + GOLD * 0.5 * soft(length(t) - 0.007, 0.004), ink(wrap));
    } else {
        float band = max(abs(crown.y + 5.0 * crown.x * crown.x / size) - 0.0042 * size, length(p - J(0).xy) - J(0).z * 1.02);
        col = mix(col, GOLD * (0.42 + 0.4 * h_beat * step(abs(crown.x), 0.006 * size)), ink(band));
    }

    vec4 hip = J(5), hem = J(25);
    {
        float waistY = hip.y + 0.030 * size;
        float v = (waistY - p.y) / max(waistY - hem.y, 1e-3);
        if (v > 0.0 && v < 1.3) {
            float cx = mix(hip.x, hem.x, v * v);
            float w = mix(hip.z * 0.97, hem.z, pow(v, mix(1.55, 0.85, hem.w)));
            float yaw = info.x;
            w *= 1.0 + 0.035 * v * sin(yaw * 9.0 + v * 5.0);
            float xn = (p.x - cx) / w;
            float round_ = sqrt(max(0.0, 1.0 - xn * xn));
            float a = asin(clamp(xn, -1.0, 1.0));
            float pleat = sin(a * 9.0 - yaw * 9.0 + 1.2 * sin(v * 3.0));
            float hemY = hem.y - hem.z * 0.16 * round_ - 0.010 * size * pleat;
            float d = max((abs(xn) - 1.0) * w, hemY - p.y);
            float depth = 0.5 + 0.5 * pleat;
            vec3 skirt = vest * (0.07 + 0.16 * depth * v + 0.10 * round_);
            skirt += vest * backlight * (0.12 + 0.55 * v * depth);
            skirt += mix(EMBER, GOLD, 0.6) * pow(abs(xn), 7.0) * (0.35 + 0.5 * length(backlight));
            float border = p.y - hemY;
            skirt += GOLD * (0.42 * soft(abs(border - 0.012 * size), 0.005 * size) + 0.22 * soft(abs(border - 0.034 * size), 0.003 * size)) * (0.4 + 0.6 * depth);
            col = mix(col, skirt, ink(d));
        }
    }

    vec2 h = p - hip.xy - vec2(0, 0.022 * size);
    h.y -= h.x * tan(info.y) * 0.8;
    float belt = max(abs(h.x) - hip.z * 1.02, abs(h.y) - 0.010 * size);
    float coin = length(vec2((fract(h.x / (0.017 * size)) - 0.5) * 0.017 * size, h.y + 0.018 * size)) - 0.0055 * size;
    coin = max(coin, abs(h.x) - hip.z);
    float shine = hash(vec2(floor(h.x / (0.017 * size)) + 90.0, floor(h_scroll.w * 6.0)));
    col = mix(col, GOLD * (0.34 + 0.2 * (1.0 - abs(h.x) / hip.z)), ink(belt));
    col = mix(col, GOLD * (0.30 + shine * (0.4 + 0.9 * h_beat)), ink(coin));
    return col;
}

// ---------------------------------------------------------------- the arch we look through

vec3 frame(vec2 p, vec3 col, float glow) {
    float w = h_scene.x - 0.035;
    vec2 q = vec2(p.x * 0.42 / w, p.y - 0.42);
    float d = archway(q, 0.42, 0.53);
    float round_ = q.y > 0.0 ? atan(q.y, 0.42 - abs(q.x) + 0.25) * 9.0 : 0.0;
    if (q.y > 0.0) d += 0.020 * (1.0 - abs(sin(round_ * 1.7))) * smoothstep(0.0, 0.05, q.y);
    float a = ink(-d);
    float shade = smoothstep(-0.10, 0.0, d);
    col *= 1.0 - 0.35 * shade;
    if (a <= 0.0) return col;
    vec3 stone = vec3(0.012, 0.022, 0.060);
    vec2 t = fract(p * 11.0) - 0.5;
    float star = star8(t, 0.27);
    stone += TEAL * 0.16 * smoothstep(0.03, -0.03, star);
    stone += (GOLD * (0.10 + 0.32 * glow)) * smoothstep(0.045, 0.0, abs(star));
    stone += GOLD * (0.25 + 0.6 * glow) * (soft(abs(d - 0.010), 0.003) + 0.6 * soft(abs(d - 0.020), 0.0018));
    return mix(col, stone, a);
}

vec3 lamps(vec2 p, vec3 col) {
    float side = h_scene.x * 0.62;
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
        col += GOLD * glowHere * (0.16 + 0.16 * h_heat);
        vec2 c = fract(vec2(q.x / max(r, 0.004) * 1.6, q.y * 62.0)) - 0.5;
        float holes = smoothstep(0.05, -0.05, star8(c, 0.24));
        vec3 brass = mix(vec3(0.16, 0.085, 0.03), vec3(1.0, 0.74, 0.34) * (0.75 + 0.25 * h_beat), holes);
        col = mix(col, vec3(0.20, 0.13, 0.06), ink(chain));
        col = mix(col, brass, ink(bulb));
    }
    return col;
}

vec3 picture(vec2 p) {
    float fromFire = length((p - HEARTH - vec2(0, 0.22)) * vec2(1.0, 0.72));
    float glow = exp(-fromFire * 2.7) * (0.55 + 0.75 * h_heat + 0.45 * h_swell);

    vec3 col = sky(p);
    col = palace(p, col, glow);
    col = arcade(p, col, glow);
    col = court(p, col, glow);
    col += mix(EMBER, GOLD, 0.35) * glow * 0.20;

    vec3 backlight = mix(EMBER, GOLD, 0.6) * glow * 1.15;
    for (int i = 0; i <= DANCERS; i++) {
        if (i == int(h_behind + 0.5)) {
            vec2 f = flame(p);
            col = mix(col, fireColour(f.y), f.x * 0.96);
            col = brazier(p, col);
        }
        if (i < DANCERS) col = dancer(p, col, i, backlight);
    }
    col += embers(p);
    col = lamps(p, col);
    return frame(p, col, glow);
}

void main() {
    vec2 px = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(px.x, px.y) : max(px.x, px.y);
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
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.88)), 1.0);
}
