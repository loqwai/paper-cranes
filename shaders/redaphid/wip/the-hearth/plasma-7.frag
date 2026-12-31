#version 300 es
// @fullscreen: true
// @mobile: true
// @name: hearth plasma 7
// @tags: hearth, plasma, fire, ice, mosaic
// A winter poster: the bands of plasma-knobs cut flat and bold, frost against ember, inked in black.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-7&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks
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
uniform float p_pour;   // the slow clock, for tiles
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

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) {
    p = fract(mod(p, 256.0) * vec2(0.1031, 0.1130));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x * 43.17);
}

float folds(vec3 p) {
    vec3 q = p * p_fold.w * (1.0 + p_fold.x * 0.3) + (h_scene.y > 0.5 ? p_pour : p_turn.z);
    float one = sin(q.x + p_fold.x + sin(q.z + p_fold.y + sin(q.y + p_fold.z)));
    vec3 h = q * 0.5 + p_fold.yzx;
    return tanh((one + 0.5 * sin(h.x + sin(h.z + sin(h.y)))) * 0.6);
}

vec3 fire(float x) {
    vec3 c = mix(vec3(0.010, 0.004, 0.006), vec3(0.42, 0.055, 0.008), smoothstep(0.0, 0.32, x));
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

void main() {
    vec2 px = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(px.x, px.y) : max(px.x, px.y);
    vec2 p = h_view.xy + (gl_FragCoord.xy - 0.5 * iResolution.xy) * gPx;
    vec2 uv = p * 0.5;
    float r = length(uv);

    vec3 a = vec3(uv * 0.55, 0.7);
    vec2 one = vec2(folds(a), folds(a.yxz + 3.1));
    vec2 q = uv + 0.16 * p_shape.x * one;
    vec2 swing = h_scene.y > 0.5 ? vec2(p_pour, p_pour * 0.5) : p_turn.xy;
    vec2 c1 = 0.42 * vec2(sin(swing.x), 0.6 * cos(swing.y));
    // Layers that glide on one screen flash past on a tile, so a tile runs on the slow clock.
    float flow = h_scene.y > 0.5 ? p_pour : p_turn.z;
    float wave = sin(length(q - c1) * 9.0 - flow) + sin(length(q + c1.yx * vec2(1.6, 0.8)) * 7.0 + flow * 0.5) + 0.8 * sin(q.x * 5.0 + 2.0 * one.y);
    float warm = 0.40 * wave + (p_shape.w - 0.31) * 1.6 - 0.10;

    const float N = 3.2;
    float slope = max(length(vec2(dFdx(warm), dFdy(warm))) / gPx, 0.3);
    float v = warm * N, id = floor(v), f = fract(v);
    float edge = min(f, 1.0 - f) / (N * slope);
    float ink = smoothstep(0.005, 0.005 + 1.5 * gPx, edge);
    float hot = step(0.0, id);
    float rank = hot > 0.5 ? id : -id - 1.0;
    float depth = f;
    if (hot < 0.5) depth = 1.0 - f;

    // Grain in each flat: needles of frost, or glow banked against the lower edge.
    float needle = pow(1.0 - abs(folds(vec3(uv.x * 9.0 + uv.y * 4.0, uv.y * 7.0 - uv.x * 3.0, id))), 7.0);
    float ember = pow(1.0 - abs(folds(vec3(uv * 6.0, id + 4.0))), 5.0);
    float lead = rank - 4.0 * (1.0 - KICK);
    float lit = RIM_HIT * exp(-lead * lead * 0.9);
    float band = 0.10 * sin(p_ring.z + rank * 2.0);

    float x = 0.24 + 0.62 * (1.0 - exp(-0.42 * rank)) + 0.11 * (1.0 - depth) + band - p_light.x * 0.08 + p_light.z * 0.16;
    vec3 col = fire(clamp(x + 0.10 * ember, 0.0, 0.84)) * min(FIRE_GLOW, 1.25) * hot;
    col += ice(clamp(x + (0.16 + (h_scene.y > 0.5 ? 0.15 : 0.6) * SNAP) * needle, 0.0, 1.02)) * COLD_GLOW * 1.1 * (1.0 - hot);
    col *= mix(0.03, 1.0, ink);

    // Beside the ink, a bright cut edge that takes the kick band by band.
    float cut = smoothstep(0.016, 0.007, edge) * ink;
    vec3 leaf = hot > 0.5 ? vec3(1.0, 0.74, 0.30) : vec3(0.62, 0.88, 1.0);
    col += leaf * cut * (0.12 + 0.12 * LOUD + (h_scene.y > 0.5 ? 0.2 : 1.3) * lit);
    float seam = abs(warm) / slope;
    col += vec3(1.0, 0.72, 0.28) * exp(-seam * 120.0) * (0.55 + (h_scene.y > 0.5 ? 0.25 : 0.9) * RIM_HIT);

    float snow = motes(p, 0.15, -1.0, 3.0) + 0.7 * motes(p * 1.03 + 5.0, 0.085, -1.0, 17.0);
    col += vec3(0.80, 0.92, 1.0) * snow * (1.0 - hot) * GLINT;

    col = col / (1.0 + 0.22 * max(col.r, max(col.g, col.b)));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
