// @fullscreen: true
// GENERATED from silk-parts/silk-5.glsl by scripts/hearth-silk-build.mjs. Edit the parts.
// @mobile: true
// @tags: hearth, mosaic, fire, silk, mandala
// @name: hearth silk 5
// The whirling skirt: seen from above, a dancer's skirt opens until it is a mandala the size of the wall.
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

uniform float hs_her;   // her own turn, twice as fast as the cloth
uniform vec4 hs_whirl;  // turn of the cloth, hem radius, how far open, arm's reach

float petalRing(float u, float a, float n, float at, float tall) {
    float f = abs(fract(a / 6.28318 * n) - 0.5) * 2.0;
    return u - at - tall * pow(max(0.0, 1.0 - f), 0.62) ;
}

// One tier of cloth. u: 0 waist .. 1 hem. Gives colour; ridges run along the pleats and curl with the turn.
vec3 tier(float u, float a, float upright, float n, vec3 dye, vec3 light, vec3 trim, float glow) {
    float pleat = sin(a * n + 0.7 * sin(a * 8.0));
    float fine = sin(a * n * 3.0 + u * 5.0);
    float lit = 0.5 + 0.36 * pleat + 0.04 * fine;
    vec3 col = mix(dye * 0.42, mix(dye, light, 0.45), lit * lit) * (0.75 + 0.5 * glow);

    float d = petalRing(u, a, 16.0, 0.56, 0.20);
    col = mix(col, light * (0.35 + 0.5 * lit), smoothstep(0.004, -0.004, d) * smoothstep(0.50, 0.56, u) * 0.75);
    col = mix(col, trim, 0.8 * smoothstep(0.012, 0.005, abs(d)) * smoothstep(0.52, 0.56, u));
    float e = petalRing(u, a + 0.19635, 16.0, 0.60, 0.07);
    col = mix(col, dye * 0.5, smoothstep(0.004, -0.004, e) * smoothstep(0.555, 0.565, u) * 0.8);

    // A row of stars, a row of drops, then the hem.
    vec2 g = vec2(fract(upright / 6.28318 * 32.0) - 0.5, (u - 0.845) * 5.6);
    float s = star8(g, 0.27);
    col = mix(col, trim * 0.95, smoothstep(0.03, -0.03, s));
    col = mix(col, dye * 0.6, smoothstep(0.03, -0.03, star8(g, 0.12)));
    col = mix(col, trim, 0.9 * (smoothstep(0.007, 0.003, abs(u - 0.785)) + smoothstep(0.007, 0.003, abs(u - 0.905))));
    col = mix(col, trim * (0.7 + 0.4 * lit), smoothstep(0.952, 0.960, u) * smoothstep(1.0, 0.99, u));
    float drops = length(vec2(fract(upright / 6.28318 * 64.0) - 0.5, (u - 0.930) * 26.0));
    col += trim * (0.6 + 0.4 * hs_spark) * smoothstep(0.36, 0.22, drops);
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float t = hs_time, warmth = 0.85 + 0.35 * hs_swell;
    float r = length(p), a = atan(p.y, p.x);
    float R = hs_whirl.y, open = hs_whirl.z, turn = hs_whirl.x;

    // Courtyard floor in firelight, seen until the skirt covers it.
    vec2 g = fract(p / 0.19 + 0.5) - 0.5;
    float st = star8(g, 0.30);
    float ring = exp(-abs(r - R) * 3.0);
    vec3 col = mix(vec3(0.012, 0.045, 0.085), vec3(0.018, 0.115, 0.135), inside(st * 0.19));
    col += GOLD * 0.22 * smoothstep(0.04, 0.015, abs(st));
    col = snowfield(col * (0.55 + 1.1 * ring), p, mix(0.50, 0.95, smoothstep(0.7, 1.5, hs_half)), vec3(0.42, 0.55, 0.72) + vec3(0.40, 0.18, 0.04) * ring);
    col += vec3(0.42, 0.22, 0.03) * ring * ring * 0.5 * warmth;
    float flick = fbm(vec2(a * 2.546, r * 3.0 - t * 0.5) + 3.0);
    col *= smoothstep(-0.02, 0.16, r - R * 1.02) * 0.6 + 0.4;

    // Three tiers, the lowest and widest first; each trails the one above it.
    for (int k = 0; k < 3; k++) {
        float f = float(k);
        float size = R * (1.0 - 0.32 * f);
        float wave = 1.0 + (0.020 * sin(a * 8.0 - turn * 8.0 + t * 0.9 + f) + 0.026 * sin(a * 5.0 - turn * 5.0 - t * 0.6) + 0.012 * sin(a * 13.0 - turn * 13.0 + t * 1.1)) * (1.0 - 0.45 * open);
        float u = r / (size * wave);
        if (u > 1.0 + px / size) continue;
        float held = a - turn + f * 0.19635 + (2.0 - f) * 0.12, pull = 0.95 - 0.45 * open, sway = 0.10 * sin(t * 0.5 + f * 1.3);
        float b = held + pull * u * u + sway * u;
        float upright = held + pull * 0.714 + sway * 0.845;
        vec3 dye = k == 0 ? vec3(0.78, 0.20, 0.035) : k == 1 ? vec3(0.03, 0.34, 0.37) : vec3(0.06, 0.12, 0.46);
        vec3 light = k == 0 ? vec3(1.0, 0.56, 0.16) : k == 1 ? vec3(0.28, 0.78, 0.72) : vec3(0.30, 0.50, 0.92);
        float glow = 0.5 + 0.5 * sin(a - 0.9 + 0.35 * sin(t * 0.2));
        vec3 cloth = tier(u, b, upright, 32.0, dye, light, GOLD * 0.95, glow) * warmth;
        // The tier above lies on this one and shades it.
        float above_ = k < 2 ? R * (1.0 - 0.32 * (f + 1.0)) : 0.0;
        cloth *= 1.0 - 0.62 * smoothstep(0.10 * R, 0.0, r - above_) * step(0.001, above_);
        cloth *= 0.70 + 0.30 * smoothstep(0.0, 0.5, u);
        col = mix(col, cloth, clamp(0.5 - (u - 1.0) * size / px, 0.0, 1.0));
    }

    // Waist sash, then her.
    float reach = hs_whirl.w;
    vec2 q = rot(hs_her) * p / reach;
    float waist = length(q) - 0.36;
    col = mix(col, col * 0.35, smoothstep(0.35, 0.0, waist) * 0.7);
    col = mix(col, GOLD * (0.55 + 0.25 * sin((a - hs_her) * 24.0)), clamp(0.5 - waist * reach / px, 0.0, 1.0));
    vec4 her = aboveDancer(q, rot(hs_her) * vec2(0.6, 0.8), reach);
    col = mix(col, her.rgb, her.a);

    // The hearth: a small fire in a brass bowl, carried on her head at the still centre of the turn.
    float bowl = 0.38 * reach;
    col += vec3(0.85, 0.36, 0.08) * exp(-r / reach * 1.9) * 0.55 * warmth;
    col *= 1.0 - 0.5 * smoothstep(bowl * 1.25, bowl, r) * step(bowl, r);
    float wave_ = 0.5 + 0.5 * cos((a - hs_her) * 12.0);
    vec3 brass = GOLD * (0.42 + 0.34 * smoothstep(bowl * 0.70, bowl, r) + 0.10 * wave_);
    brass = mix(brass, vec3(0.05, 0.02, 0.015), smoothstep(bowl * 0.80, bowl * 0.74, r));
    col = mix(col, brass, inside(r - bowl));
    vec2 way = p / max(r, 1e-3);
    float tongue = fbm(way * 1.5 + vec2(r / bowl * 1.6 - t * 1.1, t * 0.3)) * 0.6 + fbm(p / bowl * 2.2 + vec2(t * 0.4, -t * 0.5)) * 0.4;
    float fire = clamp((0.62 + 0.10 * hs_swell - r / bowl) * 1.6 + (tongue - 0.45) * 1.7, 0.0, 1.0) * smoothstep(1.05, 0.70, r / bowl);
    col = col * (1.0 - 0.9 * smoothstep(0.05, 0.5, fire)) + fireColor(fire) * 1.1 * warmth;

    col += (EMBER + GOLD) * embers(p) * 0.4 * (0.6 + 0.8 * hs_spark);
    col += vec3(0.80, 0.88, 0.96) * snow(p + 5.3, 0.4) * 0.32 * smoothstep(0.15, 0.6, r);
    col *= 1.0 - 0.28 * smoothstep(0.5, 1.2, r);
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
