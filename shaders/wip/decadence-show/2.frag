// @fullscreen: true
// @mobile: true
// @name: sands of eternity
// @tags: decadence, story, sand, rave
// https://visuals.beadfamous.com/?shader=wip/decadence-show/2&wavelet=true&controller=wavelet-ease&controller=decadence-tag&fullscreen=true
//
//  THE STICKER EDITION of 1.frag. Each NFC sticker's link sets some of the dv_ numbers below and so has its
//  own hourglass, land, sky, glyphs, currents and glass shards. With none set it draws what 1.frag draws,
//  except for the flash limits: no two punches within .4 s, and longer, staggered streaks in SHATTER.
//  Stickers carry these links: never change what an existing number draws. Add a new number instead.
//
//  SANDS OF ETERNITY. One hourglass of glowing sand, six acts, one continuous story:
//  DUSK, HOURGLASS, SANDSTORM, TEMPLE, SHATTER, ETERNITY, and round again.
//  controllers/decadence-tag.js decides what is on; this file only paints it.
//  Each act is skipped when its level is zero, so a frame pays for one or two of them.

uniform float ds_dune, ds_glass, ds_flow, ds_storm, ds_temple, ds_shatter, ds_eternity, ds_trail;
uniform float ds_hueA, ds_hueB, ds_gold;
uniform float ds_fill, ds_ang;
uniform float ds_wind, ds_fall, ds_swirl, ds_spin, ds_blow, ds_loop;
uniform float ds_b0, ds_b1, ds_b2, ds_b3, ds_b4, ds_b5;      // the wavelet octave bands, low to high
uniform float ds_e, ds_b, ds_kick, ds_snare, ds_melody, ds_burst, ds_dt;
uniform float ds_count, ds_tick, ds_new, ds_year, ds_yearW;

uniform float dv_glass;   // silhouette: 1 diamond, 2 orbs, 3 bells, 4 steps, 5 gourd
uniform float dv_frame;   // 1 hoops, 2 twisted posts and gables, 3 orbiting beads, 4 pillars
uniform float dv_land;    // 1 pyramids, 2 raked swells, 3 peaks, 4 mesas, 5 sea
uniform float dv_sky;     // 1 crescent, 2 great moon, 3 ringed planet, 4 aurora, 5 galaxy, 6 eclipse, 7 meteors
uniform float dv_sand;    // 1 sand art, 2 marble, 3 honeycomb, 4 chevrons
uniform float dv_flow;    // 1 mirrored, 2 kaleidoscope, 3 vortex, 4 falls, 5 contours
uniform float dv_glyph;   // 1 dots, 2 runes, 3 moons, 4 waves
uniform float dv_rings;   // 1 one tilted disc, 2 atom
uniform float dv_rays;    // extra rays on the sundial
uniform float dv_break;   // shards: 1 slivers, 2 tiles; 3 streaks that spiral
uniform float dv_loop;    // 1 a second loop across the first
uniform float dv_seed;    // moves the dunes, stars and currents
#define IS(u, n) (abs(u - n) < .5)

#define PI  3.14159265
#define TAU 6.28318531
#define ON  0.004

// The palette, in linear light. Dim sand goes to violet, never to brown.
vec3 GOLD, AMBER, NIGHT, NEON, SHADE;

float band(float i) {                                         // band i, gliding between neighbours
    return i < 1. ? mix(ds_b0, ds_b1, i) : i < 2. ? mix(ds_b1, ds_b2, i - 1.) : i < 3. ? mix(ds_b2, ds_b3, i - 2.)
         : i < 4. ? mix(ds_b3, ds_b4, i - 3.) : mix(ds_b4, ds_b5, min(i - 4., 1.));
}

// Violet light over gold sand sums to pink. Whichever of red and blue is the lesser gives way.
vec3 noMagenta(vec3 c) {
    float r = min(c.r, max(c.g, .42 * c.b)), b = min(c.b, max(c.g, .1 * c.r));
    float blue = smoothstep(-.25, .25, (c.b - c.r) / (c.b + c.r + 1e-4));
    return vec3(mix(c.r, r, blue), c.g, mix(b, c.b, blue));
}

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float h12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
vec3 h32(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yzz) * p3.zyx);
}

// One grain per cell, kept inside its cell so no neighbours are needed. `keep` is the share of cells lit.
float grains(vec2 uv, float keep, float tw) {
    vec3 h = h32(floor(uv));
    vec2 o = fract(uv) - .5 - (h.xy - .5) * .55;
    float on = step(1. - keep, fract(h.z * 7.13));
    return on * smoothstep(.2, .02, length(o)) * (.55 + .45 * sin(tw + h.z * 44.));
}

// brightness 0..1 to sand colour: violet shade, amber, gold
vec3 sand(float l) {
    vec3 lit = mix(AMBER, GOLD, smoothstep(.5, 1., l)) * (.3 + .8 * l);
    return SHADE * .5 * smoothstep(.5, .1, l) + lit * smoothstep(.18, .5, l);
}

// ── DUSK: sky and dunes ──────────────────────────────────────────────────────────────────
float disc(vec2 p, float r) { return smoothstep(.008, -.008, length(p) - r); }

vec3 heavens(vec3 c, vec2 p) {
    float glim = .75 + .35 * ds_b5;
    if (IS(dv_sky, 1.)) {
        vec2 m = p - vec2(.3, 1.16);
        float moon = disc(m, .2) * (1. - disc(m - vec2(-.09, .06), .18));
        return c + mix(GOLD, vec3(1), .35) * (moon * .9 + .16 * exp(-length(m) * 4.)) * glim;
    }
    if (IS(dv_sky, 2.)) {
        vec2 m = p - vec2(0., .2);
        float r = length(m) / 1.02, face = disc(m, 1.02);
        float seas = .5 + .5 * sin(m.x * 5. + sin(m.y * 7. + 1.) * 1.3) * sin(m.y * 4.3 + sin(m.x * 6.) * 1.1);
        float shade = .35 + .65 * smoothstep(-1.1, .9, dot(m, vec2(.6, .8)));
        c = mix(c, mix(NIGHT, NEON, .3 + .6 * seas) * (.22 + .55 * seas) * shade * glim, face);
        return c + NEON * (smoothstep(.05, 0., abs(r - .985)) * .5 * shade + .2 * exp(-max(r - 1., 0.) * 6.) * (1. - face));
    }
    if (IS(dv_sky, 3.)) {
        vec2 m = (p - vec2(-.26, 1.17)) * rot(.45);
        float ball = disc(m, .17), e = length(m * vec2(1., 3.4));
        float ring = smoothstep(.03, 0., abs(e - .3) - .035) * (1. - ball * step(0., m.y));
        c = mix(c, mix(NIGHT, GOLD, .5 + .5 * sin(m.y * 42.)) * (.35 + .5 * smoothstep(-.15, .15, m.x + m.y)), ball);
        return c + mix(GOLD, NEON, smoothstep(.27, .33, e)) * ring * .6 * glim + NEON * .1 * exp(-length(m) * 3.5);
    }
    if (IS(dv_sky, 4.)) {
        for (int i = 0; i < 3; i++) {
            float k = float(i);
            float foot = .25 + .32 * k + .16 * sin(p.x * (2.2 + k) + ds_wind * .5 + k * 2.) + .06 * sin(p.x * 7. - ds_wind * .8);
            float up = p.y - foot;
            float fold = .55 + .45 * sin(p.x * (15. + 5. * k) + 3. * sin(p.x * 3. + ds_wind * .4 + k));
            c += mix(NEON, NIGHT, smoothstep(0., .75, up)) * fold * smoothstep(-.03, .05, up) * exp(-max(up, 0.) * 2.1) * (.65 + .6 * band(3. + k));
        }
        return c;
    }
    if (IS(dv_sky, 5.)) {
        vec2 m = p * rot(.75);
        float wob = m.y - .25 + .12 * sin(m.x * 2.3) + .05 * sin(m.x * 6. + 1.);
        float arm = exp(-wob * wob * 9.);
        float dustLane = smoothstep(.0, .12, abs(wob + .04 * sin(m.x * 9.)));
        float st = grains(m * 34. + 3., .5, ds_wind * 2.) + grains(m * 55. + 9., .5, ds_wind * 3.);
        return c + (mix(NIGHT, NEON, .5 + .5 * sin(m.x * 2. + 1.)) * .75 + mix(GOLD, vec3(1), .3) * st * (.6 + .9 * ds_b5)) * arm * (.3 + .7 * dustLane);
    }
    if (IS(dv_sky, 6.)) {
        vec2 m = p - vec2(0., .46);
        float r = length(m), a = atan(m.y, m.x);
        float corona = exp(-max(r - .52, 0.) * (3.6 - 1.2 * ds_b)) * (.6 + .25 * sin(a * 7. + sin(a * 3.) * 2. + ds_wind * .15) + .15 * sin(a * 19. - ds_wind * .1));
        c += mix(GOLD, NIGHT, smoothstep(.52, 1.25, r)) * corona * .75 * (1. - ds_eternity);   // it clears for the infinity loop
        return mix(c, NIGHT * .02, disc(m, .52) * (1. - ds_eternity));
    }
    if (IS(dv_sky, 7.)) {
        vec2 m = p * rot(-.6);
        for (int i = 0; i < 2; i++) {
            float k = float(i);
            vec2 g = vec2(m.x * (7. + 4. * k), m.y * (.8 + .3 * k) + ds_wind * (.55 + .2 * k));
            vec3 h = h32(vec2(floor(g.x), floor(g.y + h12(vec2(floor(g.x), k + 3.)) * 7.)) + k * 13.);
            float along = fract(g.y + h12(vec2(floor(g.x), k + 3.)) * 7.);
            c += mix(GOLD, NEON, h.x) * step(.5, h.y) * exp(-abs(fract(g.x) - .5) * 30.) * exp(-along * 7.) * smoothstep(0., .015, along) * (.8 + ds_b5);
        }
    }
    return c;
}

vec3 sky(vec2 p) {
    float y = p.y + .55;
    vec3 c = mix(NEON * .3, NIGHT * .14, smoothstep(-.1, .9, y));
    c = mix(c, NIGHT * .045, smoothstep(.6, 2.1, y));
    float band = sin(p.x * 1.7 + p.y * 2.3 + sin(p.y * 1.9 + ds_wind * .11) * 1.4);
    c += mix(NIGHT, NEON, .5 + .5 * band) * .06 * smoothstep(-1., 1., band);
    vec2 far = floor(dv_seed * vec2(37., 53.));
    float st = grains(p * 13. + 40. + far, .3, ds_wind * 3.) + .6 * grains(p * 23. + 7. + far, .3, ds_wind * 4.);
    return heavens(c + st * (.2 + 1.1 * ds_b5) * mix(vec3(1), NEON, .4) * smoothstep(-.1, .5, y), p);
}

vec3 dunes(vec3 c, vec2 p) {
    float sink = (1. - ds_dune) * 1.1;
    c += mix(NEON, NIGHT, .4) * exp(-5. * abs(p.y + .5 + sink * .4)) * (.3 + .35 * ds_b) * ds_dune;
    for (int i = 0; i < 3; i++) {
        float k = float(i), mine = band(3. - k);
        float x = p.x * (1.15 - .22 * k) + k * 2.7 + ds_wind * (.012 + .014 * k) + dv_seed * 9.;
        float a = x * 1.5 + .5 * sin(x * 1.1 + k);
        float ridge = 1. - abs(sin(a));                       // a sharp crest between two soft slopes
        float h = -.62 - .27 * k + (.3 - .03 * k) * ridge * ridge + .05 * sin(x * 3.1) - sink;
        float side = fract(x * .62) - .5;                     // where we stand across a pyramid
        if (IS(dv_land, 1.)) { ridge = max(0., 1. - abs(side) * 2.3); h = -.8 - .25 * k + (.62 - .1 * k) * ridge - sink; }
        if (IS(dv_land, 2.)) { ridge = .5 + .5 * sin(a); h = -.68 - .27 * k + .16 * ridge - sink; }
        if (IS(dv_land, 3.)) { ridge = .55 * (1. - abs(sin(a * 1.3))) + .3 * (1. - abs(sin(a * 3.1 + 1.))) + .15 * (1. - abs(sin(a * 7.3))); h = -.86 - .24 * k + (.8 - .16 * k) * ridge - sink; }
        if (IS(dv_land, 4.)) { ridge = smoothstep(.42, .55, .5 + .5 * sin(a * 1.2)) * (.75 + .25 * step(.8, .5 + .5 * sin(a * 1.2))); h = -.84 - .22 * k + (.42 - .08 * k) * ridge - sink; }
        if (IS(dv_land, 5.)) { ridge = .5; h = -.58 - .3 * k + .022 * sin(x * (7. - 1.5 * k) + ds_wind * 1.1) - sink; }
        float d = h - p.y;
        // spindrift: grains torn off the crest, moving with the wind
        float gust = exp(-max(-d, 0.) * (10. - 7. * mine)) * step(d, 0.) * (.35 + ridge);
        vec2 g = vec2(p.x * 9. - ds_wind * (7. + 2. * k), (p.y - h) * 30. + sin(p.x * 5. + ds_wind * 2.) * .8);
        c += AMBER * gust * grains(g, .5, ds_wind * 5.) * (.6 + 2.6 * mine) * ds_dune;
        c += AMBER * gust * (.04 + .16 * mine) * ds_dune;
        if (d <= 0.) continue;
        float ripple = .5 + .5 * sin(d * 70. / (1. + d * 2.) + sin(x * 6. + d * 4.) * 2.2);
        // the edge between the lit and the shaded face snakes down from the crest
        float fold = a + .55 * d * sin(d * 5. + k * 2.) + .25 * d;
        float lit = smoothstep(-.05, .1 + d * .5, -sin(fold) * cos(fold) * 2.);
        if (IS(dv_land, 1.)) { lit = smoothstep(-.008, .008, side) * step(.001, ridge) + .45 * step(ridge, .001); ripple = smoothstep(-.4, .4, sin(d * 95.)); }
        if (IS(dv_land, 2.)) { lit = .35 + .5 * smoothstep(-.7, .7, cos(a)); ripple = smoothstep(-.5, .5, sin(d * 58. + .6 * sin(x * 2.))); }
        if (IS(dv_land, 3.)) lit = smoothstep(-.1, .25, sin(a * 2.6 + d * 5. + 2. * sin(d * 9. + x * 3.)));
        if (IS(dv_land, 4.)) { lit = .25 + .6 * smoothstep(-.3, .5, sin(a * 5. + sin(d * 8.) * .5)); ripple = smoothstep(-.3, .3, sin(d * 48. + sin(x * 4.) * .7)); }
        float l = (.1 + .62 * lit) * (.75 + .25 * ripple) * exp(-d * 1.3) + (.45 + .9 * mine) * exp(-d * (45. - 25. * mine));
        l += grains(p * vec2(38., 46.) + k * 9., .22, ds_wind * 4. + p.x * 9.) * (.2 + .8 * ds_b5) * lit;
        vec3 body = sand(clamp(l * (.75 + .12 * k), 0., 1.) * .8) + NIGHT * .05 * (1. - lit);
        if (IS(dv_land, 5.)) {                                // water, with the light of the glass lying on it
            float swell = .5 + .5 * sin(d * (120. / (1. + d * 3.)) + sin(x * 9. + ds_wind) * 1.5 + ds_wind * 2.);
            float path = exp(-p.x * p.x * (9. - 5. * ds_b)) * pow(swell, 3.);
            body = mix(NIGHT * .1, NEON * .28, swell * exp(-d * 1.6)) + mix(GOLD, NEON, .25) * path * (.25 + .7 * mine) + NEON * exp(-d * 50.) * (.2 + .5 * mine);
            body += GOLD * grains(vec2(p.x * 16., d * 60.), .3, ds_wind * 9.) * path * (.4 + ds_b5);
        }
        c = mix(c, body, smoothstep(0., .012, d) * smoothstep(0., .15, ds_dune));
    }
    return c;
}

// ── HOURGLASS ────────────────────────────────────────────────────────────────────────────
vec3 halfWidth(vec3 y) {
    vec3 t = abs(y);
    if (IS(dv_glass, 1.)) return .032 + .41 * min(t / .66, vec3(1)) - .2 * smoothstep(.66, .92, t);
    if (IS(dv_glass, 2.)) return max(vec3(.034), sqrt(max(vec3(0), .1764 - (t - .47) * (t - .47))));
    if (IS(dv_glass, 3.)) return .032 + .41 * pow(t / .9, vec3(2.3));
    if (IS(dv_glass, 4.)) return .045 + .079 * (floor(t * 5.4) + smoothstep(0., .3, fract(t * 5.4)));
    if (IS(dv_glass, 5.)) return .032 + .4 * smoothstep(0., .26, t) * (.74 + .26 * cos((t - .32) * TAU / .55));
    return .032 + .41 * smoothstep(.02, .64, t) * sqrt(max(vec3(0), 1. - .3 * smoothstep(.6, .92, t)));
}

// ── FLASH SAFETY: every scene punches on a kick, but never within .4 s of the last punch, so fast music cannot flash it.
// The canvas is opaque, so the alpha of four corner pixels keeps the state: age (two bytes), peak, last kick.
float punch, cornerAlpha = 1.;
float corner(int x) { return texelFetch(prevFrame, ivec2(x, 0), 0).a; }
void feelKicks() {
    float age = min(1., (floor(corner(0) * 255. + .5) * 256. + floor(corner(1) * 255. + .5)) / 65535. + ds_dt / 60.), peak = corner(2);
    if (ds_kick > corner(3) + .12 && age >= .4) { age = 0.; peak = ds_kick; }
    punch = peak * pow(1. - min(1., age / .38), 3.);
    ivec2 px = ivec2(gl_FragCoord.xy);
    if (px.y > 0 || px.x > 3) return;
    float bits = floor(age * 65535. + .5);
    cornerAlpha = px.x == 0 ? floor(bits / 256.) / 255. : px.x == 1 ? mod(bits, 256.) / 255. : px.x == 2 ? peak : ds_kick;
}

vec3 hourglass(vec3 c, vec2 q) {
    float y = clamp(q.y, -.9, .9);
    vec3 ws = halfWidth(y + vec3(0., .01, -.01));
    float w = ws.x, dw = (ws.y - ws.z) * 50.;
    if (dv_glass > .5) dw = clamp(dw, -2.5, 2.5);             // a level step must not glow along the whole row
    float d = (abs(q.x) - w) / sqrt(1. + dw * dw);            // about the distance to the glass wall
    float inY = smoothstep(.9, .885, abs(q.y));
    float inside = smoothstep(.008, -.008, d) * inY;
    float lit = smoothstep(.2, 1., ds_glass);

    c *= 1. - .55 * inside * ds_glass;
    // the wall: a bright line, a soft inner fresnel, a glow outside
    vec3 rim = mix(NEON, NIGHT, .5 + .5 * sin(q.y * 3.2 + ds_wind * .7));
    c += rim * exp(-abs(d) * 110.) * inY * (.5 + 1.3 * lit) * ds_glass;
    c += rim * exp(-abs(d) * 14.) * inY * (.08 + .2 * lit + .35 * ds_b2 + .45 * punch + .8 * ds_tick) * ds_glass;
    c += vec3(.8, .95, 1.) * inside * exp(-abs(q.x / w + .72 * cos(ds_ang)) * 26.) * smoothstep(.12, .4, abs(q.y)) * .5 * ds_glass;

    // sand: the top drains to a dimple, the bottom grows to a cone. sqrt keeps the area honest.
    float top = .885 * sqrt(ds_fill), bot = .8 * (1. - sqrt(ds_fill));
    float r = abs(q.x);
    float surfT = top - .035 * smoothstep(0., .2, top) * exp(-r * r * 34.);
    float surfB = -.89 + bot * (1.06 - .5 * r) - .05 * r * r;
    float dT = min(surfT - q.y, q.y + .01), dB = surfB - q.y;
    float sandIn = max(smoothstep(0., .01, dT), smoothstep(0., .01, dB)) * inside;
    float isTop = step(0., q.y);
    vec2 s = vec2(q.x / (.25 + w), q.y + isTop * ds_fall * .16 * ds_flow);
    vec2 m = q * (isTop * 2. - 1.);                           // the two bulbs match, so a finished turn leaves no jump
    float strata = .5 + .5 * sin(m.y * 34. + sin(m.x * 7. + ds_fall * .4) * 1.6);
    if (IS(dv_sand, 2.)) strata = 1.6 * pow(.5 + .5 * sin(m.x * 9. + 3. * sin(m.y * 6. + 2. * sin(m.x * 8. + ds_fall * .3))), 2.) - .3;
    if (IS(dv_sand, 3.)) {
        vec2 hx = m * vec2(13., 11.258);                      // a hexagon grid
        vec2 h1 = (fract(hx / vec2(1., 1.732)) - .5) * vec2(1., 1.732), h2 = (fract(hx / vec2(1., 1.732) + .5) - .5) * vec2(1., 1.732);
        vec2 hc = abs(dot(h1, h1) < dot(h2, h2) ? h1 : h2);
        strata = 1.9 * smoothstep(.38, .48, max(hc.x, dot(hc, vec2(.5, .866)))) - .5;
    }
    if (IS(dv_sand, 4.)) strata = 1.5 * smoothstep(-.25, .25, sin((m.y - abs(m.x) * .9) * 42.)) - .4;
    float l = .42 + .14 * strata + .5 * exp(-min(max(dT, dB), 1.) * 22.) + .3 * exp(d * 16.);
    l += (grains(s * vec2(24., 40.), .5, ds_fall * 5.) + .6 * grains(s * vec2(41., 60.) + 5., .5, ds_fall * 7.)) * (.25 + .9 * ds_b4);
    c = mix(c, sand(clamp(l, 0., 1.35)) * (.75 + .35 * ds_b + .3 * punch), sandIn * lit);
    if (IS(dv_sand, 1.)) {                                    // layers of coloured sand, like a bottle from a bazaar
        float lay = m.y * 9. + .35 * sin(m.x * 9.) + .2 * sin(m.x * 17. + 1.), hue = mod(floor(lay), 4.);
        vec3 dye = hue < 1. ? NEON * .8 : hue < 2. ? GOLD : hue < 3. ? NIGHT * 1.1 : AMBER;
        c = mix(c, dye * (.45 + .5 * l) * (.75 + .35 * ds_b + .3 * punch), sandIn * lit * .92);
    }
    c += AMBER * inside * lit * .06;

    // the stream, from the neck to the pile, and its splash
    float run = ds_flow * lit * smoothstep(.0, .004, ds_fill);
    float sw = .008 + .022 * ds_b + .022 * punch;
    float col = smoothstep(.03, 0., q.y) * smoothstep(-.012, .012, q.y - surfB);
    float fall = grains(vec2(q.x / sw * .8 + 3.5, q.y * 13. + ds_fall * 11.), .9, 0.);
    c += GOLD * run * col * (exp(-r / sw) * (.8 + .8 * ds_b) + exp(-r * r / (sw * sw * 5.)) * fall * 1.4);
    vec2 sp = vec2(q.x, q.y - surfB);
    float splash = exp(-dot(sp, sp) * (90. - 40. * ds_b - 30. * punch)) * inside;
    c += GOLD * run * splash * (.2 + .9 * ds_b + 1.3 * punch);
    // snare: sparks thrown off the neck, flying further as the hit dies
    vec2 sk = vec2(atan(q.x, q.y) * 5., log(length(q) + .02) * 5. + ds_snare * 6.);
    c += mix(GOLD, NEON, .35) * grains(sk * 1.7, .75, 0.) * ds_snare * exp(-abs(length(q) - .75 + .6 * ds_snare) * 4.) * 2.6 * lit;
    c += AMBER * run * splash * grains(sp * 34. + vec2(0., -ds_fall * 3.), .5, ds_fall * 9.) * 1.5;

    // end plates and posts
    float plate = max(abs(q.x) - .5, abs(abs(q.y) - .935) - .035);
    if (IS(dv_frame, 1.)) plate = (abs(length(vec2(q.x, (abs(q.y) - .93) * 5.)) - .44) - .05) * .6;
    if (IS(dv_frame, 2.)) plate = max(abs(q.x) - .5, max(.9 - abs(q.y), abs(q.y) - .94 - .2 * max(0., 1. - abs(q.x) * 2.)));
    if (IS(dv_frame, 3.)) plate = max(abs(q.x) - .2, abs(abs(q.y) - .93) - .02);
    if (IS(dv_frame, 4.)) plate = max(abs(q.x) - .5 + .08 * step(abs(q.y), .95), abs(abs(q.y) - .945) - .05);
    float notch = step(.25, abs(fract(q.x * 14.) - .5));      // the end plates are a meter: bass in the middle, highs outside
    float meter = band(floor(abs(q.x) * 14. + .5) * .72);
    c += GOLD * notch * step(plate, -.012) * smoothstep(.15, .8, meter) * lit * 1.6;
    c = mix(c, sand(.42 + .1 * notch + .75 * notch * meter * step(plate, -.012)) * (.35 + .65 * lit), smoothstep(.006, -.006, plate) * smoothstep(.1, .5, ds_glass));
    c += AMBER * exp(-max(plate, 0.) * (26. - 10. * punch)) * (.14 + .3 * ds_e + .3 * punch) * ds_glass;
    float post = max(abs(abs(q.x) - .465) - .006, abs(q.y) - .9);
    if (IS(dv_frame, 1.)) return c;
    if (IS(dv_frame, 2.)) {                                   // two strands round each other
        float wind = .028 * sin(q.y * 21. + ds_wind * .8);
        post = max(min(abs(abs(q.x) - .465 - wind), abs(abs(q.x) - .465 + wind)) - .007, abs(q.y) - .9);
    }
    if (IS(dv_frame, 3.)) {                                   // beads circling the neck, brighter in front
        for (int i = 0; i < 2; i++) {
            vec2 e = q * rot(i == 0 ? .28 : -.28);
            float el = length(e * vec2(1., 3.8)), ea = atan(e.y * 3.8, e.x) + ds_wind * (i == 0 ? .5 : -.5);
            float bead = length(vec2((fract(ea / TAU * 14.) - .5) * .2, (el - .47) * .5));
            c += mix(GOLD, NEON, float(i)) * (exp(-abs(el - .47) * 60.) * .25 + smoothstep(.032, .012, bead) * (.8 + punch)) * (e.y < 0. ? 1. : .4) * ds_glass;
        }
        return c;
    }
    if (IS(dv_frame, 4.)) {
        float px = (abs(q.x) - .485) / .035, flute = .45 + .55 * abs(sin(px * 5.));
        return mix(c, sand(.35 + .4 * flute * (.7 - .3 * px)) * (.35 + .65 * lit), smoothstep(1., .85, abs(px)) * step(abs(q.y), .9) * smoothstep(.1, .5, ds_glass));
    }
    c += AMBER * exp(-max(post, 0.) * 120.) * .5 * ds_glass;
    return c;
}

// ── SANDSTORM: domain-warped neon currents with grains riding them ───────────────────────
vec3 storm(vec2 p) {
    float turn = dv_flow > 3.5 ? ds_swirl * .5 : ds_swirl;   // falls and contours are packed tight, so they flash at full speed
    vec2 q = p * 1.25;
    if (IS(dv_flow, 1.)) q = vec2(sqrt(q.x * q.x + .004) * 1.25, q.y);
    if (IS(dv_flow, 2.)) {
        float a = atan(q.y, q.x), w = TAU / 8.;
        a = abs(mod(a, w) - .5 * w);
        q = length(q) * vec2(cos(a), sin(a)) * 1.4;
    }
    if (IS(dv_flow, 3.)) q *= rot(2.6 * log(length(q) + .12) - turn * .3);
    if (IS(dv_flow, 4.)) q = vec2(q.x * 2.3, q.y * .5 + turn * .5);
    if (IS(dv_flow, 5.)) q *= .62;
    q += dv_seed * vec2(5.3, 3.7) * (IS(dv_flow, 2.) || IS(dv_flow, 1.) ? .3 : 1.);
    q *= rot(.5 * exp(-dot(p, p) * .8) * sin(turn * .5) + turn * .12);
    float amp = .0;
    for (int i = 1; i < 5; i++) {
        float k = float(i);
        q += (.62 / k) * sin(q.yx * k * vec2(1.25, 1.5) + turn * vec2(1., .8) + k * vec2(1.7, 4.1));
        amp += sin(q.x + q.y) / k;
    }
    float flow = q.x * 1.6 + q.y * .7;
    if (IS(dv_flow, 5.)) flow *= 3.4;
    float line = pow(.5 + .5 * sin(flow * 3.2), 8. - 5. * ds_b);   // bass thickens the currents
    float fine = pow(.5 + .5 * sin(flow * 11. + amp * 2.), 5.);
    float hue = .5 + .5 * sin(amp * 1.5 + turn * .3);
    vec3 neon = mix(NIGHT, NEON, smoothstep(.25, .75, hue));
    vec3 c = neon * (line * (.35 + .5 * ds_b1 + .5 * punch) + fine * (.08 + .5 * ds_b3 + .5 * ds_snare) + .04);
    float gold = smoothstep(.45, .9, .5 + .5 * sin(amp * 2.3 + 2.));
    c = mix(c, GOLD * (line * (.5 + .6 * ds_b2) + fine * (.15 + .5 * ds_snare)), gold * .75);
    vec2 g = vec2(flow * 5. , (q.y - q.x) * 6. - ds_swirl * 5.);
    float gr = grains(g * 1.6, .45, ds_swirl * 9.) + .7 * grains(g * 3.1 + 11., .4, ds_swirl * 12.);
    c += mix(GOLD, neon, .25) * gr * (.3 + 1.1 * ds_b5 + .7 * ds_b4) * (.35 + line);
    float reach = ds_storm * 2.6;                             // it spreads out from the neck
    return c * smoothstep(reach, reach - .9, length(p));
}

// ── TEMPLE: gyroscope rings of glyphs round a sundial ────────────────────────────────────
float glyph(vec2 id, vec2 f) {                                // strokes in a mirrored cell, f in -.5...5
    vec3 h = h32(id);
    if (IS(dv_glyph, 1.)) {                                   // a 3 by 3 punch card
        vec2 g = clamp(floor(f * 4.2 + .5), -1., 1.);
        return max(.0, length(f - g / 4.2) - .035) + step(h12(id * 7. + g), .42) * 9.;
    }
    if (IS(dv_glyph, 2.)) {                                   // a stave and two slanted arms
        float stave = abs(f.x + .12) + max(abs(f.y) - .34, 0.);
        float arm = abs(f.y - .2 + (f.x + .12) * (h.x > .5 ? 1. : -1.) * .8) + max(abs(f.x - .06) - .18, 0.);
        float arm2 = abs(f.y + .14 + (f.x + .12) * (h.y > .5 ? 1. : -1.) * .8) + max(abs(f.x - .06) - .18, 0.);
        return min(stave, min(arm, h.z > .35 ? arm2 : 9.));
    }
    if (IS(dv_glyph, 3.)) {                                   // phases of the moon
        float moon = length(f) - .27, bite = length(f - vec2((h.x - .5) * .7, 0.)) - .25;
        return min(abs(moon), max(.0, max(moon, -bite)));
    }
    if (IS(dv_glyph, 4.)) return abs(f.y - .17 * sin(f.x * (h.x > .5 ? 12.566 : 6.283) + (h.y > .5 ? 0. : PI))) * .7;
    f.x = abs(f.x);
    float d = abs(f.x - .3 * step(.4, h.x)) + max(abs(f.y) - .3, 0.);
    d = min(d, abs(f.y - floor(h.y * 3.) * .25 + .25) + max(f.x - .32, 0.));
    float shape = h.z < .33 ? abs(length(f - vec2(0., .12)) - .15) : h.z < .66 ? abs(f.x + abs(f.y) - .28) : abs(f.x * .8 + f.y - .2) + max(-f.y - .1, 0.);
    return min(d, shape);
}

vec3 temple(vec2 p) {
    vec3 c = vec3(0);
    float loose = 1. - ds_temple;                             // grains drift in and lock
    vec2 j = (h32(floor(p * 70.)).xy - .5) * loose * loose * 1.1;
    vec2 q = p + j;
    float hold = smoothstep(.1, .8, ds_temple);
    float dust = .62 + .5 * h12(floor(p * 95.));

    // the sundial, facing us
    float r = length(q), a = atan(q.y, q.x);
    float turn = a + ds_spin * .5;
    float rays = abs(fract(turn * (12. + dv_rays) / TAU) - .5) * 12. / (12. + dv_rays);
    float dial = smoothstep(.012, .0, abs(r - .2)) + smoothstep(.01, 0., abs(r - .235));
    dial += smoothstep(.09, .03, rays * r * 1.6) * smoothstep(.25, .27, r) * smoothstep(.36 + .12 * ds_b, .3, r);
    dial += smoothstep(.13 + .02 * punch, .09, r) * .9;
    c += GOLD * dial * dust * (.5 + .4 * ds_b + .4 * punch) + AMBER * exp(-r * 6.) * (.2 + .5 * ds_b + .9 * punch);

    for (int i = 0; i < 4; i++) {
        float k = float(i), R = .5 + .165 * k, mine = band(1. + k);
        float dir = mod(k, 2.) * 2. - 1.;
        float az = k * 1.3 + ds_spin * .35 * dir, tilt = .35 + .55 * (.5 + .5 * sin(ds_spin * .5 + k * 1.9));
        if (IS(dv_rings, 1.)) { az = ds_spin * .3; tilt = .75 + .2 * sin(ds_spin * .4); }
        if (IS(dv_rings, 2.)) { az = k * PI / 4. + ds_spin * .25; tilt = 1.16; R = .74 + .08 * k; }
        vec3 n = vec3(sin(tilt) * cos(az), sin(tilt) * sin(az), cos(tilt));
        float z = -dot(q, n.xy) / n.z;                        // where the ring's plane passes under this pixel
        float rr = length(vec3(q, z));
        float v = (rr - R) / .068;
        if (abs(v) > 2.6) continue;
        vec3 u = normalize(vec3(n.z, 0., -n.x)), t = cross(n, u);
        float ang = atan(dot(vec3(q, z), t), dot(vec3(q, z), u)) - ds_spin * dir * (.9 - .12 * k);
        float cells = 18. + 6. * k, x = ang / TAU * cells;
        vec2 id = vec2(mod(floor(x), cells), k * 17. + 3.);
        float band = smoothstep(1.04, .96, abs(v));
        float gl = smoothstep(.1, .03, glyph(id, vec2(fract(x) - .5, v * .58)));
        float edge = smoothstep(.14, .04, abs(abs(v) - .95));
        float note = abs(fract(id.x / cells - ds_melody + .25 * k + .5) - .5);   // the melody lights the glyph it stands on
        float pulse = 1.5 * smoothstep(.09, .02, note) * ds_e + .8 * ds_snare * step(.6, h12(id + floor(ds_spin * 9.)));
        float near = .55 + .45 * clamp(z / R + .3, -1., 1.);
        vec3 body = SHADE * .3 * band + sand(.5 + .3 * near) * edge * dust + mix(AMBER, GOLD, near) * gl * band * dust * (.3 + .3 * near + 1.1 * mine + pulse);
        body += mix(NEON, NIGHT, .5 + .5 * sin(ang * 2. + k)) * exp(-max(abs(v) - 1., 0.) * 3.5) * (.08 + .4 * mine);
        c = mix(c, body, band * .85 * hold) + body * (1. - band * .85);
    }
    float a2 = atan(p.y, p.x), r2 = length(p);                // light shafts fill the hall behind the rings
    float shaft = pow(.5 + .5 * sin(a2 * 6. + ds_spin * .6 + sin(r2 * 2. - ds_spin) * .5), 4.);
    float shaft2 = pow(.5 + .5 * sin(a2 * 9. - ds_spin * .8), 6.);
    c += (mix(NIGHT, NEON, exp(-r2 * 1.1)) * shaft + NEON * .7 * shaft2) * (.12 + .4 * ds_b2 + .35 * punch) * smoothstep(.12, .5, r2) * exp(-r2 * .45);
    vec2 g = p * rot(ds_spin * .2);
    c += GOLD * grains(g * 15., .3, ds_spin * 14.) * (.2 + .8 * loose + 1.1 * ds_b5) * smoothstep(1.7, .3, length(p));
    return c * hold;
}

// ── SHATTER: glass and sand past the viewer ──────────────────────────────────────────────
vec3 shatter(vec2 p) {
    vec3 c = vec3(0);
    float r = length(p) + 1e-3, a = atan(p.y, p.x) / TAU, lr = log(r);
    for (int i = 0; i < 3; i++) {                             // sand: long streaks in (angle, log radius)
        float k = float(i), n = 46. + 34. * k;
        // short or fast streaks blink past a spot: spiral ones fly slower, straight ones are longer
        vec2 uv = vec2(a * n + k * 5., IS(dv_break, 3.) ? lr * (2.2 + k) - ds_blow * .3 * (3.4 + 1.6 * k) : .45 * (lr * (2.2 + k) - ds_blow * (3.4 + 1.6 * k)));
        uv.x += .8 * sin(uv.y * .35 + k);
        if (IS(dv_break, 3.)) uv.x += lr * n * .16;
        else uv.y += h12(vec2(mod(floor(uv.x), n), k * 17. + 3.));   // each starts at its own radius, so the ends draw no ring
        vec2 id = floor(uv);
        id.x = mod(id.x, n);
        vec3 h = h32(id + k * 31.);
        vec2 f = fract(uv) - .5;
        float s = smoothstep(.34, 0., abs(f.x + (h.x - .5) * .4)) * smoothstep(-.5, .35, f.y) * smoothstep(.5, .4, f.y);
        vec3 tint = h.y < mix(.62, 1., ds_new) ? GOLD : h.y < .82 ? NEON : NIGHT * 1.4;
        float glow = IS(dv_break, 3.) ? .7 + .5 * band(1. + 2. * k) : .45 + 1.1 * band(1. + 2. * k);   // spiral ones fill the screen: a softer pulse
        c += tint * s * step(.45, h.z) * smoothstep(.03, .4, r) * (glow + .6 * ds_burst);
    }
    for (int i = 0; i < 3; i++) {                             // shards: tumbling triangles, zooming
        float k = float(i), z = fract(ds_blow * .22 + k / 3.);
        vec2 q = p * rot(k * 2.1 + ds_blow * .06) * mix(5.5, .75, sqrt(z)) + k * 4.4;
        vec3 h = h32(floor(q) + k * 7. + 9. * floor(ds_blow * .22 + k / 3.));
        vec2 f = (fract(q) - .5 - (h.xy - .5) * .3) * rot(h.z * TAU + ds_blow * (h.x - .5) * 3.);
        f.x *= 1. + .8 * sin(ds_blow * 2. + h.y * TAU);
        if (IS(dv_break, 1.)) f = vec2(f.x * 3.2, f.y * .62);
        float d = max(max(dot(f, vec2(.87, .5)), dot(f, vec2(-.87, .5 + .3 * h.x))), -f.y) - .1 - .09 * h.y;
        if (IS(dv_break, 2.)) d = max(max(abs(f.x), abs(f.y)), (abs(f.x) + abs(f.y)) * .76) - .12 - .09 * h.y;
        vec2 cell = abs(fract(q) - .5);                       // a shard's glow ends before its cell does
        float fade = smoothstep(0., .25, z) * smoothstep(1., .75, z) * step(.35, h.z) * smoothstep(.5, .36, max(cell.x, cell.y));
        vec3 ir = mix(NEON, mix(NIGHT, GOLD, h.x), .5 + .5 * sin(f.x * 9. + h.y * 9. + ds_blow));
        c += ir * fade * (exp(-abs(d) * 55.) * (.7 + 1.6 * ds_snare) + .2 * smoothstep(0., -.02, d) + .1 * exp(-max(d, 0.) * 14.));
    }
    float core = exp(-r * (4.2 - 2. * ds_new - .8 * ds_b));
    vec3 heart = NIGHT * smoothstep(.3, .1, core) + mix(AMBER, GOLD, smoothstep(.35, .8, core)) * smoothstep(.2, .55, core);
    c += heart * core * (.6 + .8 * ds_b + .7 * punch + 1.2 * ds_burst + 1.1 * ds_new);
    c += mix(NIGHT, NEON, .5 + .5 * sin(a * TAU * 3. + lr * 3. - ds_blow)) * .1;
    return c;
}

// ── ETERNITY: a river of sand round a lemniscate, which is an hourglass on its side ──────
vec3 eternity(vec2 p, float halfW) {
    float a = mix(1.02, min(1.02, halfW * .75), smoothstep(.35, .95, abs(sin(ds_ang))));
    vec2 q = p * rot(ds_ang + PI / 2.) / a;
    q *= 1. - .1 * punch;
    if (IS(dv_loop, 1.) && abs(q.y) > abs(q.x)) q = q.yx;     // the curve lives in two quarters; use all four
    float r2 = dot(q, q) + 1e-4;
    float F = r2 * r2 - (q.x * q.x - q.y * q.y);
    vec2 G = 4. * r2 * q - 2. * vec2(q.x, -q.y);
    float d = F / sqrt(dot(G, G) + .05);                      // about the distance to the curve, signed
    float s = clamp(q.y / (abs(q.x) + 1e-4), -1., 1.);
    float t = atan(s, sqrt(1. - s * s));                      // the curve's own parameter, sin t = y / x
    if (q.x < 0.) t = PI + t;
    float u = t / TAU;
    float wid = .075 + .035 * sin(t * 2. + ds_loop) + .05 * ds_b;
    // above and below the crossing the parameter jumps, and no curve is there to need it
    float seam = smoothstep(1.7, .95, abs(q.y) / (abs(q.x) + .02));
    float body = exp(-d * d / (wid * wid)) * seam;
    float sparkle = 0.;
    for (int i = 0; i < 3; i++) {
        float k = float(i), n = 40. + 22. * k;
        vec2 g = vec2(u * n - ds_loop * (3. + 1.5 * k), d * (26. + 9. * k) + k * 3. + sin(t * 3. + ds_loop + k * 2.) * 1.2);
        g.x = mod(g.x, n);
        sparkle += grains(g, .6, ds_loop * 11.) * exp(-d * d / (wid * wid * (1.4 + 1.6 * k)));
    }
    // everything along the curve repeats twice round it, so the two branches agree where they cross
    float comet = pow(.5 + .5 * cos(t * 2. - ds_loop * 2.4), 6.);
    float strand = pow(.5 + .5 * sin(d * 60. + sin(t * 2. - ds_loop) * 3.), 3.);
    vec3 edge = mix(NEON, NIGHT, .5 + .5 * sin(t * 2. + ds_loop * .7));
    vec3 c = (edge * (1. - body) + AMBER * body) * body * (.12 + strand * (.15 + .7 * ds_b2) + .15 * ds_b1);
    c += GOLD * sparkle * seam * (.4 + 1.1 * ds_b5 + .8 * ds_snare) + GOLD * body * comet * (.4 + .8 * ds_b3);
    c += mix(edge, NIGHT, 1. - seam) * exp(-abs(d) * 7.) * (.12 + .45 * ds_b);
    c += GOLD * exp(-r2 * 70.) * (.5 + .6 * ds_b + .6 * punch);
    // the curves around it (Cassini ovals, the same family) carry the current out to the screen's edge
    float L = .5 * log(r2 * r2 - 2. * (q.x * q.x - q.y * q.y) + 1.);
    float line = pow(.5 + .5 * sin(L * 11. - ds_loop * 1.6), 14.) * smoothstep(.05, .5, abs(L)) * exp(-abs(L) * .55);
    float along = .35 + .65 * pow(.5 + .5 * sin(atan(q.y, q.x) * 3. + L * 4. - ds_loop * 2.), 2.);
    c += mix(NIGHT, NEON, .5 + .5 * sin(L * 2.5 - ds_loop * .5)) * line * along * (.1 + .5 * ds_b4);
    c += mix(AMBER, NEON, .3) * line * grains(q * 26., .6, ds_loop * 9.) * (.7 + 1.6 * ds_b3);
    return c;
}

// ── MIDNIGHT: numerals made of sand ──────────────────────────────────────────────────────
float seg(vec2 p, vec2 a, vec2 b) {
    vec2 v = b - a, w = p - a;
    return length(w - v * clamp(dot(w, v) / dot(v, v), 0., 1.));
}
float digit(vec2 p, int n) {                                  // about 1 wide and 2 tall, centred
    int m = n == 0 ? 63 : n == 1 ? 6 : n == 2 ? 91 : n == 3 ? 79 : n == 4 ? 102 : n == 5 ? 109 : n == 6 ? 125 : n == 7 ? 7 : n == 8 ? 127 : 111;
    float d = 9.;
    const float g = .07;
    if ((m & 1) > 0)  d = min(d, seg(p, vec2(-.5 + g, 1.), vec2(.5 - g, 1.)));
    if ((m & 2) > 0)  d = min(d, seg(p, vec2(.5, 1. - g), vec2(.5, g)));
    if ((m & 4) > 0)  d = min(d, seg(p, vec2(.5, -g), vec2(.5, -1. + g)));
    if ((m & 8) > 0)  d = min(d, seg(p, vec2(-.5 + g, -1.), vec2(.5 - g, -1.)));
    if ((m & 16) > 0) d = min(d, seg(p, vec2(-.5, -g), vec2(-.5, -1. + g)));
    if ((m & 32) > 0) d = min(d, seg(p, vec2(-.5, 1. - g), vec2(-.5, g)));
    if ((m & 64) > 0) d = min(d, seg(p, vec2(-.5 + g, 0.), vec2(.5 - g, 0.)));
    return d;
}
float number(vec2 p, int n, int places) {
    float d = 9.;
    for (int i = 0; i < places; i++) {
        d = min(d, digit(p - vec2((float(places - 1) * .5 - float(i)) * 1.6, 0.), n % 10));
        n /= 10;
    }
    return d;
}
vec3 numerals(vec3 c, vec2 p, float d, float w, float glow) {
    float stroke = smoothstep(.13, .1, d);
    float gr = .75 + .55 * grains(p * 42., .8, ds_fall * 12.);
    float out1 = max(d - .1, 0.);
    c = mix(c, SHADE * .12, w * .9 * smoothstep(.34, .16, d));  // a dark violet edge, so gold reads on gold
    c *= 1. - .6 * w * exp(-out1 * 1.6);
    c += AMBER * w * exp(-out1 * 5.) * smoothstep(.12, .3, d) * (.3 + glow);
    return mix(c, mix(GOLD, vec3(1., .9, .55), .3) * gr * (3. + 2. * glow), stroke * w);
}

vec3 prevAt(vec2 uv) {                                        // the buffer is NEAREST, so filter by hand
    vec2 x = uv * iResolution.xy - .5, f = fract(x);
    vec2 b = (floor(x) + .5) / iResolution.xy, e = 1. / iResolution.xy;
    vec3 c = mix(mix(texture(prevFrame, b).rgb, texture(prevFrame, b + vec2(e.x, 0.)).rgb, f.x),
                 mix(texture(prevFrame, b + vec2(0., e.y)).rgb, texture(prevFrame, b + e).rgb, f.x), f.y);
    c *= c;                                                   // back to linear, then undo the soft ceiling:
    float m = max(c.r, max(c.g, c.b)) + 1e-4;                 // it lifts dark values, and trails would never die
    return c * (-log(1. - min(m, .985)) / 1.35) / m;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    feelKicks();
    vec2 res = iResolution.xy;
    float unit = min(.36 * res.y, .8 * res.x);                // the glass fits a tall screen and a square one
    vec2 p = (fragCoord - .5 * res) / unit;
    float halfW = .5 * res.x / unit;
    float far = length(p), wave = far - (1. - ds_burst) * 3.;  // a drop bends the picture outward as it passes
    p -= p / (far + .05) * exp(-wave * wave * 30.) * ds_burst * .16 * (IS(dv_break, 3.) ? 1. - ds_shatter : 1.);   // bent spiral streaks flash

    GOLD  = max(oklch2rgb(vec3(.86, .165, ds_gold + .08)), 0.);
    AMBER = max(oklch2rgb(vec3(.72, .175, ds_gold - .32)), 0.);
    SHADE = max(oklch2rgb(vec3(.36, .15, min(ds_hueA + .1, 5.2))), 0.);
    NIGHT = max(oklch2rgb(vec3(.62, .235, ds_hueA)), 0.);
    NEON  = max(oklch2rgb(vec3(.80, .155, ds_hueB)), 0.);

    vec3 c = sky(p) * (1. - .5 * max(ds_temple, ds_shatter));
    if (ds_dune > ON) c = dunes(c, p);
    if (ds_storm > ON) {
        vec3 s = storm(p);
        c = c * (1. - .7 * ds_storm * smoothstep(0., .5, max(s.r, max(s.g, s.b)))) + s * min(1., ds_storm * 1.5);
    }
    if (ds_glass > ON) c = hourglass(c, p * rot(ds_ang) * (1. - .09 * punch));
    if (ds_temple > ON) c = c * (1. - .5 * ds_temple) + temple(p * max(1., 1.12 / halfW) * (1. - .08 * punch));
    if (ds_eternity > ON) c += eternity(p, halfW) * ds_eternity;
    if (ds_shatter > ON) c = c * (1. - .7 * ds_shatter) + shatter(p * (1. - (IS(dv_break, 3.) ? .05 : .14) * punch)) * ds_shatter;

    // trails: last frame, carried along by whatever is moving the sand, taking the brighter of the two
    if (ds_trail > ON && iFrame > 2) {
        vec2 v = vec2(-p.y, p.x) * .0035 * ds_storm + p * (.013 + .012 * ds_burst) * ds_shatter + vec2(.002, .0006) * ds_dune;
        v += vec2(sin(p.y * 4. + ds_swirl), cos(p.x * 4. - ds_swirl)) * .003 * ds_storm;
        vec3 old = prevAt(((p - v * ds_dt) * unit + .5 * res) / res);
        float keep = pow(.72 + .22 * ds_trail, ds_dt);
        c = max(c, old * keep - .0015);
    }

    if (ds_count >= 0.) {
        int n = int(ceil(ds_count));
        float s = .36 * (1. + .22 * ds_tick) * min(1., halfW / .8);
        c = numerals(c, p, number(p / s, n, n > 9 ? 2 : 1), 1., ds_tick);
    }
    if (ds_yearW > ON) {
        float s = min(.3, halfW / 4.2);
        c = numerals(c, p, number(p / s, int(ds_year + .5), 4), ds_yearW, .15 + .3 * punch);
    }

    c *= 1. - .25 * smoothstep(.9, 1.9, length(p));
    c = noMagenta(max(c, 0.));
    float m = max(c.r, max(c.g, c.b)) + 1e-4;                 // soft ceiling that keeps the hue: no white-out
    c *= (1. - exp(-1.35 * m)) / m;
    fragColor = vec4(sqrt(max(c, 0.)), cornerAlpha);
}
