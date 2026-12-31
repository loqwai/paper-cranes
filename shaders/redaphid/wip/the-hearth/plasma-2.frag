#version 300 es
// @fullscreen: true
// @mobile: true
// @name: hearth plasma 2
// @tags: hearth, plasma, fire, ice, mosaic
// A coal with a cooling crust: gold runs in the cracks, and frost grows in from the edges.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-2&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks
// deep winter: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-2&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&knob_5=0.25&knob_16=0.8
// wild fire: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-2&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&knob_5=1&knob_4=0.3&knob_3=0.8&knob_7=1
// calm eclipse: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-2&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&knob_3=0.1&knob_7=0.35&knob_8=0.4&knob_12=0.9&knob_5=0.5
// Original: Ether by nimitz 2014 (https://www.shadertoy.com/view/MsjSW3), CC BY-NC-SA 3.0
//
// controllers/hearth-plasma.js reads the knobs, eases them and turns them into the p_ uniforms.
// @knob: 1 SHAPE TWIST
// @knob: 2 COLOR SPIN
// @knob: 3 FRACTAL DENSITY
// @knob: 4 WARM DEPTH
// @knob: 5 THEME ICE-FIRE
// @knob: 6 RADIATION RATE
// @knob: 7 WAVE STRENGTH
// @knob: 8 SOFTNESS
// @knob: 9 FRACTAL EVOLVE
// @knob: 10 LENS STRENGTH
// @knob: 11 DRIFT SPEED
// @knob: 12 PHOTON RING
// @knob: 13 DROP FLARE
// @knob: 14 BRIGHT LIFT
// @knob: 15 BEAT PUNCH
// @knob: 16 VOID INNER
precision highp float;

uniform vec3 iResolution;
uniform vec4 h_view;
uniform vec2 h_scene;
uniform vec4 p_music;   // loudness, swell of a drop, kick, snap, each 0..1
uniform vec4 p_turn;    // two turning angles, flow, falling clock
uniform vec4 p_fold;    // three slow fold offsets, fold density
uniform vec4 p_shape;   // fold strength, softness, lens, reach of the fire
uniform vec4 p_ring;    // ring radius, radiation phase, colour spin phase, where the void begins
uniform vec4 p_light;   // warm depth, drop flare, bright lift, beat punch

out vec4 fragColor;

// Large areas follow loudness over a second, and one long swell on a drop. The kick and the snap live on
// cracks, edges, sparks and snow. Neither can start more than three times a second.
#define LOUD (p_music.x)
// #define LOUD 0.5
#define SWELL (p_music.y)
// #define SWELL 0.0
#define KICK (p_music.z)
// #define KICK 0.0
#define SNAP (p_music.w)
// #define SNAP 0.0
#define FIRE_GLOW (0.50 + 0.55 * LOUD + 0.50 * SWELL * (1.0 + p_light.y))
#define COLD_GLOW (0.56 + 0.38 * LOUD + 0.30 * SWELL)
#define RIM_HIT (KICK * (0.4 + 2.8 * p_light.w))
#define GLINT (0.35 + 0.5 * LOUD + 2.4 * SNAP)

float gPx;
mat2 gTurnA, gTurnB;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) {
    p = fract(mod(p, 256.0) * vec2(0.1031, 0.1130));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x * 43.17);
}

float folds(vec3 p) {
    vec3 q = p * p_fold.w * (1.0 + p_fold.x * 0.3) + p_turn.z;
    float one = sin(q.x + p_fold.x + sin(q.z + p_fold.y + sin(q.y + p_fold.z)));
    vec3 h = q * 0.5 + p_fold.yzx;
    return tanh((one + 0.5 * sin(h.x + sin(h.z + sin(h.y)))) * 0.6);
}
float map(vec3 p) {
    p.xz *= gTurnA;
    p.xy *= gTurnB;
    float l = length(p);
    return l * log(l + p_shape.y) + folds(p) * p_shape.x - 1.0;
}

vec3 fire(float x) {
    vec3 c = mix(vec3(0.010, 0.004, 0.006), vec3(0.42, 0.080, 0.010), smoothstep(0.0, 0.32, x));
    c = mix(c, vec3(1.0, 0.33, 0.04), smoothstep(0.25, 0.58, x));
    c = mix(c, vec3(1.0, 0.68, 0.22), smoothstep(0.5, 0.82, x));
    return mix(c, vec3(1.0, 0.89, 0.62), smoothstep(0.8, 1.15, x));
}
vec3 ice(float x) {
    vec3 c = mix(vec3(0.004, 0.008, 0.030), vec3(0.020, 0.060, 0.260), smoothstep(0.0, 0.38, x));
    c = mix(c, vec3(0.020, 0.310, 0.400), smoothstep(0.3, 0.66, x));
    c = mix(c, vec3(0.420, 0.760, 0.880), smoothstep(0.62, 0.95, x));
    return mix(c, vec3(0.84, 0.93, 1.0), smoothstep(0.92, 1.2, x));
}

// Points that drift with the falling clock: dir -1 snow, +1 embers.
float motes(vec2 p, float size, float dir, float seed) {
    vec2 g = p / size;
    g.y -= dir * p_turn.w * 0.5;
    vec2 id = floor(g);
    float h = hash(id + seed);
    vec2 at = fract(g) - 0.5 - 0.3 * sin(vec2(h * 40.0, h * 90.0) + p_turn.z + h * 6.0);
    float r = length(at) * size;
    return step(0.62, h) * smoothstep(max(size * 0.07 * h, gPx * 1.6), 0.0, r);
}

// Distance to the nearest crack between drifting cells, and which cell this is.
vec3 cells(vec2 p) {
    vec2 id = floor(p), f = fract(p), best = vec2(0), near = vec2(0);
    float d = 9.0, e = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(i, j), o = vec2(hash(id + g), hash(id + g + 57.0));
        vec2 v = g + 0.5 + 0.38 * sin(p_turn.z + o * 12.0) - f;
        float l = dot(v, v);
        if (l < d) { d = l; best = v; near = id + g; }
    }
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(i, j), o = vec2(hash(id + g), hash(id + g + 57.0));
        vec2 v = g + 0.5 + 0.38 * sin(p_turn.z + o * 12.0) - f;
        if (dot(v - best, v - best) > 1e-4) e = min(e, dot(0.5 * (v + best), normalize(v - best)));
    }
    return vec3(e, near);
}

void main() {
    vec2 px = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(px.x, px.y) : max(px.x, px.y);
    vec2 p = h_view.xy + (gl_FragCoord.xy - 0.5 * iResolution.xy) * gPx;
    vec2 uv = p * 0.5;
    float r = length(uv);

    gTurnA = rot(p_turn.x);
    gTurnB = rot(p_turn.y);

    float pull = p_shape.z * smoothstep(0.0, 0.15, r) * smoothstep(0.9, 0.4, r);
    vec2 q = rot(pull * 0.4) * uv * (1.0 - pull * 0.3);
    float body = 0.0, crease = 0.0, d = 2.5;
    vec3 ray = normalize(vec3(q, -1.0)), at = vec3(0);
    for (int i = 0; i < 6; i++) {
        at = vec3(0, 0, 5) + ray * d;
        float rz = map(at);
        float f = clamp((rz - map(at + 0.1)) * 0.5, 0.0, 1.0);
        float near = smoothstep(2.5, 0.0, rz);
        body += near * 0.18;
        crease += near * f;
        d += min(rz, 1.0);
    }

    vec3 wide = vec3(uv * 2.1, 1.3);
    wide.xy += 0.35 * vec2(folds(wide.yzx * 0.7), folds(wide.zxy * 0.6 + 2.0));
    float sheet = folds(wide);
    float fine = folds(vec3(uv * 5.0 + 0.6 * sheet, 4.0 + body));

    float edge = p_shape.w + 0.075 * sheet + 0.018 * fine + 0.05 * (body - 0.5) - r;
    float hot = smoothstep(-0.006, 0.02, edge);
    float cool = smoothstep(0.01, -0.05, edge);
    float band = 0.12 * sin(p_ring.z + sheet * 3.0 + r * 9.0);
    float bulge = r / max(p_shape.w, 0.05);

    // Crust: cells wrapped round the ball, dark plates with fire between them, wider where the plasma is hot.
    vec2 wrap = uv * (1.0 + 0.55 * bulge * bulge) + 0.05 * vec2(sheet, fine);
    vec3 big = cells(wrap * 15.0 + 40.0);
    vec3 small = cells(wrap * 41.0 + 90.0);
    float under = 0.10 + crease * 0.62 + body * 0.30 + 0.22 * smoothstep(0.30, 0.0, r) + band;
    under -= p_light.x * 0.10 - p_light.z * 0.16;
    float molten = clamp(under + 0.25 * fine, 0.0, 1.0);
    float gapw = 0.015 + 0.55 * molten * molten;
    float crack = smoothstep(gapw, 0.0, big.x);
    float hair = smoothstep(gapw * 0.55, 0.0, small.x);
    float plate = 0.34 + 0.32 * hash(big.yz);
    float flame = under * mix(plate, 1.15, smoothstep(0.22, 0.72, molten)) + (0.16 + 0.50 * molten) * crack + 0.30 * molten * hair;
    float front = bulge - 1.15 * (1.0 - KICK);
    flame += (0.75 * RIM_HIT * exp(-front * front * 16.0) + 0.22 * KICK) * (crack + 0.4 * hair);
    flame += 0.10 * LOUD - 0.07;
    flame *= 1.0 - 0.45 * smoothstep(0.55, 1.05, bulge);
    vec3 col = fire(clamp(flame, 0.0, 1.12)) * FIRE_GLOW * hot;

    // Frost: hard little facets of ice along the ribbons, dense at the rim of the picture.
    float ribbon = pow(1.0 - abs(sheet), 4.0);
    float vein = smoothstep(0.10, 0.0, abs(sheet));
    vec3 facet = cells(vec2(uv.x + 0.4 * uv.y, uv.y * 0.9) * 19.0 + 0.8 * sheet);
    float spine = smoothstep(gPx * 11.0, 0.0, facet.x);
    float waves = (0.5 + 0.5 * sin(r * 14.0 - p_ring.y)) * smoothstep(0.05, 0.25, r) * smoothstep(1.0, 0.45, r);
    float open = 1.0 - 0.75 * smoothstep(p_ring.w, p_ring.w + 0.65, r);
    float reachin = smoothstep(0.35, 0.95, r);
    float chill = (0.12 + 0.48 * ribbon + 0.20 * vein + 0.14 * waves + 0.5 * band) * open + 0.10 * p_light.z;
    chill *= 0.72 + 0.55 * hash(facet.yz);
    chill += spine * (0.10 + 0.40 * ribbon + 0.22 * reachin + 0.60 * SNAP * step(0.6, hash(facet.yz + 3.0)));
    col += ice(clamp(chill, 0.0, 1.1)) * COLD_GLOW * cool;

    float leak = exp(min(edge, 0.0) * 13.0) * (1.0 - hot);
    col *= 1.0 - 0.9 * leak;
    col += vec3(1.0, 0.34, 0.03) * 0.34 * leak * leak * FIRE_GLOW;
    float halo = abs(r - p_ring.x - 0.03 * sheet);
    col += vec3(0.60, 0.84, 1.0) * (0.45 * exp(-halo * 170.0) + 0.06 * exp(-halo * 22.0)) * cool * (0.7 + RIM_HIT);
    col += vec3(1.0, 0.70, 0.26) * exp(-abs(edge) * 230.0) * (0.55 + RIM_HIT);

    float snow = motes(p, 0.15, -1.0, 3.0) + 0.7 * motes(p * 1.03 + 5.0, 0.085, -1.0, 17.0);
    float sparks = motes(p + 9.0, 0.11, 1.0, 41.0);
    col += vec3(0.80, 0.92, 1.0) * snow * cool * GLINT;
    col += vec3(1.0, 0.72, 0.30) * sparks * smoothstep(-0.22, -0.02, edge) * cool * GLINT * 1.6;

    col = col / (1.0 + 0.22 * max(col.r, max(col.g, col.b)));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
