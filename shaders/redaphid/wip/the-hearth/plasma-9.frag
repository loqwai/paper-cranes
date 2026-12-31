#version 300 es
// @fullscreen: true
// @mobile: true
// @name: hearth plasma 9
// @tags: hearth, plasma, fire, ice, mosaic
// Fur by the fire: the strands, stars and outgoing waves of taco/clean-plasma, warm round the hearth and frosted beyond it.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-9&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks
// tiger hide: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-9&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&seed=0.618&seed2=0.755&seed3=0.892&seed4=0.029
// last ember: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-9&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&seed=0.236&seed2=0.373&seed3=0.51&seed4=0.647
// big blaze: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-9&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&seed=0.854&seed2=0.991&seed3=0.128&seed4=0.265
// woven blanket: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-9&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&seed=0.472&seed2=0.609&seed3=0.746&seed4=0.883
// snowed in: https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-9&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks&seed=0.09&seed2=0.227&seed3=0.364&seed4=0.501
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
uniform float p_pour;   // the slow clock the fur is combed on
uniform vec4 p_seed;    // the four seeds of the link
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

// Value noise in three octaves, as taco/clean-plasma combs its strands.
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
    float sum = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++) { sum += a * noise(p); p *= 2.03; a *= 0.5; }
    return sum;
}

void main() {
    vec2 px = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(px.x, px.y) : max(px.x, px.y);
    vec2 p = h_view.xy + (gl_FragCoord.xy - 0.5 * iResolution.xy) * gPx;
    vec2 uv = p * 0.5;
    float r = length(uv);

    // Each saved seed picks a place for the hearth, how big it burns, how coarse the fur is and how many waves leave it.
    vec2 hearth = (p_seed.xw - 0.5) * vec2(0.55, 0.80) + 0.03 * vec2(sin(p_turn.x), cos(p_turn.y));
    vec2 d = uv - hearth;
    float far = length(d);
    vec2 go = vec2(cos(p_pour * 0.5), sin(p_pour * 0.5));
    float comb = p_seed.z * 6.2832 + 0.8 * p_shape.z * exp(-far * 2.5);
    vec2 bend = vec2(fbm(uv * 1.7 + p_seed.xy * 30.0 + go * 0.35), fbm(uv * 1.7 + p_seed.yz * 30.0 + 9.0 - go * 0.35)) - 0.44;
    vec2 q = rot(comb) * (d + bend * mix(0.35, 1.5, p_seed.w)) * mix(2.2, 8.0, p_seed.y * p_seed.y) * vec2(1.0, 0.20) + p_seed.xw * 40.0 + 60.0;

    vec2 warp = vec2(fbm(q + go * 0.5), fbm(q + vec2(3.7, 1.3) - go.yx * 0.5));
    float fibre = fbm(q + warp * (0.5 + 1.1 * p_shape.x) + go.yx * 0.4);
    float strand = pow(abs(sin(fibre * 3.1416 * (4.0 + 2.0 * p_fold.w))), 2.5);

    float size = mix(0.20, 0.62, p_seed.x) + (p_shape.w - 0.31) * 0.9;
    float warm = 1.3 * (size - far) + 1.5 * bend.x + 0.16 * (fibre - 0.44);
    float hot = smoothstep(-0.04, 0.04, warm), cool = 1.0 - hot;
    float dusk = smoothstep(0.0, 0.22, abs(warm));
    float waves = 0.5 + 0.5 * sin(far * mix(16.0, 40.0, p_seed.x) - p_ring.y);
    float band = 0.10 * sin(p_ring.z + fibre * 6.0);
    float front = far - 1.1 * (1.0 - KICK);
    float lit = RIM_HIT * exp(-front * front * 22.0);
    if (h_scene.y > 0.5) lit *= 0.2; // a strand is wide on a tile

    float x = 0.16 + 0.50 * strand + 0.24 * smoothstep(0.0, 0.7, warm) + band + 0.28 * lit * strand;
    x = x * (0.30 + 0.70 * dusk) - p_light.x * 0.08 + p_light.z * 0.14;
    vec3 col = fire(clamp(x, 0.0, 0.88)) * min(FIRE_GLOW, 1.25) * hot;
    float chill = 0.10 + 0.42 * strand + 0.20 * waves * exp(-far * 0.6) + 0.5 * band + 0.10 * p_light.z + 0.20 * lit * strand;
    col += ice(clamp(chill * (0.30 + 0.70 * dusk) + (h_scene.y > 0.5 ? 0.08 : 0.26) * SNAP * pow(strand, 6.0) * smoothstep(0.55, 0.75, noise(uv * 5.0 + 20.0)), 0.0, 1.05)) * COLD_GLOW * cool;

    // His four-pointed stars, on the frost.
    vec2 grid = p / 0.17, id = floor(grid);
    float pick = hash(id + 3.0);
    vec2 at = (fract(grid) - 0.5 - 0.35 * (vec2(hash(id + 7.0), hash(id + 13.0)) - 0.5)) * 0.17;
    float thin = max(0.0022, gPx * 1.2);
    float star = exp(-dot(at, at) / (thin * thin * 6.0)) + 0.6 * (exp(-at.y * at.y / (thin * thin)) * exp(-abs(at.x) * 70.0) + exp(-at.x * at.x / (thin * thin)) * exp(-abs(at.y) * 70.0));
    col += vec3(0.80, 0.92, 1.0) * star * step(0.80, pick) * cool * GLINT * 0.8;
    col += vec3(1.0, 0.80, 0.42) * motes(p + 9.0, 0.11, 1.0, 41.0) * hot * GLINT;

    col = col / (1.0 + 0.22 * max(col.r, max(col.g, col.b)));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
