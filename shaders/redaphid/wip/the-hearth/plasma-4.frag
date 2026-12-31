#version 300 es
// @fullscreen: true
// @mobile: true
// @name: hearth plasma 4
// @tags: hearth, plasma, fire, ice, mosaic
// Aurora over a bed of coals: tall curtains of cold light, tongues of plasma reaching up for them.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-4&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks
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
uniform float p_rise;   // height of the flames; steady on a mosaic tile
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

    float ground = -0.5 + p_shape.w * 0.85;
    float sheet = folds(vec3(uv.x * 1.5, uv.y * 0.45, 1.3));
    float sway = folds(vec3(uv.x * 0.8 + 3.0, uv.y * 0.3, 4.0));

    // Curtains: three hanging sheets, each a bright hem with rays running up from it.
    vec3 col = ice(0.05 + 0.10 * smoothstep(0.6, -0.4, uv.y));
    float open = 1.0 - 0.5 * smoothstep(p_ring.w, p_ring.w + 0.65, abs(uv.x));
    for (int i = 0; i < 3; i++) {
        float k = float(i);
        float x = uv.x * (1.0 + 0.18 * k) + 0.7 * k;
        float hem = -0.06 + 0.13 * k + 0.15 * folds(vec3(x * 1.1, 0.3 * k, 2.0 + k)) + 0.05 * sway;
        float up = uv.y - hem;
        float bend = x + 0.06 * sin(x * 7.0 + p_turn.z + k) + 0.10 * up * sway;
        float rays = 0.55 + 0.45 * folds(vec3(bend * 7.0, 0.5 * k, 6.0 + k));
        float fine = 0.6 + 0.4 * folds(vec3(bend * 21.0, 1.0 * k, 9.0));
        float drape = smoothstep(-0.012, 0.012, up) * exp(-max(up, 0.0) * (5.5 - 2.2 * rays));
        float lit = drape * (0.30 + 0.70 * rays * fine);
        float foot = exp(-abs(up) * 85.0) * (0.5 + 0.5 * rays);
        float bandk = 0.12 * sin(p_ring.z + k * 2.0 + x * 5.0);
        col += ice(clamp((0.70 + 0.35 * LOUD) * lit + (0.30 + 0.7 * SNAP) * foot + bandk * drape, 0.0, 1.05)) * COLD_GLOW * open * (0.95 - 0.22 * k) * (0.75 + 0.5 * p_light.z);
    }

    // Tongues of plasma: the folds stretched upward and pulled thinner as they rise.
    float rise = uv.y - ground;
    float lift = max(rise, 0.0);
    vec2 t = vec2(uv.x * (5.0 + 1.5 * lift) + 0.35 * sheet, uv.y * 1.2);
    t.x += 0.10 * sin(uv.y * 16.0 - p_turn.z * 2.0 + uv.x * 9.0) * smoothstep(0.0, 0.25, lift);
    float roll = folds(vec3(t.x, t.y - p_turn.z / max(p_fold.w, 0.5), 3.0));
    float curl = folds(vec3(t.x * 2.6 + 0.9 * roll, t.y * 2.2 - 2.0 * p_turn.z / max(p_fold.w, 0.5), 5.0));
    float tall = 0.20 + 0.20 * p_shape.x * (0.5 + 0.5 * sheet);
    float lick = folds(vec3(t.x * 5.0 + 1.2 * curl, t.y * 3.6 - 3.0 * p_turn.z / max(p_fold.w, 0.5), 8.0));
    float tongue = p_rise + 0.40 * roll + 0.40 * curl + 0.30 * lick - lift / tall;
    float hot = smoothstep(0.0, 0.10, tongue);
    float band = 0.10 * sin(p_ring.z + roll * 3.0);
    float inner = smoothstep(0.55, 0.0, abs(curl + 0.4 * lick));
    float flame = 0.08 + tongue * 0.52 + 0.26 * inner * smoothstep(0.0, 0.5, tongue) + 0.10 * lick + band - p_light.x * 0.10 + p_light.z * 0.12;
    col = mix(col, fire(clamp(flame, 0.0, 1.05)) * FIRE_GLOW, hot);
    float leak = exp(-lift * 6.0) * (1.0 - hot);
    col *= 1.0 - 0.9 * leak;
    col += vec3(1.0, 0.34, 0.03) * 0.34 * leak * leak * FIRE_GLOW;

    // Coals.
    float bed = smoothstep(0.03, -0.02, rise + 0.03 * curl);
    float deep = 1.0 + 1.8 * max(-rise, 0.0);
    vec3 coal = cells(vec2(uv.x, uv.y * 1.7) * 30.0 / deep + 30.0);
    float glow = 0.5 + 0.5 * folds(vec3(uv * 2.2, 8.0));
    float gapw = 0.03 + 0.42 * glow * glow;
    float crack = smoothstep(gapw, 0.0, coal.x);
    float heat = 0.08 + 0.34 * glow * hash(coal.yz) + (0.18 + 0.52 * glow) * crack + 0.55 * RIM_HIT * crack + 0.10 * LOUD - 0.05;
    col = mix(col, fire(clamp(heat, 0.0, 1.0)) * FIRE_GLOW, bed);

    float snow = motes(p, 0.15, -1.0, 3.0) + 0.7 * motes(p * 1.03 + 5.0, 0.085, -1.0, 17.0);
    float sparks = motes(p + 9.0, 0.11, 1.0, 41.0);
    float cool = (1.0 - hot) * (1.0 - bed);
    col += vec3(0.80, 0.92, 1.0) * snow * cool * GLINT;
    col += vec3(1.0, 0.72, 0.30) * sparks * smoothstep(0.55, 0.0, lift) * cool * GLINT * 1.6;

    col = col / (1.0 + 0.22 * max(col.r, max(col.g, col.b)));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
