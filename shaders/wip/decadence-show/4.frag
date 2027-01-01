// @fullscreen: true
// @mobile: true
// @name: sands of eternity
// @tags: decadence, story, sand, rave
// https://visuals.beadfamous.com/?shader=wip/decadence-show/4&wavelet=true&controller=wavelet-ease&controller=decadence-hourglass&controller=decadence-roomlight&controller=decadence-taprec&fullscreen=true
//
//  SANDS OF ETERNITY. One hourglass of glowing sand, six acts, one continuous story:
//  DUSK, HOURGLASS, SANDSTORM, TEMPLE, SHATTER, ETERNITY, and round again.
//  controllers/decadence-hourglass.js decides what is on; this file only paints it.
//  4: each act has a drop of its own, and fills up from sparse to full as the music does.
//  Each act is skipped when its level is zero, so a frame pays for one or two of them.

uniform float ds_dune, ds_glass, ds_flow, ds_storm, ds_temple, ds_shatter, ds_eternity, ds_trail;
uniform float ds_hueA, ds_hueB, ds_gold;
uniform float ds_fill, ds_ang;
uniform float ds_wind, ds_fall, ds_swirl, ds_spin, ds_blow, ds_loop;
uniform float ds_b0, ds_b1, ds_b2, ds_b3, ds_b4, ds_b5;      // the wavelet octave bands, low to high
uniform float ds_e, ds_b, ds_kick, ds_snare, ds_melody, ds_burst, ds_dt;
uniform float ds_count, ds_tick, ds_new, ds_year, ds_yearW;
uniform float dr_react, dr_sec, dr_slam, dr_air, dr_lead, dr_rush;  // how hard to answer the music: K7 REACTIVITY
uniform float dr_e, dr_b, dr_b0, dr_b1, dr_b2, dr_b3, dr_b4, dr_b5;

#define PI  3.14159265
#define TAU 6.28318531
#define ON  0.004

// What the picture hears. An older decadence-hourglass sends no dr_ values; then it hears what it always did.
float LOUD, BASS, B0, B1, B2, B3, B4, B5, RE, LEAD;
float DROP;                                                   // seconds since the last drop, from its decay
float FULL = .6, TIGHT = 0., STEP = 0., YEAR = 0.;                       // how full this part is; how wound up before a drop; kicks so far, eased
float swell(float peak) { float x = DROP / peak; return x * exp(1. - x) * min(1., RE); }   // 0 at the drop, 1 at `peak` seconds, back to 0
void listen() {
    bool on = dr_react > 0.;
    // fast streaks, fine glyphs and the lit glass flash when thrown harder, so there the knob adds little or nothing
    RE = on ? min(dr_react, 1.25 - .25 * max(ds_temple, max(ds_shatter, max(ds_new, .8 * ds_glass)))) * (1. - .2 * ds_new) : 0.;
    LEAD = (dr_lead - .5) * RE;
    DROP = on && dr_slam > .002 ? -5. * log(dr_slam) : 31.;
    LOUD = on ? dr_e : ds_e;  BASS = on ? dr_b : ds_b;
    B0 = on ? dr_b0 : ds_b0;  B1 = on ? dr_b1 : ds_b1;  B2 = on ? dr_b2 : ds_b2;
    B3 = on ? dr_b3 : ds_b3;  B4 = on ? dr_b4 : ds_b4;  B5 = on ? dr_b5 : ds_b5;
}

// The palette, in linear light. Dim sand goes to violet, never to brown.
vec3 GOLD, AMBER, NIGHT, NEON, SHADE;

float band(float i) {                                         // band i, gliding between neighbours
    return i < 1. ? mix(B0, B1, i) : i < 2. ? mix(B1, B2, i - 1.) : i < 3. ? mix(B2, B3, i - 2.)
         : i < 4. ? mix(B3, B4, i - 3.) : mix(B4, B5, min(i - 4., 1.));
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

// ── FLASH SAFETY: the picture punches on a kick, but never within .4 s of the last punch, so fast music or a strobe cannot flash it.
// The canvas is opaque, so the alpha of four corner pixels keeps the state: age (two bytes), peak, last kick.
float punch, ring, since, cornerAlpha = 1.;
float corner(int x) { return texelFetch(prevFrame, ivec2(x, 0), 0).a; }
float corner16(int x) { return (floor(corner(x) * 255. + .5) * 256. + floor(corner(x + 1) * 255. + .5)) / 65535.; }
float byte16(float v, int low) { float b = floor(clamp(v, 0., 1.) * 65535. + .5); return low == 0 ? floor(b / 256.) / 255. : mod(b, 256.) / 255.; }
float toward(float was, float to, float secs) { return iFrame < 3 ? to : was + (to - was) * (1. - exp(-ds_dt / 60. / secs)); }
void feelKicks() {
    float age = min(1., corner16(0) + ds_dt / 60.), peak = corner(2), count = iFrame < 3 ? 0. : floor(corner(10) * 255. + .5);
    if (ds_kick > corner(3) + .12 && age >= .4) { age = 0.; peak = ds_kick; if (dr_react > .2) count = mod(count + 1., 240.); }   // never scale STEP by a level that fades: the whole count would unwind
    float full = dr_react > 0. ? clamp(.9 * dr_sec + .25 * dr_e - .05, 0., 1.) : .6, was = corner16(4);
    full = toward(was, full, full > was ? .25 : 1.2);
    float mid = toward(corner16(6), clamp(mids, 0., 1.), 1.5), calm = toward(corner16(8), clamp(mids, 0., 1.), 14.);
    FULL = mix(.6, full, min(1., RE));
    TIGHT = smoothstep(1.12, 1.45, mid / max(calm, .02)) * (1. - smoothstep(.2, .6, full)) * min(1., RE);
    STEP = count - 1. + smoothstep(0., .22, age);
    punch = peak * pow(1. - min(1., age / .38), 3.);
    since = age;
    punch *= mix(1., mix(.35, 1., dr_sec), min(1., RE));      // a kick in a quiet part is a small one
    ring = peak * smoothstep(.62, .1, age) * mix(1., mix(.35, 1., dr_sec), min(1., RE));                   // the wave a punch sends out across the picture
    ivec2 px = ivec2(gl_FragCoord.xy);
    // once the new year has shown, it stays up for as long as the gold does
    YEAR = iFrame > 2 && ds_new > ON && (ds_yearW > .9 || corner(11) > .5) ? 1. : 0.;
    if (px.y > 0 || px.x > 11) return;
    cornerAlpha = px.x < 2 ? byte16(age, px.x) : px.x == 2 ? peak : px.x == 3 ? ds_kick
                : px.x < 6 ? byte16(full, px.x - 4) : px.x < 8 ? byte16(mid, px.x - 6) : px.x < 10 ? byte16(calm, px.x - 8) : px.x < 11 ? count / 255. : YEAR;
}

// ── DUSK: sky and dunes ──────────────────────────────────────────────────────────────────
vec3 sky(vec2 p) {
    float y = p.y + .55;
    vec3 c = mix(NEON * .3, NIGHT * .14, smoothstep(-.1, .9, y));
    c = mix(c, NIGHT * .045, smoothstep(.6, 2.1, y));
    float band = sin(p.x * 1.7 + p.y * 2.3 + sin(p.y * 1.9 + ds_wind * .11) * 1.4);
    c += mix(NIGHT, NEON, .5 + .5 * band) * .06 * smoothstep(-1., 1., band);
    float race = swell(1.1) * smoothstep(.2, .8, ds_dune) * (1. - ds_glass), gone = 26. * (1. - exp(-DROP / 1.6));   // a drop: the stars stretch and race
    vec2 at = vec2(p.x * (1. - .88 * race) + gone / 13., p.y);
    float st = grains(at * 13. + 40., .1 + .32 * FULL, ds_wind * 3.) * (1. + race) + .6 * grains(at * 23. + 7., .08 + .34 * FULL, ds_wind * 4.);
    return c + st * (.2 + 1.1 * B5 + 1.3 * RE * dr_air) * mix(vec3(1), NEON, .4) * smoothstep(-.1, .5, y);
}

vec3 dunes(vec3 c, vec2 p) {
    float sink = (1. - ds_dune) * 1.1, surge = swell(.8);
    c += mix(NEON, NIGHT, .4) * exp(-5. * abs(p.y + .5 + sink * .4)) * (.3 + .35 * BASS) * ds_dune;
    for (int i = 0; i < 3; i++) {
        float k = float(i), mine = band(3. - k);
        float x = p.x * (1.15 - .22 * k) + k * 2.7 + ds_wind * (.012 + .014 * k);
        float a = x * 1.5 + .5 * sin(x * 1.1 + k);
        float ridge = 1. - abs(sin(a));                       // a sharp crest between two soft slopes
        float h = -.62 - .27 * k + (.3 - .03 * k) * ridge * ridge * (mix(.45, 1.15, FULL) + RE * (1.1 * punch + .35 * mine) + .9 * surge) + .05 * sin(x * 3.1) - sink;
        h += surge * (.16 + .2 * sin(p.x * 2.6 - DROP * 5. + k * 1.7));   // a drop rolls through them as a swell
        float d = h - p.y;
        // spindrift: grains torn off the crest, moving with the wind
        float gust = exp(-max(-d, 0.) * (10. - 7. * mine)) * step(d, 0.) * (.35 + ridge);
        vec2 g = vec2(p.x * 9. - ds_wind * (7. + 2. * k) - dr_rush * 5., (p.y - h) * 30. + sin(p.x * 5. + ds_wind * 2.) * .8);
        c += AMBER * gust * grains(g, .5, ds_wind * 5.) * (.2 + .6 * FULL + 2.6 * mine + 2. * surge) * ds_dune;
        c += AMBER * gust * (.04 + .16 * mine) * ds_dune;
        if (d <= 0.) continue;
        float ripple = .5 + .5 * sin(d * 70. / (1. + d * 2.) + sin(x * 6. + d * 4.) * 2.2);
        // the edge between the lit and the shaded face snakes down from the crest
        float fold = a + .55 * d * sin(d * 5. + k * 2.) + .25 * d;
        float lit = smoothstep(-.05, .1 + d * .5, -sin(fold) * cos(fold) * 2.);
        float l = (.1 + .62 * lit) * (.75 + .25 * ripple) * exp(-d * 1.3) + (.45 + .9 * mine) * exp(-d * (45. - 25. * mine));
        l += grains(p * vec2(38., 46.) + k * 9., .22, ds_wind * 4. + p.x * 9.) * (.2 + .8 * B5) * lit;
        vec3 body = sand(clamp(l * (.75 + .12 * k), 0., 1.) * .8) + NIGHT * .05 * (1. - lit);
        c = mix(c, body, smoothstep(0., .012, d) * smoothstep(0., .15, ds_dune));
    }
    return c;
}

// ── HOURGLASS ────────────────────────────────────────────────────────────────────────────
float halfWidth(float y) {
    float t = abs(y);
    return .032 + .41 * smoothstep(.02, .64, t) * sqrt(max(0., 1. - .3 * smoothstep(.6, .92, t)));
}

vec3 hourglass(vec3 c, vec2 q) {
    float blow = swell(.7);
    q *= vec2(1. + .24 * RE * punch, 1. - .13 * RE * punch) * (1. - .1 * blow);   // a kick squashes the glass
    float y = clamp(q.y, -.9, .9);
    float w = halfWidth(y), dw = (halfWidth(y + .01) - halfWidth(y - .01)) * 50.;
    float d = (abs(q.x) - w) / sqrt(1. + dw * dw);            // about the distance to the glass wall
    float inY = smoothstep(.9, .885, abs(q.y));
    float inside = smoothstep(.008, -.008, d) * inY;
    float lit = smoothstep(.2, 1., ds_glass);

    c *= 1. - .55 * inside * ds_glass;
    // the wall: a bright line, a soft inner fresnel, a glow outside
    vec3 rim = mix(NEON, NIGHT, .5 + .5 * sin(q.y * 3.2 + ds_wind * .7));
    c += rim * exp(-abs(d) * 110.) * inY * (.5 + 1.3 * lit) * ds_glass;
    c += rim * exp(-abs(d) * 14.) * inY * (.08 + .2 * lit + .35 * B2 + .45 * punch + .8 * ds_tick) * ds_glass;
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
    float l = .42 + .14 * strata + .5 * exp(-min(max(dT, dB), 1.) * 22.) + .3 * exp(d * 16.);
    l += (grains(s * vec2(24., 40.), .5, ds_fall * 5.) + .6 * grains(s * vec2(41., 60.) + 5., .5, ds_fall * 7.)) * (.25 + .9 * B4);
    c = mix(c, sand(clamp(l, 0., 1.35)) * (.75 + .35 * BASS + .3 * punch), sandIn * lit);
    c += AMBER * inside * lit * .06;

    // the stream, from the neck to the pile, and its splash
    float run = ds_flow * lit * smoothstep(.0, .004, ds_fill);
    // a drop: the sand blows out of the neck both ways, in a cloud that flies off
    float out1 = length(q), front = .15 + 1.5 * (1. - exp(-DROP / .9));
    if (blow > .02) {
        vec2 f = vec2(atan(q.x, q.y) * 13., (log(out1 + .05) * 9. - 11. * (1. - exp(-DROP / .8))));
        float jet = .25 + .75 * pow(abs(q.y) / (out1 + .01), 3.);
        float cloud = exp(-pow((out1 - front) * 2.4, 2.)) + .5 * smoothstep(front, 0., out1);
        c += (GOLD * (grains(f, .85, 0.) + grains(f * 1.9 + 3., .8, 0.)) * 2.2 + AMBER * .3) * cloud * jet * blow * lit;
    }
    // a loud part keeps gold dust circling the glass, out to the edges
    vec2 o = vec2((atan(q.x, q.y) + ds_wind * .12 + .06 * STEP) * 30. / TAU, out1 * 7. - ds_wind * .25);
    o.x = mod(o.x, 30.);
    float ringed = smoothstep(.45, .8, out1) * smoothstep(2.1, 1., out1) * smoothstep(.45, 1., FULL);
    c += GOLD * (grains(o * vec2(2., 1.6), .7, ds_wind * 4.) + grains(o * vec2(3., 2.9) + 7., .7, ds_wind * 5.)) * ringed * (.35 + 1.2 * B3 + .6 * punch) * lit;
    float sw = .004 + .008 * FULL + .022 * BASS + .022 * punch + .05 * blow + RE * (.02 * B0 + .03 * punch);
    float col = smoothstep(.03, 0., q.y) * smoothstep(-.012, .012, q.y - surfB);
    float fall = grains(vec2(q.x / sw * .8 + 3.5, q.y * 13. + ds_fall * 11. + dr_rush * 9.), .9, 0.);
    c += GOLD * run * col * (exp(-r / sw) * (.8 + .8 * BASS) + exp(-r * r / (sw * sw * 5.)) * fall * 1.4);
    vec2 sp = vec2(q.x, q.y - surfB);
    float splash = exp(-dot(sp, sp) * (90. - 40. * BASS - 30. * punch)) * inside;
    c += GOLD * run * splash * (.2 + .9 * BASS + 1.3 * punch);
    // snare: sparks thrown off the neck, flying further as the hit dies
    vec2 sk = vec2(atan(q.x, q.y) * 5., log(length(q) + .02) * 5. + ds_snare * 6.);
    c += mix(GOLD, NEON, .35) * grains(sk * 1.7, .75, 0.) * ds_snare * exp(-abs(length(q) - .75 + .6 * ds_snare) * 4.) * 2.6 * lit;
    c += AMBER * run * splash * grains(sp * 34. + vec2(0., -ds_fall * 3.), .5, ds_fall * 9.) * 1.5;

    // end plates and posts
    float plate = max(abs(q.x) - .5, abs(abs(q.y) - .935) - .035);
    float notch = step(.25, abs(fract(q.x * 14.) - .5));      // the end plates are a meter: bass in the middle, highs outside
    float meter = band(floor(abs(q.x) * 14. + .5) * .72);
    c += GOLD * notch * step(plate, -.012) * smoothstep(.15, .8, meter) * lit * 1.6;
    c = mix(c, sand(.42 + .1 * notch + .75 * notch * meter * step(plate, -.012)) * (.35 + .65 * lit), smoothstep(.006, -.006, plate) * smoothstep(.1, .5, ds_glass));
    c += AMBER * exp(-max(plate, 0.) * (26. - 10. * punch)) * (.14 + .3 * LOUD + .3 * punch) * ds_glass;
    float post = max(abs(abs(q.x) - .465) - .006, abs(q.y) - .9);
    c += AMBER * exp(-max(post, 0.) * 120.) * .5 * ds_glass;
    return c;
}

// ── SANDSTORM: domain-warped neon currents with grains riding them ───────────────────────
vec3 storm(vec2 p) {
    vec2 q = p * 1.25;
    q *= rot(2.3 * swell(.9) * exp(-.5 * length(p)));         // a drop whips the currents round
    q += .3 * RE * punch * sin(q.yx * 4. + STEP) * exp(-.3 * dot(p, p));   // a kick kinks them
    q *= rot(.5 * exp(-dot(p, p) * .8) * sin(ds_swirl * .5) + ds_swirl * .12);
    float amp = .0;
    for (int i = 1; i < 5; i++) {
        float k = float(i);
        q += (.62 / k) * sin(q.yx * k * vec2(1.25, 1.5) + ds_swirl * vec2(1., .8) + k * vec2(1.7, 4.1));
        amp += sin(q.x + q.y) / k;
    }
    float flow = q.x * 1.6 + q.y * .7;
    float line = pow(.5 + .5 * sin(flow * 3.2), 8. - 5. * mix(BASS, LOUD, .6 * min(1., RE)));   // bass thickens the currents
    float fine = pow(.5 + .5 * sin(flow * 11. + amp * 2.), 5.);
    float hue = .5 + .5 * sin(amp * 1.5 + ds_swirl * .3);
    vec3 neon = mix(NIGHT, NEON, smoothstep(.25, .75, hue));
    vec3 c = neon * (line * (.12 + .3 * FULL + .5 * mix(B1, LOUD, .6 * min(1., RE)) + .5 * punch) + fine * FULL * (.14 + .5 * B3 + .5 * ds_snare) + .04);
    float gold = smoothstep(.45, .9, .5 + .5 * sin(amp * 2.3 + 2.));
    c = mix(c, GOLD * (line * (.5 + .6 * B2) + fine * FULL * (.2 + .5 * ds_snare)), gold * .75);
    vec2 g = vec2(flow * 5. , (q.y - q.x) * 6. - ds_swirl * 5.);
    float gr = grains(g * 1.6, .45, ds_swirl * 9.) + .7 * grains(g * 3.1 + 11., .4, ds_swirl * 12.);
    c += mix(GOLD, neon, .25) * gr * (.1 + .35 * FULL + 1.1 * B5 + .7 * B4) * (.35 + line);
    float reach = ds_storm * 2.6;                             // it spreads out from the neck
    return c * smoothstep(reach, reach - .9, length(p)) * smoothstep(0., .25, FULL * 1.1 - .75 * pow(.5 + .5 * sin(amp * 1.1 + 1.), 2.) + .35);   // quiet leaves only a few
}

// ── TEMPLE: gyroscope rings of glyphs round a sundial ────────────────────────────────────
float glyph(vec2 id, vec2 f) {                                // strokes in a mirrored cell, f in -.5...5
    vec3 h = h32(id);
    f.x = abs(f.x);
    float d = abs(f.x - .3 * step(.4, h.x)) + max(abs(f.y) - .3, 0.);
    d = min(d, abs(f.y - floor(h.y * 3.) * .25 + .25) + max(f.x - .32, 0.));
    float shape = h.z < .33 ? abs(length(f - vec2(0., .12)) - .15) : h.z < .66 ? abs(f.x + abs(f.y) - .28) : abs(f.x * .8 + f.y - .2) + max(-f.y - .1, 0.);
    return min(d, shape);
}

vec3 temple(vec2 p) {
    vec3 c = vec3(0);
    float kick = min(RE, 1.) * punch;                         // the glyphs are too fine to throw further than this
    float loose = 1. - ds_temple;                             // grains drift in and lock
    vec2 j = (h32(floor(p * 70.)).xy - .5) * loose * loose * 1.1;
    vec2 q = p + j;
    float hold = smoothstep(.1, .8, ds_temple);
    float dust = .62 + .5 * h12(floor(p * 95.));

    // the sundial, facing us
    float r = length(q), a = atan(q.y, q.x);
    float turn = a + ds_spin * .5;
    float rays = abs(fract(turn * 12. / TAU) - .5);
    float dial = smoothstep(.012, .0, abs(r - .2)) + smoothstep(.01, 0., abs(r - .235));
    dial += smoothstep(.09, .03, rays * r * 1.6) * smoothstep(.25, .27, r) * smoothstep(.36 + .12 * BASS, .3, r);
    dial += smoothstep(.13 + .02 * punch, .09, r) * .9;
    c += GOLD * dial * dust * (.5 + .4 * BASS + .4 * punch) + AMBER * exp(-r * 6.) * (.2 + .5 * BASS + .9 * punch);

    float open = swell(.9), whirl = TAU * (1. - exp(-DROP / 1.1));   // a drop spins the rings up and throws them open
    for (int i = 0; i < 4; i++) {
        float k = float(i), R = (.5 + .165 * k * (1. + .35 * kick)) * (1. + (.12 + .13 * k) * open), mine = band(1. + k);
        float here = smoothstep(-.1, .25, FULL * 1.15 + .3 - .3 * k + open) * (1. - .6 * TIGHT * step(1.5, k));   // quiet shows one ring, loud all four
        if (here < .01) continue;
        float dir = mod(k, 2.) * 2. - 1.;
        float az = k * 1.3 + ds_spin * .35 * dir + STEP * TAU / 20. * dir + whirl * dir, tilt = .35 + .55 * (.5 + .5 * sin(ds_spin * .5 + k * 1.9)) + .22 * kick * dir + .5 * open;
        vec3 n = vec3(sin(tilt) * cos(az), sin(tilt) * sin(az), cos(tilt));
        float z = -dot(q, n.xy) / n.z;                        // where the ring's plane passes under this pixel
        float rr = length(vec3(q, z));
        float v = (rr - R) / .068;
        if (abs(v) > 2.6) continue;
        vec3 u = normalize(vec3(n.z, 0., -n.x)), t = cross(n, u);
        float ang = atan(dot(vec3(q, z), t), dot(vec3(q, z), u)) - ds_spin * dir * (.9 - .12 * k) - STEP * TAU / 20. * dir;
        float cells = 18. + 6. * k, x = ang / TAU * cells;
        vec2 id = vec2(mod(floor(x), cells), k * 17. + 3.);
        float band = smoothstep(1.04, .96, abs(v));
        float gl = smoothstep(.1, .03, glyph(id, vec2(fract(x) - .5, v * .58)));
        float edge = smoothstep(.14, .04, abs(abs(v) - .95));
        float note = abs(fract(id.x / cells - ds_melody + .25 * k + .5) - .5);   // the melody lights the glyph it stands on
        float pulse = 1.5 * smoothstep(.09, .02, note) * LOUD + .8 * ds_snare * step(.6, h12(id + floor(ds_spin * 9.)));
        float near = .55 + .45 * clamp(z / R + .3, -1., 1.);
        vec3 body = SHADE * .3 * band + sand(.5 + .3 * near) * edge * dust + mix(AMBER, GOLD, near) * gl * band * dust * (.3 + .3 * near + 1.1 * mine + pulse);
        body += mix(NEON, NIGHT, .5 + .5 * sin(ang * 2. + k)) * exp(-max(abs(v) - 1., 0.) * 3.5) * (.08 + .4 * mine);
        c = mix(c, body, band * .85 * hold * here) + body * (1. - band * .85) * here;
    }
    float a2 = atan(p.y, p.x), r2 = length(p);                // light shafts fill the hall behind the rings
    float shaft = pow(.5 + .5 * sin(a2 * 6. + ds_spin * .6 + sin(r2 * 2. - ds_spin) * .5), 4.);
    float shaft2 = pow(.5 + .5 * sin(a2 * 9. - ds_spin * .8), 6.);
    c += (mix(NIGHT, NEON, exp(-r2 * 1.1)) * shaft + NEON * .7 * shaft2) * (.12 + .4 * B2 + .35 * punch) * smoothstep(.12, .5, r2) * exp(-r2 * .45);
    vec2 g = p * rot(ds_spin * .2);
    c += GOLD * grains(g * 15., .3, ds_spin * 14.) * (.2 + .8 * loose + 1.1 * B5) * smoothstep(1.7, .3, length(p));
    return c * hold;
}

// ── SHATTER: glass and sand past the viewer ──────────────────────────────────────────────
vec3 shatter(vec2 p) {
    vec3 c = vec3(0);
    // quiet: a small cluster; loud: everywhere. A build pulls it all into the centre, and the drop breaks it outward.
    float own = smoothstep(0., .7, ds_shatter * RE), away = 1. - exp(-DROP / .25);
    float reach = mix(9., mix(.55, 2.6, FULL) * (1. - .55 * TIGHT) + .9 * swell(.5), own), room = length(p);
    float veil = smoothstep(reach, reach * .55, room);
    p *= mix(1., mix(1.7, 1., FULL) * (1. + .6 * TIGHT) * mix(1.9, 1., away), own);
    p *= rot(STEP * TAU / 48. + .1 * RE * punch * smoothstep(.1, 1., room));   // a kick turns it a notch
    float r = length(p) + 1e-3, a = atan(p.y, p.x) / TAU, lr = log(r);
    for (int i = 0; i < 3; i++) {                             // sand: long streaks in (angle, log radius)
        float k = float(i), n = 46. + 34. * k;
        vec2 uv = vec2(a * n + k * 5., .45 * (lr * (2.2 + k) - ds_blow * (3.4 + 1.6 * k)));
        uv.x += .8 * sin(uv.y * .35 + k);
        uv.y += h12(vec2(mod(floor(uv.x), n), k * 17. + 3.)); // each streak starts at its own radius, so the ends draw no ring
        vec2 id = floor(uv);
        id.x = mod(id.x, n);
        vec3 h = h32(id + k * 31.);
        vec2 f = fract(uv) - .5;
        float s = smoothstep(.34, 0., abs(f.x + (h.x - .5) * .4)) * smoothstep(-.5, .35, f.y) * smoothstep(.5, .4, f.y);
        vec3 tint = h.y < mix(.62, 1., ds_new) ? GOLD : h.y < .82 ? NEON : NIGHT * 1.4;
        c += tint * s * step(.45, h.z) * smoothstep(.03, .4, r) * (.7 + .5 * band(1. + 2. * k) + .6 * ds_burst);
    }
    for (int i = 0; i < 3; i++) {                             // shards: tumbling triangles, zooming
        float k = float(i), z = fract(ds_blow * .22 + k / 3.);
        vec2 q = p * rot(k * 2.1 + ds_blow * .06) * mix(5.5, .75, sqrt(z)) + k * 4.4;
        vec3 h = h32(floor(q) + k * 7. + 9. * floor(ds_blow * .22 + k / 3.));
        vec2 f = (fract(q) - .5 - (h.xy - .5) * .3) * rot(h.z * TAU + ds_blow * (h.x - .5) * 3.);
        f.x *= 1. + .8 * sin(ds_blow * 2. + h.y * TAU);
        float d = max(max(dot(f, vec2(.87, .5)), dot(f, vec2(-.87, .5 + .3 * h.x))), -f.y) - .1 - .09 * h.y;
        vec2 cell = abs(fract(q) - .5);                       // a shard's glow ends before its cell does
        float fade = smoothstep(0., .25, z) * smoothstep(1., .75, z) * step(.35, h.z) * smoothstep(.5, .36, max(cell.x, cell.y));
        vec3 ir = mix(NEON, mix(NIGHT, GOLD, h.x), .5 + .5 * sin(f.x * 9. + h.y * 9. + ds_blow));
        c += ir * fade * (exp(-abs(d) * 55.) * (.7 + 1.6 * ds_snare) + .2 * smoothstep(0., -.02, d) + .1 * exp(-max(d, 0.) * 14.));
    }
    float core = exp(-r * (4.2 - 2. * ds_new - .8 * BASS));
    vec3 heart = NIGHT * smoothstep(.3, .1, core) + mix(AMBER, GOLD, smoothstep(.35, .8, core)) * smoothstep(.2, .55, core);
    c += heart * core * (.6 + .8 * BASS + .7 * punch + 1.2 * ds_burst + 1.1 * ds_new);
    c *= veil;
    c += mix(NIGHT, NEON, .5 + .5 * sin(a * TAU * 3. + lr * 3. - ds_blow)) * .1;
    return c;
}

// ── ETERNITY: a river of sand round a lemniscate, which is an hourglass on its side ──────
vec3 eternity(vec2 p, float halfW) {
    float a = mix(1.02, min(1.02, halfW * .75), smoothstep(.35, .95, abs(sin(ds_ang))));
    vec2 q = p * rot(ds_ang + PI / 2.) / a;
    q *= 1. - (.1 + .12 * RE) * punch;
    float un = clamp(swell(1.3) * 1.15, 0., 1.);             // a drop unwinds the loop into a ring, and it winds up again
    q *= 1. + .35 * un - .12 * FULL;
    float r2 = dot(q, q) + 1e-4;
    float F = r2 * r2 - mix(q.x * q.x - q.y * q.y, r2, un);
    vec2 G = 4. * r2 * q - 2. * mix(vec2(q.x, -q.y), q, un);
    float d = F / sqrt(dot(G, G) + .05);                      // about the distance to the curve, signed
    float s = clamp(q.y / (mix(abs(q.x), sqrt(r2), un) + 1e-4), -1., 1.);
    float t = atan(s, sqrt(1. - s * s));                      // the curve's own parameter, sin t = y / x
    if (q.x < 0.) t = PI + t;
    float u = t / TAU;
    float wid = .03 + .05 * FULL + .035 * sin(t * 2. + ds_loop) * FULL + .05 * BASS + .07 * un;
    // above and below the crossing the parameter jumps, and no curve is there to need it
    float seam = mix(smoothstep(1.7, .95, abs(q.y) / (abs(q.x) + .02)), 1., un);
    float body = exp(-d * d / (wid * wid)) * seam * mix(1., smoothstep(.1, .45, r2), un);
    float sparkle = 0.;
    for (int i = 0; i < 3; i++) {
        float k = float(i), n = 40. + 22. * k;
        vec2 g = vec2(u * n - ds_loop * (3. + 1.5 * k), d * (26. + 9. * k) + k * 3. + sin(t * 3. + ds_loop + k * 2.) * 1.2);
        g.x = mod(g.x, n);
        sparkle += grains(g, .6, ds_loop * 11.) * exp(-d * d / (wid * wid * (1.4 + 1.6 * k))) * mix(1., smoothstep(.1, .45, r2), un);
    }
    // everything along the curve repeats twice round it, so the two branches agree where they cross
    float comet = pow(.5 + .5 * cos(t * 2. - ds_loop * 2.4), 6.);
    float strand = pow(.5 + .5 * sin(d * 60. + sin(t * 2. - ds_loop) * 3.), 3.);
    vec3 edge = mix(NEON, NIGHT, .5 + .5 * sin(t * 2. + ds_loop * .7));
    vec3 c = (edge * (1. - body) + AMBER * body) * body * (.12 + strand * (.15 + .7 * B2) + .15 * B1);
    c += GOLD * sparkle * seam * (.15 + .4 * FULL + 1.1 * B5 + .8 * un + .8 * ds_snare) + GOLD * body * comet * (.4 + .8 * B3);
    c += mix(edge, NIGHT, 1. - seam) * exp(-abs(d) * 7.) * (.12 + .45 * BASS);
    c += GOLD * exp(-r2 * 70.) * (.5 + .6 * BASS + .6 * punch);
    // the curves around it (Cassini ovals, the same family) carry the current out to the screen's edge
    float L = .5 * log(r2 * r2 - 2. * (q.x * q.x - q.y * q.y) + 1.);
    float line = pow(.5 + .5 * sin(L * 11. - ds_loop * 1.6), 14.) * smoothstep(.05, .5, abs(L)) * exp(-abs(L) * .55);
    float along = .35 + .65 * pow(.5 + .5 * sin(atan(q.y, q.x) * 3. + L * 4. - ds_loop * 2.), 2.);
    c += mix(NIGHT, NEON, .5 + .5 * sin(L * 2.5 - ds_loop * .5)) * line * along * (.7 * FULL * (.3 + B4) + .5 * un);
    c += mix(AMBER, NEON, .3) * line * grains(q * 26., .6, ds_loop * 9.) * (.1 + .8 * FULL + 1.6 * B3);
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
    listen();
    feelKicks();
    vec2 res = iResolution.xy;
    float unit = min(.36 * res.y, .8 * res.x);                // the glass fits a tall screen and a square one
    vec2 p = (fragCoord - .5 * res) / unit;
    float halfW = .5 * res.x / unit;
    float far = length(p), wave = far - (1. - ds_burst) * 3.;  // a drop bends the picture outward as it passes
    p -= p / (far + .05) * exp(-wave * wave * 30.) * ds_burst * .16;

    vec2 still = p;                                           // trails stay on the screen; read through the moves below they drag copies
    // every kick sends a wave outward, the tune tilts the picture, a loud part comes closer and a drop leaps at you
    float push = exp(-pow((far - .25 - since * 4.5) * 3.2, 2.)) * smoothstep(.05, .5, far) * ring * RE;
    p -= p / (far + .08) * push * .21;
    p *= rot(LEAD * .1) * (1. + RE * (.2 - .24 * FULL + .1 * TIGHT - .05 * dr_slam - .19 * (1. - .6 * max(ds_storm, max(ds_temple, ds_new))) * punch));

    GOLD  = max(oklch2rgb(vec3(.86, .165, ds_gold + .08)), 0.);
    AMBER = max(oklch2rgb(vec3(.72, .175, ds_gold - .32)), 0.);
    SHADE = max(oklch2rgb(vec3(.36, .15, min(ds_hueA + .1, 5.2))), 0.);
    NIGHT = max(oklch2rgb(vec3(.62, .235, clamp(ds_hueA - .45 * LEAD, 4., 5.2))), 0.);
    NEON  = max(oklch2rgb(vec3(.80, .155, clamp(ds_hueB + .35 + .5 * LEAD, 3.5, 4.4))), 0.);

    vec3 c = sky(p) * (1. - .5 * max(ds_temple, ds_shatter));
    if (ds_dune > ON) c = dunes(c, p);
    if (ds_storm > ON) {
        vec3 s = storm(p * (1. - .12 * RE * punch));
        c = c * (1. - .7 * ds_storm * smoothstep(0., .5, max(s.r, max(s.g, s.b)))) + s * min(1., ds_storm * 1.5);
    }
    // Sandstorm's drop sweeps the glass away on the current, and it drifts back
    float swept = ds_storm * min(1., RE) * smoothstep(.05, .7, DROP) * smoothstep(7., 4.5, DROP);
    if (ds_glass * (1. - swept) > ON) c = mix(c, hourglass(c, (p - vec2(1.9, .5) * swept) * rot(ds_ang + 1.6 * swept) * (1. - (.09 + .1 * RE) * punch)), 1. - swept);
    if (ds_temple > ON) c = c * (1. - .5 * ds_temple) + temple(p * max(1., 1.12 / halfW) * (1. - (.08 + .14 * min(RE, 1.)) * punch));
    if (ds_eternity > ON) c += eternity(p, halfW) * ds_eternity;
    float glassy = max(ds_shatter, .45 * min(1., RE) * smoothstep(.5, .12, DROP));   // elsewhere the burst is an accent, a beat long
    if (glassy > ON) c = c * (1. - .7 * glassy) + shatter(p * (1. - (.05 + .09 * RE) * punch)) * glassy;

    // trails: last frame, carried along by whatever is moving the sand, taking the brighter of the two
    if (ds_trail > ON && iFrame > 2) {
        vec2 v = vec2(-p.y, p.x) * .0035 * ds_storm + p * (.013 + .012 * ds_burst) * ds_shatter + vec2(.002, .0006) * ds_dune;
        v += vec2(sin(p.y * 4. + ds_swirl), cos(p.x * 4. - ds_swirl)) * .003 * ds_storm;
        vec2 from = ((still - v * ds_dt) * unit + .5 * res) / res;
        vec3 old = prevAt(from) * step(abs(from.x - .5), .5) * step(abs(from.y - .5), .5);   // the texture wraps round at the edge
        float keep = pow(.72 + .22 * ds_trail - .17 * min(1., RE) * (1. - min(1., 1.6 * glassy)), ds_dt);   // moving shapes need short trails; streaks flicker without long ones
        c = max(c, old * keep - .0015);
    }

    if (ds_count >= 0.) {
        int n = int(ceil(ds_count));
        float s = .36 * (1. + .22 * ds_tick) * min(1., halfW / .8);
        c = numerals(c, p, number(p / s, n, n > 9 ? 2 : 1), 1., ds_tick);
    }
    float yearW = max(ds_yearW, YEAR * smoothstep(0., .35, ds_new));
    if (yearW > ON) {
        float s = min(.3, halfW / 4.2);
        float burst = swell(.35);                             // a drop blows the numerals to grains, and they gather again
        vec2 bit = h32(floor(p * 55.)).xy - .5;
        vec2 n = (p * (1. - .35 * burst) + bit * burst * .9) * (1. - .12 * RE * punch);
        c = numerals(c, n, number(n / s, int(ds_year + .5), 4), yearW, .15 + .3 * punch);
    }

    c *= (1. - .25 * smoothstep(.9, 1.9, length(p))) * (1. - .12 * min(1., RE) * punch);   // a kick moves the picture; it must not light the room
    c = noMagenta(max(c, 0.));
    float m = max(c.r, max(c.g, c.b)) + 1e-4;                 // soft ceiling that keeps the hue: no white-out
    c *= (1. - exp(-1.35 * m)) / m;
    fragColor = vec4(sqrt(max(c, 0.)), cornerAlpha);
}
