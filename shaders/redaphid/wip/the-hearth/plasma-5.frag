#version 300 es
// @fullscreen: true
// @mobile: true
// @name: hearth plasma 5
// @tags: hearth, plasma, fire, ice, mosaic
// An event horizon in winter: fire in fine threads round the dark, bent up over it, and ice light bent behind.
// https://visuals.beadfamous.com/?shader=redaphid/wip/the-hearth/plasma-5&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks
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
uniform float p_orbit;  // one turn of the disc, 0..1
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

// One turn of the burning disc: threads that shear as they orbit, faded over before they wind up.
float threads(float rr, vec2 dir, float cycle) {
    float swing = 9.0 * pow(3.0 / rr, 1.5) * (cycle - 0.5);
    vec2 d = rot(swing) * dir;
    float a = folds(vec3(rr * 0.75, d * 1.25));
    float b = folds(vec3(rr * 2.3 + 0.8 * a, d * 2.0));
    float c = folds(vec3(rr * 6.0 + 1.4 * b, d * 3.1 + a));
    float line = pow(1.0 - abs(b), 3.0) * 0.75 + pow(1.0 - abs(c), 4.0) * 0.85;
    return line * (0.45 + 0.55 * smoothstep(-0.7, 0.6, a));
}

void main() {
    vec2 px = h_view.zw / iResolution.xy;
    gPx = h_scene.y > 0.5 ? min(px.x, px.y) : max(px.x, px.y);
    vec2 p = h_view.xy + (gl_FragCoord.xy - 0.5 * iResolution.xy) * gPx;
    vec2 uv = p * 0.5;
    float r = length(uv);

    float tilt = 0.17 + 0.07 * sin(p_turn.y);
    vec3 eye = 18.0 * vec3(0.0, sin(tilt), cos(tilt));
    vec3 fwd = -normalize(eye), up = normalize(vec3(0, 1, 0) - fwd * fwd.y);
    float roll = 0.22 + 0.06 * sin(p_turn.x);
    vec2 q = rot(roll) * uv;
    vec3 vel = normalize(fwd + q.x * cross(fwd, up) + q.y * up);
    vec3 pos = eye + vel * 6.0;
    float mass = 0.5 + 2.0 * p_shape.z;
    float spin2 = dot(cross(pos, vel), cross(pos, vel));

    float inner = 1.25 + 3.4 * p_ring.x;
    float outer = 5.0 + 18.0 * p_shape.w;
    float front = inner + (outer - inner) * 1.1 * (1.0 - KICK);
    vec3 col = vec3(0);
    float clear = 1.0, closest = 99.0, eaten = 0.0;
    for (int i = 0; i < 60; i++) {
        float rr = length(pos);
        closest = min(closest, rr);
        if (rr < 1.0) { eaten = 1.0; break; }
        if (rr > 19.0 && dot(pos, vel) > 0.0) break;
        float dt = clamp(0.15 * rr, 0.06, 1.6);
        vel += -1.5 * mass * spin2 * pos / (rr * rr * rr * rr * rr) * dt;
        vec3 next = pos + vel * dt;
        if (pos.y * next.y < 0.0) {
            vec3 hit = mix(pos, next, pos.y / (pos.y - next.y));
            float hr = length(hit.xz);
            if (hr > inner * 0.8 && hr < outer * 1.15) {
                vec2 dir = hit.xz / hr;
                float cycle = p_orbit, other = fract(p_orbit + 0.5);
                float w = 1.0 - abs(2.0 * cycle - 1.0);
                float t = threads(hr, dir, cycle) * w + threads(hr, dir.yx, other) * (1.0 - w);
                float rim = smoothstep(inner * 0.8, inner * 1.08, hr) * smoothstep(outer * 1.15, outer * 0.55, hr);
                float near = pow(inner / hr, 0.8);
                float beam = 1.0 + 0.45 * dot(dir.yx * vec2(-1.0, 1.0), normalize(vel.xz + 1e-4));
                float pulse = RIM_HIT * exp(-pow((hr - front) * 1.5, 2.0));
                float x = (0.10 + t * (0.62 + 0.25 * LOUD) + 0.35 * near * near) * near * beam * 1.25 + pulse * t * (h_scene.y > 0.5 ? 0.1 : 0.5);
                x += 0.12 * sin(p_ring.z + hr) - p_light.x * 0.10 + p_light.z * 0.16;
                float a = rim * clamp(0.35 + t * 1.2, 0.0, 1.0);
                col += clear * a * fire(clamp(x * 1.2 + 0.05, 0.0, 1.15)) * FIRE_GLOW * 1.5;
                clear *= 1.0 - 0.92 * a;
            }
        }
        pos = next;
    }

    // The winter behind, seen along the bent ray.
    vec3 v = normalize(vel);
    v = vec3(dot(v, cross(fwd, up)), dot(v, up), dot(v, fwd));
    vec3 wide = vec3(v.xy * 2.3, 1.3 + v.z);
    wide.xy += 0.35 * vec2(folds(wide.yzx * 0.7), folds(wide.zxy * 0.6 + 2.0));
    float sheet = folds(wide);
    float fine = folds(vec3(v.xy * 7.0 + sheet, 5.0 + v.z));
    float ribbon = pow(1.0 - abs(sheet), 4.0) * (0.75 + 0.35 * fine);
    float thread = pow(1.0 - abs(fine), 9.0);
    float open = 1.0 - 0.6 * smoothstep(p_ring.w, p_ring.w + 0.65, r);
    float chill = 0.17 + (0.66 * ribbon + 0.20 * thread * (1.0 + 1.2 * SNAP) + 0.10 * (0.5 + 0.5 * sin(r * 14.0 - p_ring.y))) * open;
    vec3 sky = ice(clamp(chill, 0.0, 1.05)) * COLD_GLOW;
    float snow = motes(p, 0.15, -1.0, 3.0) + 0.7 * motes(p * 1.03 + 5.0, 0.085, -1.0, 17.0);
    sky += vec3(0.80, 0.92, 1.0) * snow * GLINT;
    col += clear * sky * (1.0 - eaten) * smoothstep(1.2, 2.6, closest);

    // The photon ring, light that went all the way round.
    float ring = exp(-abs(closest - 1.55) * 13.0) * (1.0 - eaten);
    col += clear * vec3(1.0, 0.86, 0.62) * ring * (0.45 + 0.5 * LOUD + (h_scene.y > 0.5 ? 0.25 : 0.7) * RIM_HIT);

    col = col / (1.0 + 0.22 * max(col.r, max(col.g, col.b)));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.80)), 1.0);
}
