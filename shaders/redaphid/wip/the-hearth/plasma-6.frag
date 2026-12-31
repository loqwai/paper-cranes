#version 300 es
// @fullscreen: true
// @mobile: true
// @name: hearth plasma 6
// @tags: hearth, plasma, fire, ice, mosaic
// Plasma over the whole frame with no edge and no centre: warm and cold silk drifting through each other. After taco/clean-plasma.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-6&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks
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

void main() {
    vec2 px = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(px.x, px.y) : max(px.x, px.y);
    vec2 p = h_view.xy + (gl_FragCoord.xy - 0.5 * iResolution.xy) * gPx;
    vec2 uv = p * 0.5;
    float r = length(uv);

    float warp = 0.55 * p_shape.x;
    vec3 a = vec3(uv * 0.85, 0.7);
    vec2 one = vec2(folds(a), folds(a.yxz + 3.1));
    vec2 q = uv * (1.35 - 0.25 * p_shape.z) + 0.13 * one;
    q = rot(0.35 * sin(p_turn.x)) * q;

    // Six steps through the folds, each catching light on its slope, as the plasma shaders do.
    float silk = 0.0, body = 0.0, d = 0.0;
    vec3 ray = normalize(vec3(q, -1.1));
    for (int i = 0; i < 6; i++) {
        vec3 at = vec3(q * 1.5, 2.0) + ray * d;
        at.xy += warp * 0.22 * vec2(sin(at.z * 2.0 + p_turn.y), cos(at.z * 1.7 + p_turn.x));
        float n = folds(at);
        float f = clamp((n - folds(at + 0.10)) * 1.9, 0.0, 1.0);
        float near = smoothstep(1.1, -0.7, n);
        silk = silk * (0.62 + 0.7 * f) + near * f * 0.85;
        body += near * 0.16;
        d += 0.10 + 0.16 * near;
    }
    vec2 two = vec2(folds(vec3(q.yx * 1.3 + one, 4.0)), folds(vec3(q * 1.2 - one.yx, 8.0)));
    float fine = folds(vec3(rot(0.9) * q * 3.6 + 1.5 * two, 6.0 + body));
    float thread = pow(1.0 - abs(fine), 6.0);

    float warm = 0.62 * one.x + 0.40 * two.x + 0.30 * folds(vec3(q * 1.1 + 0.3 * one.y, 9.0)) + (p_shape.w - 0.31) * 1.8 - 0.22;
    float hot = smoothstep(-0.07, 0.07, warm), cool = 1.0 - hot;
    float dusk = smoothstep(0.0, 0.34, abs(warm));
    float band = 0.12 * sin(p_ring.z + body * 5.0);
    float front = abs(warm) - 1.1 * (1.0 - KICK);
    float lit = RIM_HIT * exp(-front * front * 9.0);

    float x = 0.10 + 0.52 * silk + 0.30 * body + 0.16 * thread + band + (h_scene.y > 0.5 ? 0.06 : 0.30) * lit * thread;
    x = x * (0.45 + 0.55 * dusk) - p_light.x * 0.06 + p_light.z * 0.12;
    vec3 col = fire(clamp(x, 0.0, 0.86)) * min(FIRE_GLOW, 1.25) * hot;
    col += ice(clamp(x * 0.95 + (h_scene.y > 0.5 ? 0.12 : 0.4) * SNAP * thread * dusk, 0.0, 1.08)) * COLD_GLOW * 1.1 * cool;

    float snow = motes(p, 0.15, -1.0, 3.0) + 0.7 * motes(p * 1.03 + 5.0, 0.085, -1.0, 17.0);
    float sparks = motes(p + 9.0, 0.11, 1.0, 41.0);
    col += vec3(0.80, 0.92, 1.0) * snow * cool * GLINT + vec3(1.0, 0.80, 0.42) * sparks * hot * GLINT;

    col = col / (1.0 + 0.22 * max(col.r, max(col.g, col.b)));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
