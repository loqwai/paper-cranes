#version 300 es
// @fullscreen: true
// @mobile: true
// @name: hearth plasma 8
// @tags: hearth, plasma, fire, ice, mosaic
// Marble that answers the music: fire and ice share every frame, gather to the seam in a build, and open on the drop.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-8&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks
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
uniform vec3 p_sway;    // lean to fire, layers drawn together, glow drawn to the seam
uniform float p_pour;   // the slow clock the marble is poured on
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
    vec3 q = p * p_fold.w * (1.0 + p_fold.x * 0.3) + p_pour;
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

// Folds bent by folds bent by folds: marble that never stops being poured. Returns the pour, one and two bend it.
float poured(vec2 q, out vec2 one, out vec2 two) {
    vec3 a = vec3(q * 0.95, 0.4 + 0.25 * sin(p_pour * 0.5));
    one = vec2(folds(a), folds(a.yxz + 3.1));
    vec3 b = vec3(q * 1.25 + 0.30 * p_shape.x * one, 2.0 + 0.25 * cos(p_pour * 0.5));
    two = vec2(folds(b), folds(b.yxz + 1.7));
    return folds(vec3(q * 1.15 + 0.26 * p_shape.x * two + 0.1 * one, 5.0));
}

void main() {
    vec2 px = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(px.x, px.y) : max(px.x, px.y);
    vec2 p = h_view.xy + (gl_FragCoord.xy - 0.5 * iResolution.xy) * gPx;
    vec2 uv = p * 0.5;
    float r = length(uv);

    float pull = p_shape.z * smoothstep(0.0, 0.15, r) * smoothstep(0.9, 0.4, r);
    vec2 q = rot(pull * 0.5) * uv * (1.0 - pull * 0.3) * 1.55;

    vec2 one, two, one0, two0;
    float middle = 0.42 * poured(vec2(0.0), one0, two0) + 0.16 * one0.x;
    float pour = poured(q, one, two);
    float grain = folds(vec3(q * 5.5 + 1.1 * two + 0.8 * one, 7.0));

    // A wandering line splits the frame and the folds bend it. Taking off their value at the centre pins the
    // border near the middle, so fire and ice both stay in view on a narrow phone.
    float lean = 0.5 + 0.75 * sin(p_pour * 0.5);
    float side = dot(uv, vec2(cos(lean), sin(lean))) * 2.2;
    float warm = side + 0.42 * pour + 0.07 * grain + 0.16 * one.x - middle + p_sway.x + (p_shape.w - 0.355) * 0.5;
    float slope = max(length(vec2(dFdx(warm), dFdy(warm))) / gPx, 0.4);
    float seam = abs(warm) / slope;
    float band = 0.12 * sin(p_ring.z + pour * 4.0 + r * 5.0);

    // Strata: every layer of the pour has its own lit edge.
    float tight = 6.2 * (1.0 + 0.45 * p_sway.y);
    float layer = warm * tight;
    float line = abs(fract(layer) - 0.5) / (tight * slope);
    float leaf = smoothstep(0.012, 0.0, line) * smoothstep(0.9, 0.25, abs(warm));
    float shade = fract(layer), step1 = clamp(tight * slope * gPx * 1.5, 0.001, 0.5);
    shade = shade < 1.0 - step1 ? shade / (1.0 - step1) : (1.0 - shade) / step1;

    // In a build the light draws in to the seam and the rest goes dark. The drop opens it again.
    float gathered = mix(1.0, 0.18 + 1.45 * exp(-warm * warm * 12.0), p_sway.z);

    float hot = smoothstep(-0.01, 0.03, warm), cool = 1.0 - hot;
    float flame = 0.05 + 0.36 * smoothstep(0.0, 1.2, warm) + 0.42 * shade * smoothstep(0.0, 0.4, warm) + 0.16 * grain * hot + band;
    float front = abs(warm) - 1.0 * (1.0 - KICK);
    float lit = RIM_HIT * exp(-front * front * 9.0);
    flame += (0.22 + 0.9 * lit) * leaf + 0.12 * LOUD - 0.06 - p_light.x * 0.10 + p_light.z * 0.16;
    vec3 col = fire(clamp(flame, 0.0, 0.90)) * min(FIRE_GLOW, 1.3) * hot * gathered;

    float waves = (0.5 + 0.5 * sin(r * 14.0 - p_ring.y)) * smoothstep(0.05, 0.25, r) * smoothstep(1.0, 0.45, r);
    float open = 1.0 - 0.6 * smoothstep(p_ring.w, p_ring.w + 0.65, r);
    float chill = 0.10 + 0.46 * smoothstep(0.1, 1.1, -warm) * open + 0.26 * (1.0 - shade) * smoothstep(0.0, 0.5, -warm) + 0.12 * grain + 0.10 * waves + 0.5 * band;
    chill += (0.26 + 0.9 * lit + 0.5 * SNAP) * leaf + 0.10 * p_light.z;
    col += ice(clamp(chill, 0.0, 1.1)) * COLD_GLOW * cool * gathered;

    col += vec3(1.0, 0.70, 0.26) * (exp(-seam * (210.0 - 90.0 * KICK)) * (0.6 + 1.1 * RIM_HIT) + (0.12 + 0.55 * p_sway.z) * exp(-seam * 34.0));

    float snow = motes(p, 0.15, -1.0, 3.0) + 0.7 * motes(p * 1.03 + 5.0, 0.085, -1.0, 17.0);
    float sparks = motes(p + 9.0, 0.11, 1.0, 41.0);
    col += vec3(0.80, 0.92, 1.0) * snow * cool * GLINT;
    col += vec3(1.0, 0.80, 0.42) * sparks * hot * GLINT;

    col = col / (1.0 + 0.22 * max(col.r, max(col.g, col.b)));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
