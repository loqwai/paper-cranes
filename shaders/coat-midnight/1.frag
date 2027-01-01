// @fullscreen: true
// @mobile: true
// @favorite: true
// @name: coat midnight
// @tags: the-coat, new-year, story, rave
// https://visuals.beadfamous.com/?shader=coat-midnight/1&wavelet=true&controller=wavelet-ease&controller=coat-midnight&fullscreen=true
//
//  THE COAT, AT MIDNIGHT. One figure in a big fur coat, six acts, one continuous story:
//  ARRIVAL, GLOW, SANDSTORM, TEMPLE, SHATTER, ETERNITY, and round again. Notes: coat-midnight.md.
//  controllers/coat-midnight.js decides what is on; this file only paints it.
//
//  The fur is six overlapping tiers and each tier is one wavelet octave: hem = sub bass, collar = highs.
//  The dials marked @fixed are compiled in from the link: a phone only compiles the choices its sticker made.
//  Stickers carry links to this file: never change what an existing dial number draws. Add a number instead.

uniform float cm_on, cm_dt, cm_nye;
uniform float cm_vLit, cm_vSky, cm_vStorm, cm_vTemple, cm_vShatter, cm_vOpen, cm_vLoop, cm_vTrail;
uniform float cm_pWind, cm_pFall, cm_pSwirl, cm_pSpin, cm_pBlow, cm_pLoop;
uniform float cm_hA, cm_hB, cm_hS;
uniform float cm_pFly, cm_rush, cm_wub, cm_vDune, cm_vHoop;      // the flight: see FLIGHT
uniform float cm_e0, cm_e1, cm_e2, cm_e3, cm_e4, cm_e5;      // the bands, fast: they move the fur
uniform float cm_g0, cm_g1, cm_g2, cm_g3, cm_g4, cm_g5;      // the bands, slow to let go: they light it
uniform float cm_loud, cm_bass, cm_kick, cm_snare, cm_ring, cm_melody, cm_build, cm_burst;
uniform float cm_t0, cm_t1, cm_t2, cm_t3, cm_t4, cm_t5, cm_sub, cm_gust, cm_wild, cm_tilt, cm_pStream;   // the heavy ones: what moves the coat itself
uniform float cm_cen, cm_flux, cm_ent, cm_rough, cm_crest, cm_kurt, cm_skew, cm_roll, cm_spread;
uniform float cm_hh, cm_mm, cm_ss, cm_hourW, cm_fill, cm_turn, cm_count, cm_tick, cm_gold, cm_year, cm_yearW;

uniform float cm_fur;      // @fixed 1 curl, 2 leopard, 3 chevron, 4 sequin, 5 patchwork
uniform float cm_hair;     // @fixed 1 top hat, 2 mane, 3 spikes, 4 hood, 5 crown
uniform float cm_sky;      // @fixed 1 skyline, 2 moon, 3 aurora, 4 fireworks, 5 galaxy
uniform float cm_halo;     // @fixed 1 sunburst, 2 runes, 3 orbit, 4 crescent
uniform float cm_lining;   // @fixed 1 galaxy, 2 silk, 3 molten, 4 champagne
uniform float cm_trim;     // @fixed 1 buttons, 2 chain, 3 bow tie, 4 epaulettes
uniform float cm_seed;     // @fixed moves the stars, the dunes and the locks
#define IS(u, n) (abs(u - n) < .5)

#define PI  3.14159265
#define TAU 6.28318531
#define ON  .004
#define HALO (.53 * (1. - .12 * cm_build))
#define N(n) (n + min(iFrame, 0))    // a loop the D3D compiler cannot unroll: unrolled, this file takes twice as long to compile

// what the picture reads: the controller's values, or plain ones when the file is opened without it
float vLit, vSky, vStorm, vTemple, vShatter, vOpen, vLoop, pWind, pStream, pFall, pSwirl, pSpin, pBlow, pLoop;
float e0, e1, e2, e3, e4, e5, g0, g1, g2, g3, g4, g5;
float HIT, CEN, FLUX, ENT, CREST, FILL;
vec3 HEM, TOPS, COAT, DEEP, LIGHT, NEON, GOLD, AMBER, NIGHT;   // linear light; the fur runs from HEM to TOPS
float pFly, vDune, vHoop;
float TURN, FAR;                                              // where this pixel lies from the halo: turns clockwise from the top, and distance
vec3 AIR;                                                     // the haze of the place we fly through
float PUSH;                                                   // 0..1 after each kick, eased out: how far the waves have been pushed on
float STRAND;                                                 // the hair at this pixel: 0 in the dark between locks, 1 on a lit strand
vec3 KEY;                                                     // the light this act throws on the coat

float band(float i) { i = clamp(i, 0., 5.); return dot(vec3(e0, e1, e2), max(vec3(0), 1. - abs(i - vec3(0, 1, 2)))) + dot(vec3(e3, e4, e5), max(vec3(0), 1. - abs(i - vec3(3, 4, 5)))); }
float glow(float i) { i = clamp(i, 0., 5.); return dot(vec3(g0, g1, g2), max(vec3(0), 1. - abs(i - vec3(0, 1, 2)))) + dot(vec3(g3, g4, g5), max(vec3(0), 1. - abs(i - vec3(3, 4, 5)))); }

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float h11(float x) { x = fract(x * .1031); x *= x + 33.33; return fract(x * (x + x)); }
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p) {                                            // value noise, its four corners hashed together
    vec2 i = floor(p), f = fract(p);
    f *= f * (3. - 2. * f);
    vec4 a = fract((i.x + vec4(0, 1, 0, 1)) * .1031), b = fract((i.y + vec4(0, 0, 1, 1)) * .1031), d = a * (a + 2. * b + 66.66) + b * 33.33;
    vec4 h = fract((a + b + 2. * d) * (a + d));
    vec2 y = mix(h.xy, h.zw, f.y);
    return mix(y.x, y.y, f.x);
}
// One grain per cell, kept inside its cell so no neighbours are needed. `keep` is the share of cells lit.
float grains(vec2 uv, float keep, float tw) {
    vec3 h = h32(floor(uv));
    vec2 o = fract(uv) - .5 - (h.xy - .5) * .55;
    return step(1. - keep, fract(h.z * 7.13)) * smoothstep(.2, .02, length(o)) * (.55 + .45 * sin(tw + h.z * 44.));
}
float dust(vec2 uv, float size, float keep, float tw) {        // two sizes of grain
    float g = 0.;
    for (int i = 0; i < N(2); i++) g += grains(i < 1 ? uv : uv * size + 11., keep, tw * (i < 1 ? 1. : 1.3)) * (i < 1 ? 1. : .7);
    return g;
}
float seg(vec2 p, vec2 a, vec2 b) { vec2 v = b - a, w = p - a; return length(w - v * clamp(dot(w, v) / dot(v, v), 0., 1.)); }
float disc(vec2 p, float r) { return smoothstep(.007, -.007, length(p) - r); }

// Violet light over gold sums to pink. Whichever of red and blue is the lesser gives way.
vec3 noMagenta(vec3 c) {
    float r = min(c.r, max(c.g, .42 * c.b)), b = min(c.b, max(c.g, .1 * c.r));
    float blue = smoothstep(-.25, .25, (c.b - c.r) / (c.b + c.r + 1e-4));
    return vec3(mix(c.r, r, blue), c.g, mix(b, c.b, blue));
}

// Every act lights the same coat its own way: moon, teal, amber sand, copper glyphs, a split prism, gold.
// Light only, on the tips and the edges: the colour of the fur belongs to the sticker.
vec3 keyLight(float u) {
    float t = abs(fract(u * .5) - .5) * 2.;                   // red to violet and back, so never through magenta
    vec3 prism = vec3(smoothstep(.55, .2, t) + .25 * smoothstep(.85, 1., t), smoothstep(.02, .38, t) * smoothstep(.9, .6, t), smoothstep(.5, .75, t));
    return mix(KEY, prism * 1.1, vShatter);
}

// ── FUR ──────────────────────────────────────────────────────────────────────────────────
// T counts tiers down from the collar, nx runs -1..1 across the garment.
float heft(float i) { i = clamp(i, 0., 5.); return dot(vec3(cm_t0, cm_t1, cm_t2), max(vec3(0), 1. - abs(i - vec3(0, 1, 2)))) + dot(vec3(cm_t3, cm_t4, cm_t5), max(vec3(0), 1. - abs(i - vec3(3, 4, 5)))); }
// Motion only goes forward. The wind carries waves down the coat, and each kick pushes them on by exactly one wavelength
// (hits are at least .42 s apart), so a new kick cannot be seen as a jump and nothing ever runs back.
float crest(float x) { return pow(.5 + .5 * cos(TAU * (x - PUSH - pStream * .12)), 5.); }
float hang(float i, float s) {                                // how far tier i hangs over the one below, in tiers
    float lock = abs(fract(s * .5 + h11(i * 3.7 + 1.)) - .5) * 2.;
    float len = .2 + .22 * vn(vec2(s * .9, i * 7.3 + cm_seed * 9.)) + .6 * heft(5. - i) + .5 * vShatter;
    return min(len, .98) * (1. - .6 * lock);
}
struct Lock { float id, v, shade, s; };                       // which tier shows here, root to tip, its shadow, strand coordinate
Lock lockAt(float T, float nx, float side) {
    float s = asin(clamp(nx, -.998, .998)) * 9. + side * 31.;
    s += (.12 + .8 * cm_gust) * sin(T * 1.5 + s * .22 - pStream * .8);       // the wind leans the strands, in long waves that roll down
    float i = floor(T), f = T - i, L = hang(i - 1., s);
    float over = step(f, L) * step(.5, i);
    float own = hang(i, s);
    return Lock(i - over, over > .5 ? (1. + f) / (1. + L) : f / (1. + own), over > .5 ? 1. : mix(.12, 1., smoothstep(0., .42, f - L * step(.5, i))), s);
}
vec3 fur(Lock k, float T, float nx, float frost) {
    float v = k.v, s = k.s, g = glow(5. - k.id);
    float curl = (.1 + .35 * ENT + 1.1 * cm_wild) * sin(v * 4. + k.id * 2. + s * .4 - pStream * .9), flow = pStream * .7;   // and light streams along the hair, root to tip
    float st = vn(vec2(s * 3.1 + 1.4 * curl, v * 2.2 - flow + k.id * 5.)), fine = vn(vec2(s * 10. + 2. * curl, v * 3.5 - flow * 1.6 + k.id * 9.));
    float hair = .55 * st + .45 * fine, shade = k.shade, round_ = .3 + .7 * sqrt(max(0., 1. - nx * nx));
    vec3 body = mix(TOPS, HEM, clamp(k.id * .2, 0., 1.)), tip = mix(body * 2.1, LIGHT, .16 + .3 * frost);

    if (IS(cm_fur, 1.)) {                                     // tight curls, each a little spiral
        vec2 c = vec2(s * .62, T * 2.7);
        c.x += .5 * mod(floor(c.y), 2.);
        vec2 f = fract(c) - .5;
        float r = length(f), a = atan(f.y, f.x);
        hair = .25 + .75 * smoothstep(-.6, .9, sin(r * 21. - a + TAU * h12(floor(c)) - pStream * 1.2)) * smoothstep(.72, .3, r);
        v = mix(v, hair, .6); shade = mix(shade, 1., .5) * (.55 + .45 * smoothstep(.62, .35, r));
    }
    if (IS(cm_fur, 2.)) {                                     // rosettes
        vec2 c = vec2(s * .46, T * 1.55 + .5 * mod(floor(s * .46), 2.));
        vec3 h = h32(floor(c) + 7.);
        vec2 f = fract(c) - .5 - (h.xy - .5) * .22;
        float r = length(f) + .05 * sin(atan(f.y, f.x) * 3. + h.z * TAU), gap = sin(atan(f.y, f.x) * 2. + h.z * 20.);
        float spot = smoothstep(.1, .05, abs(r - .28)) * smoothstep(-.75, -.45, gap);
        body = mix(body, DEEP * .25, spot); tip = mix(tip, DEEP * .3, spot);
        body = mix(body, mix(body, GOLD, .45), smoothstep(.24, .14, r));
    }
    if (IS(cm_fur, 3.)) {                                     // pelts sewn in a V
        float z = sin((T * .8 - abs(nx) * 1.25) * TAU), stripe = smoothstep(-.12, .12, z);
        body = mix(DEEP * .9, body, stripe); tip = mix(NEON, tip, stripe);
        shade *= .6 + .4 * smoothstep(.0, .3, abs(z));
    }
    if (IS(cm_fur, 4.)) {                                     // sequins
        vec2 c = vec2(s * 1.25, T * 5.2);
        c.x += .5 * mod(floor(c.y), 2.);
        vec3 h = h32(floor(c));
        float r = length((fract(c) - vec2(.5, .58)) * vec2(1., .9)), face = smoothstep(.56, .46, r);
        float tilt = pow(.5 + .5 * sin(h.x * TAU + pWind * 1.4 + nx * 5. + T * .8), 5.);
        vec3 foil = mix(COAT, mix(NEON, GOLD, step(.5, h.y)), .25 + .6 * step(.62, h.z));
        STRAND = .12 + .68 * face * (.55 + .45 * smoothstep(.0, .3, r));
        vec3 q = foil * (.1 + .32 * face + .9 * tilt * face) * (.75 + .5 * g) + GOLD * tilt * face * step(.75, h.y) * .8;
        return q * round_ * (.65 + .35 * k.shade) * (.35 + .65 * vLit) + foil * face * onsetHat * step(.8, h.y) * 1.3;
    }
    if (IS(cm_fur, 5.)) {                                     // patches, a stitch round each
        vec2 c = vec2(s * .3 + .5 * mod(floor(T), 2.), T);
        vec3 h = h32(floor(c) + 3.);
        body = h.x < .34 ? COAT : h.x < .6 ? NEON * .75 : h.x < .82 ? AMBER * .8 : DEEP * 1.6;
        tip = mix(tip, body * 1.5, .65);
        vec2 e = min(fract(c), 1. - fract(c)) * vec2(1., .55);
        shade *= mix(.35, 1., smoothstep(.02, .09, min(e.x, e.y)));
    }

    float between = abs(fract(s * .5 + h11(k.id * 3.7 + 1.)) - .5) * 2.;                      // 1 where two locks part
    STRAND = smoothstep(.24, .74, hair) * (1. - .8 * smoothstep(.5, 1., between) * smoothstep(.1, .6, v)) * mix(.45, 1., smoothstep(0., .5, v));
    float l = (.05 + 1.15 * hair * hair) * mix(.3, 1.1, v) * shade;
    vec3 c = DEEP * .2 * shade + body * l * (.75 + .9 * g);
    c = mix(c, tip * (.1 + 1.25 * hair) * shade, smoothstep(.45, 1., v) * clamp(.3 + .15 * cm_nye + .5 * g + .35 * frost, 0., .95));
    c = mix(c, mix(keyLight(nx * .5 + T * .3 + pSpin * .2), GOLD, .8 * cm_nye) * (.12 + 1.15 * hair) * shade, smoothstep(.55, .95, v + .25 * (fine - .5)) * (.7 + .15 * max(cm_nye, frost)));
    c += body * body * 1.6 * g * g * smoothstep(.2, 1., v) * shade;      // a loud band burns in its own colour
    float sheen = v - .4 - .3 * (st - .5);                    // one highlight across every lock, as real fur has
    c += LIGHT * exp(-sheen * sheen * (26. + 50. * CREST)) * hair * hair * (.05 + .9 * CREST * CREST) * shade;
    float lamp = T - 5.5 * (1. - CEN);                        // bright sound lights the collar, dark sound the hem
    c *= .6 + .6 * exp(-lamp * lamp * .25);
    return c * round_ * (.3 + .7 * vLit);
}
// Loud music may brighten the strands, never fill the dark between them: limit the light first, then comb it.
vec3 comb(vec3 c) { return c / (1. + .5 * max(c.r, max(c.g, c.b))) * (.1 + 1.75 * STRAND); }

// ── THE FIGURE ───────────────────────────────────────────────────────────────────────────
const float TOP = .37, TIER = .255;
float coatWidth(float y) {
    float up = clamp((y - .02) / .36, 0., 1.);
    float w = .405 * sqrt(max(0., 1. - up * up * up)) ;
    float low = .405 - .06 * smoothstep(.02, -.35, y) + (.11 + .12 * cm_sub) * smoothstep(-.3, -1.15, y);
    return y > .02 ? w : low;
}
vec3 weave(float nx, float T, float side, float frost) {
    STRAND = .75;
    Lock k = lockAt(T, nx, side);
    if (side > 5.) k.v = T;                                   // the collar is one long tier, root at the neck, tip at its edge
    float tier = 5. - k.id;
    vec3 c = fur(k, T, nx, frost);
    float edge = pow(abs(nx), 6.) * (side > 5. ? 0. : 1.) + .8 * smoothstep(.72, 1., k.v) * step(5., side);
    c = mix(c, mix(keyLight(T * .3 + pSpin * .2), GOLD, cm_nye * .7) * (.5 + .5 * glow(tier)) * (.35 + .65 * k.v), min(edge, 1.) * .75);
    // waves of light run root to tip: down the tiers and the sleeves, and out along the collar
    float lit = crest(side > 5. ? T * .8 : T * .6 - .25 * nx * nx);
    c += (KEY * .8 + c * 1.6) * lit * (.2 + .7 * glow(side > 5. ? 2. : tier)) * cm_on;
    c = comb(c);
    // sequins in the fur, for the hats
    return c + mix(vec3(1), GOLD, .5) * grains(vec2(k.s * .85, T * 4.2), .42, pWind * 5.) * (.08 + 3. * onsetHat + .4 * e5) * vLit;
}

// ── LINING ───────────────────────────────────────────────────────────────────────────────
float glassHalf(float y) { float t = abs(y); return .035 + .36 * smoothstep(.02, .6, t) * sqrt(max(0., 1. - .35 * smoothstep(.55, .92, t))); }
vec3 sand(float l) { return DEEP * .5 * smoothstep(.5, .1, l) + mix(AMBER, GOLD, smoothstep(.5, 1., l)) * (.3 + .8 * l) * smoothstep(.18, .5, l); }

vec3 hourglass(vec3 c, vec2 q) {
    q *= rot(cm_turn * PI);
    float y = clamp(q.y, -.9, .9), w = glassHalf(y), d = abs(q.x) - w, inY = smoothstep(.91, .89, abs(q.y));
    float inside = smoothstep(.014, -.014, d) * inY, r = abs(q.x);
    c *= 1. - .6 * inside;
    c += NEON * exp(-abs(d) * 46.) * inY * .8;
    float top = .88 * sqrt(FILL), bot = .8 * (1. - sqrt(FILL));   // sqrt keeps the area of the sand honest
    float surfT = top - .05 * smoothstep(0., .2, top) * exp(-r * r * 30.), surfB = -.89 + bot * (1.06 - .5 * r);
    float dT = min(surfT - q.y, q.y + .01), dB = surfB - q.y;
    float in_ = max(smoothstep(0., .02, dT), smoothstep(0., .02, dB)) * inside;
    float l = .5 + .14 * sin(q.y * 30. + sin(q.x * 9. + pFall * .4) * 1.6) + .5 * exp(-min(max(dT, dB), 1.) * 16.) + .5 * grains(vec2(q.x * 30., q.y * 30. + step(0., q.y) * pFall * 5.), .5, pFall * 5.);
    c = mix(c, sand(clamp(l, 0., 1.3)) * 1.05, in_);
    float sw = .018 + .03 * cm_loud, col = smoothstep(.03, 0., q.y) * smoothstep(-.02, .02, q.y - surfB) * smoothstep(0., .004, FILL);
    c += GOLD * col * exp(-r / sw) * (.9 + .6 * grains(vec2(q.x / sw, q.y * 12. + pFall * 10.), .8, 0.));
    c += GOLD * smoothstep(.02, 0., max(r - .42, abs(abs(q.y) - .95) - .03));
    return c;
}
vec3 loop8(vec3 c, vec2 q) {                                  // a river of sand round an upright 8
    q = q.yx;
    float r2 = dot(q, q) + 1e-4, F = r2 * r2 - (q.x * q.x - q.y * q.y);
    vec2 G = 4. * r2 * q - 2. * vec2(q.x, -q.y);
    float d = F / sqrt(dot(G, G) + .05), sn = clamp(q.y / (abs(q.x) + 1e-4), -1., 1.), t = atan(sn, sqrt(1. - sn * sn));
    if (q.x < 0.) t = PI + t;
    float wid = .085 + .05 * cm_bass, seam = smoothstep(1.7, .95, abs(q.y) / (abs(q.x) + .02)), body = exp(-d * d / (wid * wid)) * seam;
    float sp = 0.;
    for (int i = 0; i < N(2); i++) {
        float k = float(i), n = 34. + 20. * k;
        vec2 g = vec2(t / TAU * n - pLoop * (3. + 1.5 * k), d * (20. + 8. * k) + k * 3.);
        g.x = mod(g.x, n);
        sp += grains(g, .65, pLoop * 11.) * exp(-d * d / (wid * wid * (1.4 + 1.6 * k)));
    }
    float comet = pow(.5 + .5 * cos(t * 2. - pLoop * 2.4), 6.);
    c += mix(NEON, AMBER, body) * body * (.3 + .4 * g2) + GOLD * sp * seam * (.7 + .8 * e5) + GOLD * body * comet * (.6 + .5 * g3);
    return c + mix(NEON, GOLD, .4) * exp(-abs(d) * 6.) * (.1 + .2 * g1) + GOLD * exp(-r2 * 50.) * (.4 + .5 * cm_kick);
}
vec3 lining(vec2 q, float d) {
    vec2 l = (q - vec2(0., -.53)) / .46;
    float fold = .5 + .5 * sin(q.x * 46. + 2. * sin(q.y * 5. + pWind * .6) + q.y * 7.);
    vec3 c = mix(DEEP * .3, NEON * .3, .25 + .5 * fold) * (.45 + .6 * g1);
    float glassW = 1.;
    if (IS(cm_lining, 1.)) {                                  // a galaxy
        vec2 m = (q - vec2(0., -.45)) * 2.1;
        float r = length(m), a = atan(m.y, m.x) + 2.4 * log(r + .1) - pSpin * .6, arm = pow(.5 + .5 * cos(a * 2.), 2.) * exp(-r * 1.1);
        c = NIGHT * .06 + mix(NIGHT, NEON, arm) * arm * (.7 + .5 * g2) + mix(GOLD, vec3(1), .3) * (exp(-r * 6.) * .9 + dust(q * 42., 1.67, .5, pWind * 4.) * (.35 + e5));
        glassW = 0.;
    }
    if (IS(cm_lining, 2.)) {                                  // silk in wide satin stripes
        float z = sin(q.x * 30. + .8 * sin(q.y * 4. + pWind * .5)), sat = pow(.5 + .5 * sin(q.y * 9. + q.x * 12. - pWind * .7), 3.);
        c = mix(NEON * .55, GOLD * .6, smoothstep(-.1, .1, z)) * (.35 + .55 * sat + .25 * g2);
        glassW = 0.;
    }
    if (IS(cm_lining, 3.)) {                                  // molten metal, rising
        float n = vn(vec2(q.x * 9., q.y * 5. - pWind * .9)) * .6 + vn(vec2(q.x * 20. + 3., q.y * 11. - pWind * 1.6)) * .4;
        float hot = smoothstep(.28, .8, n + .22 * smoothstep(0., -1., q.y) + .1 * g0);
        c = DEEP * .12 + mix(AMBER * .6, GOLD * 1.1, smoothstep(.4, 1., hot)) * hot;
        glassW = 0.;
    }
    if (IS(cm_lining, 4.)) {                                  // champagne
        c = mix(AMBER, GOLD, .6) * (.16 + .2 * smoothstep(-1.1, .1, q.y) + .1 * fold);
        for (int i = 0; i < N(2); i++) {
            float k = float(i);
            vec2 b = vec2(q.x * (20. + 13. * k) + .4 * sin(q.y * 9. + k), q.y * (13. + 9. * k) - pFall * (1.6 + .8 * k));
            vec3 h = h32(floor(b) + k * 9.);
            float r = length(fract(b) - .5 - (h.xy - .5) * .4), R = .12 + .16 * h.z;
            c += GOLD * (smoothstep(.05, .0, abs(r - R)) + .5 * smoothstep(.07, 0., length(fract(b) - .5 - (h.xy - .5) * .4 + vec2(.05, -.06)))) * step(.35, h.z) * (.6 + .5 * e4);
        }
        glassW = 0.;
    }
    glassW = max(glassW, cm_hourW) * smoothstep(.25, .55, vOpen) * (1. - vLoop);
    if (glassW > ON && abs(l.y) < 1.05) c = mix(c, hourglass(c, l), glassW);
    if (vLoop > ON) c = mix(c, loop8(c * .45, l / 1.02), vLoop);
    c *= mix(.25, 1., smoothstep(0., .06, -d));               // the coat's own shadow on its lining
    return c * (.45 + .55 * vLit);
}

// ── HEAD ─────────────────────────────────────────────────────────────────────────────────
vec3 strands(vec2 uv, float l) { float n = vn(uv) * .6 + vn(uv * vec2(2.7, 1.3) + 9.) * .4; return DEEP * .16 + mix(DEEP, COAT, .5) * n * n * l; }
void over(inout vec3 c, inout float a, vec3 top, float k) { c = mix(c, top, k); a = max(a, k); }

// The head is modelled, not drawn: a height for every point of the face, lit from both sides and from below.
float jaw(float y) {                                          // half width of the face, in units of the cheek
    float t = clamp((-.1 - y) / 1.3, 0., 1.), u = clamp((y + .1) / 1.38, 0., 1.);
    return (1. - .34 * t) * sqrt(max(0., 1. - t * t * t * t)) * sqrt(max(0., 1. - u * u));
}
float relief(vec2 u) {
    float x = abs(u.x), y = u.y, nose = smoothstep(.34, -.36, y) * smoothstep(-.56, -.4, y);
    vec4 d = vec4(y - .3 + .16 * x, x - .46, y - .04, y + .24 + .35 * (x - .6)), e = vec4(y + .7, y + .79 - .1 * x * x, y + .88, y + 1.2);
    return sqrt(max(.02, 1.35 - 1.15 * x * x - .22 * y * y))
        + .16 * exp(-d.x * d.x * 34.) * smoothstep(1., .55, x) - .26 * exp(-d.y * d.y * 15. - d.z * d.z * 34.)    // brow, sockets
        + .36 * nose * exp(-x * x * mix(70., 20., nose))
        + .15 * exp(-(x - .64) * (x - .64) * 15. - d.w * d.w * 24.) - .13 * exp(-(x - .6) * (x - .6) * 16. - (y + .66) * (y + .66) * 14.)   // cheekbone, and the hollow under it
        + smoothstep(.4, .08, x) * (.09 * exp(-e.x * e.x * 190.) - .12 * exp(-e.y * e.y * 800.) + .13 * exp(-e.z * e.z * 130.))           // lips
        + .11 * exp(-e.w * e.w * 24. - x * x * 9.);
}
void head(inout vec3 c, inout float a, vec2 h) {              // h: from the middle of the face
    float r = length(h), ang = atan(h.x, h.y);                // 0 at the crown
    vec3 rimC = mix(NEON, GOLD, .35 + .4 * cm_nye);
    float up = smoothstep(-.06, .02, h.y);
    if (IS(cm_hair, 2.)) {                                    // a mane to the shoulders
        float w = .2 + .05 * smoothstep(0., -.3, h.y) + .012 * sin(h.y * 30. + pWind * 2. + sign(h.x)) * smoothstep(0., -.06, h.y);
        float d = h.y > 0. ? r - .215 : abs(h.x) - w;
        float k = smoothstep(.008, -.008, d) * smoothstep(-.44, -.34, h.y + .05 * vn(vec2(h.x * 40., 1.)));
        over(c, a, strands(vec2(h.x * 46. + 2. * sin(h.y * 9. + pWind), h.y * 5.), 1.6) + rimC * exp(-abs(d) * 50.) * .5, k);
    }
    if (IS(cm_hair, 4.)) {                                    // a fur hood
        float s = ang * 9., lenH = .255 + .03 * vn(vec2(s * 1.6, pWind * .6)) + .03 * glow(5.) + .01, v = clamp((r - .13) / (lenH - .13), 0., 1.);
        float n = vn(vec2(s * 3., v * 2.)), d = r - lenH;
        over(c, a, mix(COAT * (.15 + n), mix(LIGHT, GOLD, .5) * (.2 + n), smoothstep(.35, 1., v)) * (.5 + .5 * vLit), smoothstep(.006, -.006, d) * smoothstep(-.3, -.1, h.y));
    }
    if (cm_hair < .5) {                                       // curls
        float cu = .195 + .022 * abs(sin(ang * 4.5 + .4)) + .008 * sin(pWind * 2. + ang * 3.) + .006, d = r - cu;
        vec2 g = vec2(ang * 5.5, r * 19.);
        vec2 f = fract(g) - .5;
        float ring = .5 + .5 * sin(length(f) * 15. - atan(f.y, f.x));
        over(c, a, DEEP * .2 + mix(DEEP, COAT, .55) * ring * .55 + rimC * exp(-abs(d) * 55.) * (.5 + .5 * g5), smoothstep(.006, -.006, d) * smoothstep(-.2, -.13, h.y) * smoothstep(.0, .02, abs(h.x) - .1 * smoothstep(-.05, -.13, h.y) + .02));
    }
    if (IS(cm_hair, 3.)) {                                    // liberty spikes
        float z = abs(fract(ang * 1.75 + .5) - .5) * 2., d = (r - .15 - (.18 + .05 * glow(4.)) * (1. - z) * smoothstep(1.75, 1.2, abs(ang))) * .55;
        over(c, a, mix(COAT, mix(LIGHT, GOLD, .5), smoothstep(.17, .31, r)) * (.35 + .65 * vn(vec2(ang * 40., r * 9.))), smoothstep(.005, -.005, d) * up);
    }
    vec2 u = h / .126, n = vec2(0);
    float w = jaw(u.y), lean = (jaw(u.y + .05) - w) / .05, face = max((abs(u.x) - w) / sqrt(1. + lean * lean), -1.42 - u.y) * .126;
    if (face < .01) {
        vec3 z = vec3(0);                                     // the height here, a step right and a step up
        for (int i = 0; i < N(3); i++) { vec3 pick = vec3(equal(ivec3(i), ivec3(0, 1, 2))); z += pick * relief(u + .035 * pick.yz); }
        n = (z.x - z.yz) / .035;
        vec3 N3 = normalize(vec3(n, 1.05));
        float swing = .5 + .5 * sin(cm_melody * TAU), left = max(dot(N3, vec3(-.93, .3, -.2)), 0.), right = max(dot(N3, vec3(.93, .3, -.2)), 0.);
        left *= left * smoothstep(.1, .75, abs(u.x)); right *= right * smoothstep(.1, .75, abs(u.x));   // the note walks the light from cheek to cheek
        float low = max(dot(N3, vec3(0., -.86, .5)), 0.), front = max(dot(N3, vec3(0., .5, .86)), 0.);
        vec3 f = DEEP * .05 + mix(DEEP, NIGHT, .5) * (.1 + .3 * front * front * front)
            + NEON * left * (.55 + .9 * (1. - swing) + .5 * g3) + mix(KEY, GOLD, .3) * right * (.55 + .9 * swing + .5 * g3)
            + AMBER * low * low * low * (.16 + .5 * g1) * smoothstep(.3, -.9, u.y) * (1. - .8 * smoothstep(.22, .5, abs(u.x))) + mix(LIGHT, NEON, .3) * .42 * pow(front, 30.);
        f += rimC * exp(-abs(face) * 110.) * .3;
        vec2 j = vec2(abs(u.x), u.y);                         // festival jewels: three along each cheekbone for lows, mids and highs, one on the brow for the kick
        for (int i = 0; i < N(4); i++) {
            float k = float(i);
            vec2 at = j - (i > 2 ? vec2(0., .6) : vec2(.34 + .2 * k, -.27 + .06 * k * k));
            float gem = abs(at.x) + abs(at.y) * (i > 2 ? .6 : 1.) - (i > 2 ? .085 : .062);
            f += (i > 2 ? GOLD : mix(NEON, vec3(1), .3)) * (smoothstep(.03, -.03, gem) + .35 * exp(-max(gem, 0.) * 14.)) * (i > 2 ? .35 + 1.5 * cm_kick : .25 + 1.5 * glow(.5 + 2. * k));
        }
        float hairline = cm_hair < .5 || IS(cm_hair, 2.) ? smoothstep(.04, -.04, u.y - .96 + .48 * u.x * u.x + .045 * sin(u.x * 10. + .6)) : 1.;
        over(c, a, f * (.45 + .55 * vLit), smoothstep(.005, -.005, face) * hairline);
    }

    if (IS(cm_hair, 1.)) {                                    // a top hat
        vec2 t = h - vec2(0., .1);
        float brim = length(t * vec2(1., 5.)) - .225, side = abs(t.x) - .135 - .1 * (t.y - .02) * (t.y - .02) * 6.;
        float tube = max(side, max(-t.y, t.y - .285)), d = min(brim * .4, tube);
        float sheen = exp(-pow((t.x + .05) * 22., 2.)) * .5 + exp(-pow((t.x - .1) * 40., 2.)) * .2;
        vec3 felt = DEEP * .22 + mix(DEEP, LIGHT, .5) * sheen * .5 + rimC * exp(-abs(d) * 70.) * .45;
        felt = mix(felt, GOLD * (.55 + .4 * sheen + .2 * g4), smoothstep(.004, -.004, abs(t.y - .052) - .024) * step(tube, 0.));
        over(c, a, felt, smoothstep(.005, -.005, d));
    }
    if (IS(cm_hair, 5.)) {                                    // a crown
        vec2 t = h - vec2(0., .085);
        float z = abs(fract(t.x * 9.5 + .5) - .5) * 2., d = max(abs(t.x) - .145 - .15 * max(t.y, 0.), max(-t.y - .012, t.y - .06 - .11 * (1. - z)));
        float gem = smoothstep(.016, .008, length(vec2((fract(t.x * 9.5 + .5) - .5) / 9.5, t.y - .025)));
        over(c, a, mix(AMBER * .7, GOLD * 1.1, .5 + .5 * sin(t.x * 40. + t.y * 20. + pWind * .8)) + NEON * gem, smoothstep(.006, -.006, d));
        c += GOLD * smoothstep(.018, .004, length(vec2((fract(t.x * 9.5 + .5) - .5) / 9.5, t.y - .175))) * step(abs(t.x), .15) * (.6 + .6 * e5);
    }
    // eyes: almonds of light under the brow, wide for bright sound, narrow for dark; a blink now and then
    float blink = smoothstep(.0, .12, abs(fract(pWind * .21) - .5) * 2.);
    vec2 ey = vec2(abs(h.x) - .057, h.y - .005);
    ey.y -= .16 * ey.x;
    float open = (.008 + .010 * CEN) * blink + .0008, lid = 1. - ey.x * ey.x / (.027 * .027), eye = abs(ey.y + .002) - open * lid;
    vec3 lamp = mix(NEON, GOLD, .25 + .75 * cm_gold);
    c += lamp * (smoothstep(.0025, -.0025, eye) * step(0., lid) * (1.1 + .9 * smoothstep(.011, .004, length(ey))) + exp(-length(ey * vec2(.8, 1.4)) * (70. - 25. * g3)) * .4);
}

// ── HALO ─────────────────────────────────────────────────────────────────────────────────
// The time rides the rim, in front of everything: a big gem for the hour, a small bright one for the minute, a spark for the second.
// A short hand points to each from inside. At midnight they meet at the top.
vec3 timeGems(vec2 p) {
    vec3 c = vec3(0), metal = mix(NEON, GOLD, .35 + .6 * cm_nye);
    if (cm_on < .5) return c;
    for (int i = 0; i < N(3); i++) {
        float turn = (i < 1 ? cm_hh : i < 2 ? cm_mm : cm_ss) * TAU, size = i < 1 ? .05 : i < 2 ? .034 : .012;
        vec2 q = p * rot(turn) - vec2(0., HALO);             // y now points outward along this hand
        float gem = abs(q.x) * 1.15 + abs(q.y) - size, facet = .55 + .45 * step(0., q.x) * step(q.y, 0.) + .35 * step(q.x, 0.) * step(0., q.y);
        float stem = max(abs(q.x) - .006 * (1.8 - float(i)), max(q.y, -q.y - (i < 1 ? .13 : .2)));
        c += (i < 1 ? metal : mix(metal, vec3(1), .55)) * (smoothstep(.006, -.006, gem) * facet * 1.9 + smoothstep(.004, -.003, stem) * .8 + .3 * exp(-max(gem, 0.) * 26.) * (1. + cm_kick));
    }
    return c * (.55 + .45 * cm_nye);
}
float glyph(vec2 id, vec2 f) {
    vec3 h = h32(id);
    f.x = abs(f.x);
    float d = abs(f.x - .3 * step(.4, h.x)) + max(abs(f.y) - .3, 0.);
    d = min(d, abs(f.y - floor(h.y * 3.) * .25 + .25) + max(f.x - .32, 0.));
    return min(d, h.z < .33 ? abs(length(f - vec2(0., .12)) - .15) : h.z < .66 ? abs(f.x + abs(f.y) - .28) : abs(f.x * .8 + f.y - .2) + max(-f.y - .1, 0.));
}
vec3 halo(vec2 p) {
    float R = HALO, r = FAR, a = TURN;     // clockwise from the top, as a clock
    vec3 metal = mix(NEON, GOLD, .25 + .7 * cm_nye);
    float power = .5 + .5 * cm_nye;
    vec3 c = metal * (exp(-abs(r - R) * (18. - 13. * cm_spread)) * (.1 + .14 * g3) + .5 * cm_kurt * exp(-abs(r - R) * 60.)) + mix(NIGHT, NEON, .4) * exp(-r * 2.6) * .1;
    if (cm_halo < .5 || cm_nye > .5) {
        float m60 = abs(fract(a * 60. + .5) - .5) / 60. * TAU * r, m12 = abs(fract(a * 12. + .5) - .5) / 12. * TAU * r;
        float ring = smoothstep(.007, .001, abs(r - R)) + .6 * smoothstep(.005, .001, abs(r - R + .085));
        float ticks = smoothstep(.005, .002, m60) * smoothstep(.004, 0., abs(r - R + .018) - .012);
        float hours = smoothstep(.013, .008, m12) * smoothstep(.004, 0., abs(r - R + .043) - .03);
        float sector = floor(fract(a + .5 / 24.) * 12.);       // the twelve hours are a meter too: lows at six, highs at twelve
        float lit = band(5. - abs(mod(sector + 6., 12.) - 6.) * .83 + 0.);
        c += metal * (ring + ticks * .8 + hours * (.8 + 1.6 * lit)) * power;
    }
    if (IS(cm_halo, 1.)) {                                    // sunburst
        float n = fract(a * 24.), id = floor(a * 24.), len = R * (.62 + .2 * h11(id + 40.) + .32 * band(mod(id + 48., 6.)));
        c += mix(AMBER, GOLD, step(.5, h11(id + 3.))) * smoothstep(.42, .3, abs(n - .5) * (1. + 1.2 * r / R)) * smoothstep(len + .01, len - .01, r) * smoothstep(.14, .2, r) * .8;
    }
    if (IS(cm_halo, 2.)) {                                    // two rings of runes, turning against each other
        float k = step(R - .055, r), n = 16. + 8. * k, x = (a + pSpin * .05 * (1. - 2. * k)) * n, v = (r - R + .13 - .15 * k) / .11;
        float gl = smoothstep(.1, .03, glyph(vec2(mod(floor(x), n), k * 17. + 3.), vec2(fract(x) - .5, v)));
        c += metal * (gl * (.8 + 1.1 * band(2. + 2. * k)) + .7 * smoothstep(.06, .02, abs(abs(v) - .56))) * smoothstep(.66, .62, abs(v));
    }
    if (IS(cm_halo, 3.)) {                                    // tilted orbits with moons on them
        for (int i = 0; i < N(3); i++) {
            float k = float(i);
            vec2 q = p * rot(k * 1.05 + .35 + pSpin * .06);
            float el = length(q * vec2(1., 2.3)), ea = atan(q.y * 2.3, q.x) / TAU, E = R * 1.12;
            float bead = length(vec2((fract(ea * 2. - pSpin * (.22 + .06 * k)) - .5) * .5 * TAU * E, el - E));
            c += mix(metal, NEON, k * .4) * (smoothstep(.016, .004, abs(el - E)) * .8 + smoothstep(.05 + .025 * glow(1. + 2. * k), .02, bead) * 1.4);
        }
    }
    if (IS(cm_halo, 4.)) {                                    // a crescent, lying on its back
        float m = disc(p, R) * (1. - disc(p - vec2(0., .13 - .03 * cm_bass), R * .9));
        c += mix(GOLD, vec3(1), .2) * m * (.75 + .3 * vn(p * 14.));
    }
    float at = abs(fract(a - cm_melody + .5) - .5), ri = r - R + .085, near = exp(-at * 15.);    // the note is an arc of light running round the inner ring
    c += mix(NEON, vec3(1), .5 * near) * near * (exp(-ri * ri * 2600.) * 2.4 + exp(-abs(ri) * 22.) * .5 + .25 * smoothstep(R, .1, r)) * smoothstep(0., .25, cm_loud + .1);
    return c;
}

// ── BEHIND ───────────────────────────────────────────────────────────────────────────────
vec3 firework(vec2 p, float k) {
    float clock = pWind * .42 + k * .37 + cm_seed, n = floor(clock), t = fract(clock);
    vec3 h = h32(vec2(n, k * 7. + 3.));
    vec2 q = p - vec2((h.x - .5) * 1.5, .55 + .65 * h.y);
    q.y += .16 * t * t;
    float r = length(q), a = atan(q.y, q.x) / TAU * 26., grow = .46 * (1. - pow(1. - t, 3.)), v = r / max(grow, .01);
    float ray = smoothstep(.34, .08, abs(fract(a) - .5)) * smoothstep(1., .9, v) * smoothstep(.35, .95, v);
    vec3 tint = h.z < .45 ? GOLD : h.z < .75 ? NEON : LIGHT;
    return tint * ray * (1. - t) * (1. - t) * (.9 + .5 * e4) * smoothstep(0., .08, t);
}
// ── FLIGHT ───────────────────────────────────────────────────────────────────────────────
// The world comes at us out of the halo. One unit of pFly is one gate. Everything here repeats after LAP gates.
const vec2 EYE = vec2(0., .62);
const float LAP = 1024.;
vec2 way(float s) { s *= TAU / LAP; return vec2(1.2, .5) * sin(s * vec2(41., 29.)) + cm_wub * vec2(.09, .05) * sin(s * vec2(147., 117.)); }   // the road bends
float stars(float a, float lr, float keep, float tw) {        // a: turns round the halo, lr: log of the distance from it
    float s = 0.;
    for (int i = 0; i < N(2); i++) {
        float k = float(i), n = 60. + 38. * k, c = 3. + k;
        vec2 uv = vec2(a * n + cm_seed * 9., lr * n / TAU - pFly * c), id = floor(uv);
        vec3 h = h32(vec2(mod(id.x, n), mod(id.y, LAP * c)) + k * 71.);
        vec2 o = fract(uv) - .5 - (h.xy - .5) * vec2(.55, .55 - .5 * cm_rush);
        o *= vec2(1. + .5 * cm_rush, 1. - .62 * cm_rush);     // a rush draws them into streaks
        s += step(1. - keep, fract(h.z * 7.13)) * smoothstep(.2, .02, length(o)) * (.55 + .45 * sin(tw + h.z * 44.)) * (1. - .3 * k);
    }
    return s;
}
vec3 dunes(vec3 c, vec2 p) {                                  // a valley of dunes, far to near
    float fr = fract(pFly), base = floor(pFly), H = mix(-1.5, .46, vDune);
    vec2 here = way(pFly);
    for (int i = 0; i < N(4); i++) {
        float z = 4.04 - float(i) - fr, sg = mod(base + 4. - float(i), LAP), X = p.x * z + way(sg).x - here.x;
        float aa = X * 1.25 + sg * 2.4 + cm_seed * 9., ridge = 1. - abs(sin(aa));
        float deep = -.85 + .5 * ridge * ridge + 2. * smoothstep(.2, 1.05, abs(X)) + .08 * cm_wub * sin(X * 5. + sg) - (p.y - H) * z, d = deep / z;
        float lit = smoothstep(-.05, .1 + max(d, 0.) * .5, -sin(aa + .5 * deep * sin(deep * 4. + sg)) * cos(aa) * 2.);
        vec3 s = sand(clamp((.09 + .55 * lit) * exp(-max(deep, 0.) * .9) + .45 * exp(-max(d, 0.) * 40.), 0., 1.)) * .7;
        c = mix(c, mix(AIR * .5, s, smoothstep(4.2, 1.8, z)), smoothstep(0., .012, d) * smoothstep(4.04, 3.3, z));
    }
    return c;
}
// Each place has its own gate: hoops with a level meter on the rim, doorways of glyphs, figures of eight.
// Between two places one turns into the other. In the last hour of the year the hoops are clock faces.
vec3 gates(vec2 p, float a) {
    vec3 c = vec3(0);
    float W = vHoop + vTemple + vLoop, fr = fract(pFly), base = floor(pFly);
    vec2 here = way(pFly);
    vec3 line = (mix(mix(NEON, LIGHT, .2), GOLD, .8 * cm_hourW) * vHoop + mix(AMBER, GOLD, .5) * vTemple + mix(NIGHT * .4, GOLD, .85) * vLoop) / W;
    for (int i = 0; i < N(4); i++) {
        float z = 4.3 - float(i) - fr, sg = mod(base + 4. - float(i), LAP);
        vec2 q = p * z - way(sg) + here;
        float r = length(q), d = 0., ink = 0.;
        if (vHoop > ON) {
            float x = a * 36. + sg * 3., out_ = r - 1.;
            d += vHoop * out_;
            ink += vHoop * .7 * smoothstep(.38, .28, abs(fract(x) - .5)) * smoothstep(.05, .08, out_) * smoothstep(.02, 0., out_ - .08 - (.06 + .42 * heft(mod(floor(x), 6.))) * vHoop) * (1. - cm_hourW);
            ink += cm_hourW * vHoop * smoothstep(.03, .015, abs(fract(a * 12. + .5) - .5) * TAU / 12.) * smoothstep(.13, .11, abs(out_ + .16));
        }
        if (vTemple > ON) {
            vec2 b = abs(q) - vec2(.74, .8);
            float e = max(b.x, b.y), u = (b.x > b.y ? q.y * sign(q.x) : q.x) * 4.4, v = (e - .14) / .12;
            d += vTemple * e;
            if (abs(v) < 1.1) ink += vTemple * .9 * smoothstep(.1, .03, glyph(vec2(floor(u), sg), vec2(fract(u) - .5, v * .58)));
        }
        if (vLoop > ON) {
            vec2 l = q * rot(.35 * sin(sg * 2.)) / 1.35, g;
            float r2 = dot(l, l), F = r2 * r2 - l.x * l.x + l.y * l.y;
            g = 4. * r2 * l - 2. * vec2(l.x, -l.y);
            float ribbon = 2. * F / sqrt(dot(g, g) + .05), run = sin(a * TAU * 10. + 6. * ribbon + sg * 2.);
            d += vLoop * ribbon;
            ink += vLoop * smoothstep(.36, .2, abs(ribbon)) * (.5 + .3 * run);
        }
        d = d / W;
        float twin = abs(d - (.3 * vTemple - .17 * vLoop) / W);   // doorways and eights are drawn with a second line
        ink += (1. - vHoop / W) * .8 * smoothstep(.035, .012, twin);
        d += .1 * cm_wub * sin(a * TAU * 3. + sg * 2.);  // a wobbling bass bends the gates ahead
        float thin = .012 * z;
        ink += smoothstep(.03 + thin, .012, abs(d)) + .22 * exp(-abs(d) * 9.);
        c += line * ink * smoothstep(4.3, 3., z) * smoothstep(.35, 1., z);
    }
    return c * min(W, 1.) * (.42 + .25 * g2) * (1. - .45 * cm_rush * vTemple);
}
vec3 sky(vec2 p) {
    float y = p.y + .55;
    vec3 c = mix(AIR, NIGHT * .1 + AIR * .25, smoothstep(-.1, 1.3, y));
    c = mix(c, NIGHT * .035, smoothstep(.6, 2.1, y));
    float veil = sin(p.x * 1.7 + p.y * 2.3 + sin(p.y * 1.9 + pWind * .11) * 1.4);
    c += mix(NIGHT, NEON, .5 + .5 * veil) * .045 * smoothstep(-1., 1., veil);
    float st = stars(TURN, log(FAR + 1e-3), .14 + .25 * cm_roll, pWind * 3.);
    c += st * (.3 + .6 * e5 + 1.6 * onsetHat) * mix(vec3(1), NEON, .4) * smoothstep(-.1, .5, y);

    if (cm_sky < .5 && vDune > ON) c = dunes(c, p);
    if (IS(cm_sky, 1.)) {                                     // a city whose windows are a level meter
        for (int i = 0; i < N(2); i++) {
            float k = float(i), n = 5.5 - 1.6 * k, x = p.x * n + cm_seed * 17. + k * 3.3, id = floor(x), f = fract(x);
            float tall = -.32 - .22 * k + .75 * h11(id + k * 31.) * h11(id + 5.) + .06 * step(.5, h11(id + 9.)) * step(abs(f - .5), .06);
            vec2 wn = vec2(f * 5., (p.y + 2.) * 17.);
            float level = (tall - p.y) / 1.1, on = step(.45 - .5 * band(mod(id + 60., 6.)) * step(level, 1.), h12(floor(wn) + id * 13.));
            float pane = step(.22, fract(wn.x)) * step(.3, fract(wn.y)) * step(.05, f) * step(f, .97);
            c = mix(c, mix(DEEP * .05, NIGHT * .1, k) + mix(GOLD, NEON, step(.7, h12(floor(wn) + 3.))) * pane * on * (.2 + .2 * k), step(p.y, tall) * step(.04, f));
        }
    }
    if (IS(cm_sky, 2.)) {                                     // a great moon behind the figure
        vec2 m = p - vec2(0., .32);
        float r = length(m) / .98, face = disc(m, .98), sea = .5 + .5 * sin(m.x * 5. + sin(m.y * 7. + 1.) * 1.3) * sin(m.y * 4.3 + sin(m.x * 6.) * 1.1), shade = .35 + .65 * smoothstep(-1.1, .9, dot(m, vec2(.6, .8)));
        c = mix(c, mix(NIGHT, LIGHT, .35 + .55 * sea) * (.14 + .32 * sea) * shade, face);
        c += NEON * (smoothstep(.04, 0., abs(r - .99)) * .5 * shade + .18 * exp(-max(r - 1., 0.) * 6.) * (1. - face));
    }
    if (IS(cm_sky, 3.) ) {                                    // aurora
        for (int i = 0; i < N(3); i++) {
            float k = float(i), foot = .05 + .34 * k + .16 * sin(p.x * (2.2 + k) + pWind * .5 + k * 2.) + .06 * sin(p.x * 7. - pWind * .8), up = p.y - foot;
            float fold = .55 + .45 * sin(p.x * (15. + 5. * k) + 3. * sin(p.x * 3. + pWind * .4 + k));
            c += mix(NEON, NIGHT, smoothstep(0., .75, up)) * fold * smoothstep(-.03, .05, up) * exp(-max(up, 0.) * 2.1) * (.5 + .5 * glow(1. + 2. * k));
        }
    }
    if (IS(cm_sky, 5.)) {                                     // the milky way
        vec2 m = p * rot(.75);
        float wob = m.y - .25 + .12 * sin(m.x * 2.3) + .05 * sin(m.x * 6. + 1.), arm = exp(-wob * wob * 7.), lane = smoothstep(.0, .14, abs(wob + .04 * sin(m.x * 9.)));
        c += (mix(NIGHT, NEON, .5 + .5 * sin(m.x * 2. + 1.)) * (.45 + .25 * g3) + mix(GOLD, vec3(1), .3) * dust(m * 34. + 3., 1.6, .5, pWind * 2.) * (.6 + .9 * e5)) * arm * (.3 + .7 * lane);
    }
    float fw = max(IS(cm_sky, 4.) ? .9 : 0., cm_gold + .6 * step(.001, cm_yearW) * (1. - cm_gold));
    if (fw > ON) for (int i = 0; i < N(3); i++) c += firework(p, float(i)) * fw;
    return c;
}
vec3 storm(vec2 p) {                                          // a whirl of sand and neon currents, grains riding them
    p -= EYE;                                                 // we fly down the throat of it
    float r = length(p) + .02, lr = log(r + .1);
    vec2 q = p / r * 1.7 * rot(.9 * lr + pSwirl * .15) + vec2(1., .7) * (lr * .9 - pSwirl * 1.6);
    float amp = 0.;
    for (int i = 1; i < N(5); i++) {
        float k = float(i);
        q += (.62 / k) * sin(q.yx * k * vec2(1.25, 1.5) + pSwirl * vec2(.25, .2) + k * vec2(1.7, 4.1));
        amp += sin(q.x + q.y) / k;
    }
    float flow = q.x * 1.6 + q.y * .7, line = pow(.5 + .5 * sin(flow * 3.2), 7. - 4. * cm_sub), fine = pow(.5 + .5 * sin(flow * 11. + amp * 2.), 5.);
    vec3 neon = mix(NIGHT, NEON, smoothstep(.25, .75, .5 + .5 * sin(amp * 1.5 + pSwirl * .3))) * .6;
    vec3 c = neon * (line * (.3 + .25 * g1) + fine * (.08 + .25 * g3) + .03);
    c = mix(c, GOLD * (line * (.45 + .3 * g2) + fine * .18), smoothstep(.2, .7, .5 + .5 * sin(amp * 2.3 + 2.)) * .85);
    vec2 g = vec2(flow * 5., (q.y - q.x) * 6.);
    return c + mix(GOLD, neon, .25) * dust(g * 1.6, 1.94, .43, pSwirl * 9.) * (.35 + .9 * e5 + .5 * e4) * (.35 + line);
}
vec3 temple(vec2 p) {                                         // a gyroscope ring of glyphs; the doorways are in gates()
    vec3 c = vec3(0);
    float hold = smoothstep(.1, .8, vTemple);
    float a2 = (.25 - TURN) * TAU, r2 = length(p), shaft = pow(.5 + .5 * sin(a2 * 6. + pSpin * .6 + sin(r2 * 2. - pSpin) * .5), 4.);
    c += mix(NIGHT, NEON, exp(-r2 * 1.1)) * shaft * (.12 + .22 * g2) * smoothstep(.12, .5, r2) * exp(-r2 * .45);
    return (c + GOLD * grains(p * rot(pSpin * .2) * 15., .3, pSpin * 14.) * (.2 + 1.1 * e5)) * hold;
}
vec3 shatter(vec2 p) {                                        // sand and shards past the viewer
    vec3 c = vec3(0);
    float r = length(p) + 1e-3, a = atan(p.y, p.x) / TAU, lr = log(r);
    for (int i = 0; i < N(3); i++) {
        float k = float(i), n = 46. + 34. * k;
        vec2 uv = vec2(a * n + k * 5., .45 * (lr * (2.2 + k) - pBlow * (3.4 + 1.6 * k)));
        uv.x += .8 * sin(uv.y * .35 + k);
        uv.y += h12(vec2(mod(floor(uv.x), n), k * 17. + 3.));  // each streak starts at its own radius, so the ends draw no ring
        vec2 id = floor(uv);
        id.x = mod(id.x, n);
        vec3 h = h32(id + k * 31.);
        vec2 f = fract(uv) - .5;
        float s = smoothstep(.34, 0., abs(f.x + (h.x - .5) * .4)) * smoothstep(-.5, .35, f.y) * smoothstep(.5, .4, f.y);
        c += (h.y < mix(.55, 1., cm_gold) ? GOLD : h.y < .8 ? NEON : NIGHT * 1.4) * s * step(.45, h.z) * smoothstep(.03, .4, r) * (.45 + .6 * glow(1. + 2. * k) + .4 * cm_burst);
    }
    for (int i = 0; i < N(2); i++) {
        float k = float(i), z = fract(pBlow * .2 + k / 2.);
        vec2 q = p * rot(k * 2.1 + pBlow * .06) * mix(5.5, .75, sqrt(z)) + k * 4.4;
        vec3 h = h32(floor(q) + k * 7. + 9. * floor(pBlow * .2 + k / 2.));
        vec2 f = (fract(q) - .5 - (h.xy - .5) * .3) * rot(h.z * TAU + pBlow * (h.x - .5) * 3.);
        float d = max(max(dot(f, vec2(.87, .5)), dot(f, vec2(-.87, .5 + .3 * h.x))), -f.y) - .1 - .09 * h.y;
        vec2 cell = abs(fract(q) - .5);
        float fade = smoothstep(0., .25, z) * smoothstep(1., .75, z) * step(.35, h.z) * smoothstep(.5, .36, max(cell.x, cell.y));
        c += mix(NEON, mix(NIGHT, GOLD, h.x), .5 + .5 * sin(f.x * 9. + h.y * 9.)) * fade * (exp(-abs(d) * 55.) * (.7 + .6 * cm_snare) + .2 * smoothstep(0., -.02, d));
    }
    return c + mix(AMBER, GOLD, .5) * exp(-r * 2.4) * (.25 + .3 * cm_burst + .3 * cm_gold) + mix(NIGHT, NEON, .5 + .5 * sin(a * TAU * 3. + lr * 3.)) * .08;
}

// ── NUMERALS ─────────────────────────────────────────────────────────────────────────────
const int LIT[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);
const vec4 BAR[7] = vec4[7](vec4(-.43, 1, .43, 1), vec4(.5, .93, .5, .07), vec4(.5, -.07, .5, -.93), vec4(-.43, -1, .43, -1), vec4(-.5, -.07, -.5, -.93), vec4(-.5, .93, -.5, .07), vec4(-.43, 0, .43, 0));
float number(vec2 p, int n, int places) {                     // digits about 1 wide and 2 tall, centred
    float d = 9.;
    if (n == 1) p.x += .5;                                    // a 1 is only the right edge of its box
    for (int i = 0; i < N(places); i++) {
        vec2 q = p - vec2((float(places - 1) * .5 - float(i)) * 1.6, 0.);
        int lit = LIT[n % 10];
        n /= 10;
        for (int j = 0; j < N(7); j++) if (((lit >> j) & 1) > 0) d = min(d, seg(q, BAR[j].xy, BAR[j].zw));
    }
    return d;
}
vec3 numerals(vec3 c, vec2 p, float d, float w, float lift) {
    float stroke = smoothstep(.14, .1, d), off = max(d - .1, 0.);
    c = mix(c, DEEP * .1, w * .9 * smoothstep(.36, .16, d));  // a dark edge, so gold reads on gold
    c *= 1. - .6 * w * exp(-off * 1.8);
    c += AMBER * w * exp(-off * 5.) * smoothstep(.12, .3, d) * (.25 + lift);
    return mix(c, mix(GOLD, vec3(1., .9, .55), .3) * (.8 + .5 * grains(p * 42., .8, pFall * 12.)) * (2.2 + lift), stroke * w);
}

vec3 prevAt(vec2 uv) {                                        // the buffer is NEAREST, so filter by hand
    vec2 x = uv * iResolution.xy - .5, f = fract(x), b = (floor(x) + .5) / iResolution.xy, e = 1. / iResolution.xy;
    vec3 c = mix(mix(textureLod(prevFrame, b, 0.).rgb, textureLod(prevFrame, b + vec2(e.x, 0.), 0.).rgb, f.x), mix(textureLod(prevFrame, b + vec2(0., e.y), 0.).rgb, textureLod(prevFrame, b + e, 0.).rgb, f.x), f.y);
    c *= c;                                                   // back to linear, then undo the soft ceiling, or trails would never die
    float m = max(c.r, max(c.g, c.b)) + 1e-4;
    return c * (-log(1. - min(m, .985)) / 1.35) / m;
}

void oklch4(vec4 L, vec4 C, vec4 h, out vec4 r, out vec4 g, out vec4 b) {   // four colours at once, to linear light
    vec4 A = C * cos(h), B = C * sin(h);
    vec4 l = L + .3963377774 * A + .2158037573 * B, m = L - .1055613458 * A - .0638541728 * B, s = L - .0894841775 * A - 1.2914855480 * B;
    l *= l * l; m *= m * m; s *= s * s;
    r = max(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, 0.);
    g = max(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, 0.);
    b = max(-.0041960863 * l - .7034186147 * m + 1.7076147010 * s, 0.);
}

void readInputs() {
    bool on = cm_on > .5;
    vLit = on ? cm_vLit : 1.; vSky = on ? cm_vSky : .9; vOpen = on ? cm_vOpen : .5;
    vStorm = cm_vStorm; vTemple = cm_vTemple; vShatter = cm_vShatter; vLoop = cm_vLoop;
    pStream = on ? cm_pStream : iTime * .5;
    pWind = on ? cm_pWind : iTime * .45; pFall = on ? cm_pFall : iTime * .6; pSwirl = on ? cm_pSwirl : iTime * .25;
    pSpin = on ? cm_pSpin : iTime * .15; pBlow = on ? cm_pBlow : iTime * .3; pLoop = on ? cm_pLoop : iTime * .25;
    pFly = on ? cm_pFly : mod(iTime * .5, LAP); vDune = on ? cm_vDune : .2; vHoop = on ? cm_vHoop : 1.;
    e0 = on ? cm_e0 : bassNormalized * .6; e1 = on ? cm_e1 : bassNormalized * .6; e2 = on ? cm_e2 : midsNormalized * .6;
    e3 = on ? cm_e3 : midsNormalized * .6; e4 = on ? cm_e4 : trebleNormalized * .6; e5 = on ? cm_e5 : trebleNormalized * .6;
    g0 = cm_g0; g1 = cm_g1; g2 = cm_g2; g3 = cm_g3; g4 = cm_g4; g5 = cm_g5;
    HIT = clamp(max(onsetKick, cm_kick), 0., 1.);
    PUSH = 1. - pow(1. - min(cm_ring / .42, 1.), 3.);
    CEN = on ? cm_cen : .5; FLUX = on ? cm_flux : .3; ENT = on ? cm_ent : .4; CREST = on ? cm_crest : .4; FILL = on ? cm_fill : .55;
    float hA = on ? cm_hA : 4.95, hB = on ? cm_hB : 3.5, hS = on ? cm_hS : 1.45;
    float dir = hA > 2.9 ? 1. : -1.;                          // hue steps up the coat, away from magenta on either side
    vec4 r, g, b;
    oklch4(vec4(.56, .36, .86, .80), vec4(.215, .15, .09, .155), vec4(clamp(hA + .3 * dir, .4, 5.25), hA, hA - .3 * dir, hB), r, g, b);
    HEM = vec3(r.x, g.x, b.x); DEEP = vec3(r.y, g.y, b.y); LIGHT = vec3(r.z, g.z, b.z); NEON = vec3(r.w, g.w, b.w);
    oklch4(vec4(.68, .58, .87, .72), vec4(.17, .2, .15, .17), vec4(hA - .75 * dir, mix(hB, 5.05, .75), hS + .06, hS - .33), r, g, b);
    TOPS = vec3(r.x, g.x, b.x); NIGHT = vec3(r.y, g.y, b.y); GOLD = vec3(r.z, g.z, b.z); AMBER = vec3(r.w, g.w, b.w);
    COAT = mix(HEM, TOPS, .35);
    float moon = clamp((.85 - vLit) / .45, 0., 1.), own = clamp(1. - moon - vStorm - vTemple - vShatter - vLoop, 0., 1.);
    KEY = vec3(.390, .615, .996) * moon + vec3(.033, .875, .632) * own + vec3(1.038, .382, .010) * vStorm + vec3(.828, .159, .029) * vTemple + vec3(1.034, .705, .071) * (vLoop + vShatter);
    AIR = NEON * .24 * vHoop + NIGHT * .16 * vDune * (1. - vStorm) + AMBER * .2 * vStorm + mix(AMBER, DEEP, .6) * .22 * vTemple + NIGHT * .1 * vShatter + mix(NIGHT, DEEP, .5) * .55 * vLoop;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    readInputs();
    vec2 res = iResolution.xy;
    float unit = min(.36 * res.y, .78 * res.x);               // the figure fits a tall screen and a wide one
    vec2 p = (fragCoord - .5 * res) / unit;
    float halfW = .5 * res.x / unit, far = length(p), wave = far - (1. - cm_burst) * 3.;
    p -= p / (far + .05) * exp(-wave * wave * 30.) * cm_burst * .07;   // a drop bends the picture outward as it passes

    // the figure stands: one breath, slower than ten seconds, and a lift while the music builds. Hits never move it.
    float breath = sin(pWind * .5);
    vec2 q = p - vec2(.014 * breath * smoothstep(-1.2, .5, p.y), -.02 + .035 * cm_build);
    vec2 h = (q - vec2(.0, .635)) * rot(.03 * breath + .4 * (cm_tilt - .45) * cm_on);

    vec3 c = vec3(0), bg = vec3(0);
    float a = 0.;
    float nx = q.x / coatWidth(q.y), yd = q.y + .07 * (1. - min(nx * nx, 1.));   // the tiers drape lower in the middle
    float side = q.x < 0. ? 0. : 1.;
    vec2 m = vec2(abs(q.x), q.y);

    // The garments from the bottom up: coat, sleeves, shawl collar. One loop finds which is on top, then the fur is shaded once.
    vec2 sA = vec2(.335, .2), sB = vec2(.475, -.4 + .03 * cm_build), ba = sB - sA, pa = m - sA;
    float al = dot(pa, ba) / dot(ba, ba), ac = (pa.x * ba.y - pa.y * ba.x) / length(ba), rag = vn(q * 40. + vec2(0., pStream * .3));
    float frizz = (.03 + .13 * cm_wild) * (rag - .35);        // a rough sound ruffles the edge, and the ruffle drifts down with the wind
    float armW = mix(.1, .125, clamp(al, 0., 1.)) * sqrt(max(0., 1. - pow(max(-al / .35, 0.), 2.))) + .001;
    float vee = mix(.0, .155, smoothstep(-.14, .42, q.y)), fold = .012 + .2 * smoothstep(-.19, .28, q.y);
    vec3 cloth = vec3(0);
    float bodyD = 9., topD = 9., T = 0., acrossT = 0., own = 0., shade = 1.;
    for (int g = 0; g < N(3); g++) {
        float t, x, w, end;
        if (g < 1) { t = (TOP - yd) / TIER; x = q.x; w = max(coatWidth(min(q.y, TOP)), .02); end = max(q.y - TOP - .03, -1.18 - .05 * rag - q.y); }
        else if (g < 2) { t = .7 + max(al, 0.) * 2.9; x = ac; w = armW; end = max(al - 1.13 + .05 * rag, -.35 - al) * .6; }
        else { t = clamp((m.x - vee) / fold, 0., .99); x = m.x - vee - .5 * fold; w = .5 * fold; end = max(q.y - .5 + 2.6 * (m.x - .15) * (m.x - .15), (-.15 - q.y) * .7 + .9 * m.x * m.x + .35 * (m.x - .03)); }
        float i = floor(t), f = t - i, up = step(.5, i) * step(f, .3), v = (f + up) / 1.3;
        if (g > 1) { v = step(0., x); up = i = 0.; end -= (.05 * vn(vec2(q.y * 34., side * 9.)) - .012) * smoothstep(-.14, .04, q.y); }
        float full = (.02 + .11 * heft(5. - i + up) + .11 * vShatter + frizz) * (g < 1 ? 1. : .6), puff = full * v, d = max(abs(x) - w - puff, end);
        if (g > 1) t = clamp(max((m.x - vee) / (fold + full), 1. + end * 11.), 0., .99);
        if (g < 1) bodyD = d;
        shade *= g > 0 ? mix(.35, 1., smoothstep(-.02, .09, d)) : 1.;       // the shadow each one throws on what is under it
        if (d < .006) { topD = d; T = t; own = float(g); acrossT = g > 1 ? q.y * 3. - .6 : x / (w + max(puff, .01)); shade = 1.; }
    }
    if (topD < 1.) {
        cloth = weave(clamp(acrossT, -1., 1.), T, own < .5 ? 0. : own * 3. + side, own > 1.5 ? 1. : own > .5 ? smoothstep(.8, .95, al) : 0.) * shade;
        cloth *= own > 1.5 ? 1.35 : own > .5 ? mix(.7, 1., smoothstep(-.1, .35, al + .6 * ac / .12)) : 1.;
    }

    // boots, the coat, what the opening shows, the neck and the fists, then sleeve or collar over them
    vec2 bt = m - vec2(.15, -1.24);
    float boot = max(min(max(abs(bt.x) - .07, abs(bt.y - .05) - .1), length(bt * vec2(.72, 1.25) - vec2(.02, -.055)) - .075), -bt.y - .1);
    over(c, a, DEEP * .1 + COAT * .35 * smoothstep(.075, 0., length((bt - vec2(.05, -.04)) * vec2(.8, 1.3))) + LIGHT * .18 * exp(-pow((bt.x + .035) * 55., 2.)) * smoothstep(-.06, .05, bt.y) + NEON * .1 * exp(-abs(boot) * 90.), smoothstep(.006, -.006, boot));
    over(c, a, own < .5 ? cloth : DEEP * .05, smoothstep(.006, -.006, bodyD));
    // a V at the neck, and a slit to the hem that the story opens
    float slit = clamp((-.02 - q.y) / 1.08, 0., 1.);
    float gape = max(vee * step(-.1, q.y), .006 + vOpen * (.235 + .02 * cm_bass) * pow(max(sin(PI * slit), 0.), .7) * step(q.y, .0));
    float od = m.x - gape;
    if (own < 1.5 && q.y < .5 && q.y > -1.16) {
        float chest = smoothstep(-.1, .1, q.y);
        if (od < 0.) {                                        // the chest and the neck in the dark of the collar, lit from below and from the sides
            vec3 in_ = vec3(0);
            if (chest < 1.) in_ = lining(q, od);
            float flare = max(.4 - q.y, 0.), neckW = .064 + 1.6 * flare * flare, nk = m.x / neckW, neck = smoothstep(1.04, .96, nk) * smoothstep(.1, .22, q.y);
            float cord = m.x - .052 * smoothstep(.2, .42, q.y) - .004, bone = q.y - .205 - .22 * m.x;                      // the two cords of the throat, and the collarbones
            vec3 skin = DEEP * .06 + mix(NEON, KEY, .4) * (.28 * pow(min(nk, 1.), 5.) + .16 * exp(-cord * cord * 9000.) * smoothstep(.2, .3, q.y)) + AMBER * (.13 * smoothstep(.46, .12, q.y) * (1. - .5 * nk) + .2 * exp(-bone * bone * 5000.) * smoothstep(.01, .04, m.x));
            skin *= .3 + .7 * smoothstep(.47, .39, q.y);      // the chin's shadow
            vec3 back = mix(TOPS, DEEP, .6) * .22 * vn(vec2(q.x * 90., q.y * 9.)) * smoothstep(.05, .16, m.x) + mix(AMBER, NEON, .35) * .14 * exp(-abs(q.y - .02) * 7.) * (.6 + .6 * g1);
            over(c, a, mix(in_, mix(back, skin, neck), chest), smoothstep(0., -.006, od) * smoothstep(.006, -.006, q.y - .475 + 1.1 * m.x * m.x));
        }
        c += mix(GOLD, NEON, .2) * exp(-abs(od) * 90.) * step(q.y, -.02) * (.25 + .55 * vOpen) * a;   // gold piping
    }
    vec2 fist = sB + ba * .17, fv = (m - fist) * rot(-.22);
    float fd = length(fv * vec2(1., .92)) - .064 - .004 * sin(fv.x * 110.) * step(fv.y, 0.);              // filled, knuckles down
    vec3 glove = mix(DEEP * .12, mix(COAT, LIGHT, .3) * .4, smoothstep(.09, -.02, length(fv - vec2(.018, .012)))) * (.7 + .3 * smoothstep(-.9, .2, cos(fv.x * 110.) + step(-.005, fv.y) * 2.));
    over(c, a, glove + mix(NEON, GOLD, .3) * exp(-abs(fd) * 70.) * .25, smoothstep(.006, -.006, fd));
    if (own > .5) over(c, a, cloth, smoothstep(.006, -.006, topD));
    if (max(abs(h.x), abs(h.y + .02)) < .46) head(c, a, h);

    // trim
    if (IS(cm_trim, 1.)) for (int i = 0; i < N(4); i++) {
        vec2 b = m - vec2(gape + .07, -.18 - .21 * float(i));
        float r = length(b);
        over(c, a, mix(GOLD, vec3(1), .4 * smoothstep(.02, 0., length(b - vec2(-.01, .012)))) * (.5 + .7 * glow(4. - float(i))), smoothstep(.032, .026, r));
        c += GOLD * exp(-max(r - .03, 0.) * 40.) * .15;
    }
    if (IS(cm_trim, 2.)) for (int i = 0; i < N(2); i++) {
        float k = float(i), y = .2 - .13 * k - (.16 + .05 * k) * (1. - m.x * m.x / (.03 + .012 * k)), d = abs(q.y - y) / (1. + 6. * m.x);
        float link = .55 + .45 * sin(atan(q.x, .25) * 130.);
        over(c, a, GOLD * (.35 + .8 * link), smoothstep(.016, .009, d) * smoothstep(.19, .17, m.x));
    }
    if (IS(cm_trim, 3.)) {
        vec2 b = q - vec2(0., .36);
        float wing = max(abs(b.x) - .125, abs(b.y) - .018 - .34 * abs(b.x)), knot = max(abs(b.x) - .024, abs(b.y) - .03);
        over(c, a, mix(AMBER * .7, GOLD, .5 + .5 * sin(b.x * 50. + b.y * 30.)) * (.8 + .3 * g4), smoothstep(.005, -.005, wing));
        over(c, a, GOLD * 1.1, smoothstep(.005, -.005, knot));
    }
    if (IS(cm_trim, 4.)) {
        vec2 b = m - vec2(.35, .27);
        float pad = length(b * vec2(1., 2.3)) - .13, fr = max(abs(b.x) - .125, max(b.y, -b.y - .12 - .03 * vn(vec2(b.x * 70., side))));
        over(c, a, GOLD * (.2 + .9 * vn(vec2(b.x * 90. + sin(pWind * 2.) * 2. * b.y * 10., b.y * 4.))), smoothstep(.005, -.005, fr));
        over(c, a, mix(AMBER, GOLD, .5 + .5 * sin(length(b * vec2(1., 2.3)) * 90.)), smoothstep(.006, -.006, pad));
    }

    // everything behind, only where it can be seen
    if (a < .995) {
        TURN = atan(p.x, p.y - EYE.y) / TAU; FAR = length(p - EYE);
        bg = sky(p) * mix(.35, 1., vSky);
        if (vStorm > ON) { vec3 s = storm(p); bg = bg * (1. - .7 * vStorm * smoothstep(0., .5, max(s.r, max(s.g, s.b)))) + s * vStorm; }
        vec2 hp = p - EYE;
        if (vShatter > ON) bg = bg * (1. - .7 * vShatter) + shatter(p - EYE) * vShatter;
        if (vTemple > ON) bg = bg * (1. - .45 * vTemple) + temple(hp * max(1., 1.0 / halfW));
        if (max(vHoop, max(vTemple, vLoop)) > ON) bg += gates(hp, TURN);
        bg *= 1. - .5 * smoothstep(.62, .2, length(hp));
        bg += halo(hp);
        bg *= 1. - .55 * exp(-max(length((p - vec2(0., -.35)) * vec2(1., .5)) - .42, 0.) * 9.);      // the figure stands clear of it
    }
    vec3 o = mix(bg, c, a) + timeGems(p - vec2(0., .62));

    // in front: sparks off the cuffs and the collar on a snare, grains in the storm, bubbles and confetti for the new year
    vec2 cuff = m - fist, neckP = m - vec2(.27, .3);
    float clear = smoothstep(.17, .24, length(h * vec2(1., .9)));                    // nothing in front of the face
    float sr = .07 + .2 * (1. - onsetSnare), out1 = length(cuff), out2 = length(neckP);
    vec2 sk = vec2(atan(cuff.y, cuff.x) * 5.5, 3.), sk2 = vec2(atan(neckP.y, neckP.x) * 7. + 40. * side, 8.);
    float hitN = floor(onsetSnareAge > 9.9 ? 0. : iTime - onsetSnareAge);
    float h1 = h12(vec2(floor(sk.x), hitN)), h2 = h12(vec2(floor(sk2.x), hitN + 9.));
    float spark = smoothstep(.2, .02, abs(fract(sk.x) - .5)) * step(.3, h1) * exp(-pow((out1 - sr * (.5 + h1)) * 24., 2.));
    spark += smoothstep(.2, .02, abs(fract(sk2.x) - .5)) * step(.5, h2) * exp(-pow((out2 - .02 - 1.5 * sr * h2) * 20., 2.)) * smoothstep(-.1, .1, neckP.x + .6 * neckP.y) * clear;
    o += mix(GOLD, vec3(1), .25) * spark * onsetSnare * 3.;
    a = max(a, smoothstep(.38, .28, length(h)));              // no trails right round the head, or the hair leaves rings
    if (vStorm > ON) {
        vec2 g = vec2(atan(q.x, q.y + .3) * 5. + 2. / (length(q) + .3) - pSwirl * 1.3, log(length(q + vec2(0., .3)) + .1) * 7. - pSwirl * 1.1);
        o += GOLD * dust(g * 1.5, 1.93, .4, pSwirl * 8.) * vStorm * clear * (.5 + .8 * e4);
    }
    if (cm_nye > .02) {
        for (int i = 0; i < N(2); i++) {                         // bubbles, rising
            float k = float(i);
            vec2 b = vec2(p.x * (5. + 3. * k) + .3 * sin(p.y * 3. + pWind + k * 2.), p.y * (5. + 3. * k) - pFall * (.9 + .5 * k));
            vec3 r3 = h32(floor(b) + 50. + k * 11.);
            vec2 f = fract(b) - .5 - (r3.xy - .5) * .5;
            float r = length(f), R = .07 + .13 * r3.x, keep = step(1. - .55 * cm_nye, r3.z) * clear;
            o += mix(GOLD, vec3(1), .3) * keep * (smoothstep(.035, 0., abs(r - R)) * .45 + smoothstep(.05, 0., length(f - vec2(-.35, .4) * R)) * .5 + .05 * step(r, R)) * (.35 + .65 * cm_nye);
        }
        float conf = max(cm_gold, .5 * step(.001, cm_yearW)) + .5 * smoothstep(.85, 1., cm_nye) * (1. - cm_gold);
        if (conf > ON) for (int i = 0; i < N(2); i++) {          // confetti, falling
            float k = float(i);
            vec2 b = vec2(p.x * (6. + 2. * k) + .5 * sin(p.y * 2. + pWind * 1.3 + k), p.y * (6. + 2. * k) + pFall * (1.5 + .6 * k));
            vec3 r3 = h32(floor(b) + 90. + k * 23.);
            vec2 f = (fract(b) - .5 - (r3.xy - .5) * .4) * rot(r3.z * TAU + pWind * 2. * (r3.x - .5));
            f.y *= 1. + 1.6 * abs(sin(pWind * 2.5 + r3.y * TAU));
            over(o, a, (r3.z < .45 ? GOLD : r3.z < .75 ? NEON : LIGHT) * .9, smoothstep(.02, -.01, max(abs(f.x) - .05, abs(f.y) - .11)) * step(1. - .4 * conf, r3.y) );
        }
    }

    // trails: what flies keeps a tail; the figure stays sharp
    if (cm_vTrail > ON && iFrame > 2) {
        vec2 v = vec2(-p.y, p.x) * .0035 * vStorm + p * (.012 + .01 * cm_burst) * vShatter + (p - EYE) * .02 * cm_rush;
        vec3 old = prevAt(((p - v * cm_dt) * unit + .5 * res) / res);
        o = max(o, old * pow(.70 + .22 * cm_vTrail, cm_dt) * (1. - .97 * a) - .0015);
    }

    if (max(cm_yearW, cm_count + 1.) > ON && cm_on > .5) {     // the last ten seconds, then the new year
        bool last = cm_count >= 0.;
        int n = last ? int(ceil(cm_count)) : int(cm_year + .5);
        vec2 at = q - vec2(0., -.38);
        o = numerals(o, at, number(at / (last ? .3 * (1. + .16 * cm_tick) : .135), n, last ? (n > 9 ? 2 : 1) : 4), last ? 1. : cm_yearW, last ? .5 * cm_tick : .2);
    }

    o *= 1. - .3 * smoothstep(.9, 1.9, length(p));
    o = noMagenta(max(o, 0.));
    float mx = max(o.r, max(o.g, o.b)) + 1e-4;                // soft ceiling that keeps the hue: no white-out
    o *= (1. - exp(-1.35 * mx)) / mx;
    fragColor = vec4(sqrt(max(o, 0.)), 1.);
}
