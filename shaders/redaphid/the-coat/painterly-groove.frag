// @fullscreen: true
// @mobile: true
// @tags: the-coat
// the-coat / painterly-groove: cool palette + heavy feedback + camera swagger MAX
// Source: the-coat-22 (Temptation - SIDEPIECE)
//
// URL: http://localhost:6969/jam.html?shader=redaphid/the-coat/painterly-groove&controller=the-coat&audio=tab
//
// Knobs:
//   knob_1: HUE_SHIFT (palette — full hue rotation)
//   knob_2: SATURATION (palette — 0=pass, 0.5=normal, 1=oversat)
//   knob_3: PALETTE_WARMTH (palette — cool ↔ warm bias)
//   knob_4: eye wash override
//   knob_5: ZOOM (0=wide, 1=tight; default keeps figure visible)
//   knob_6: camera tilt swagger
//   knob_7: fur thickness
//   knob_8: VJ darkness
//   knob_9: feedback / trails (0=crisp, 1=smear)
//   knob_10: nebula fog density
//   knob_11: VJ FRY (hypersaturated / hue-cycle accelerator)
//   knob_12: INKY BG
//   knob_13: drop sustain decay (the-coat controller)
//   knob_14: PINWHEEL — leave at 0 (HATED)
//   knob_15: drip + drip pool intensity
//   knob_16: THEME SHIFT
uniform float drop_glow;    // from the-coat controller
uniform float pitch_change; // from the-coat controller — transient pulse on chord/pitch jumps
// ============================================================================
// FLASH SAFETY: photosensitive viewers need 3 flashes a second or fewer.
// The coat links pin these signals. Without the pins they jump on every kick and strobe the whole screen white,
// so everything below reads ~1s averages of them. Each is averaged twice: one pass leaves a ripple.
// A settled average returns the raw value exactly, so a pinned link looks the same as with no averaging.
// The canvas is opaque, so the alpha of the bottom-left pixels is free to carry them between frames,
// 16 bits per slot over two pixels. Slot 0 is the clock, which keeps the timing equal at 60 and 120 fps.
// ============================================================================
#define SLOW_SECONDS 0.5
#define MAX_WASH 0.25
#define MAX_RAYS 1.0
float slowKeep;      // share of the old value kept this frame; 0 when there is none
float slowAlpha = 1.0;
float slow_energyZScore;
float slow_bassZScore;
float slow_trebleZScore;
float slow_spectralFluxZScore;
float slow_spectralFluxNormalized;
float slow_spectralEntropyNormalized;
float slow_trebleNormalized;
float slow_spectralCentroidNormalized;
float slow_midsNormalized;
float slow_drop_glow;
float slow_energyNormalized;
float slow_bassNormalized;
float slow_spectralRoughnessNormalized;
float slow_pitchClassNormalized;

float readSlot(int slot) {
    float hi = texelFetch(prevFrame, ivec2(slot * 2, 0), 0).a;
    float lo = texelFetch(prevFrame, ivec2(slot * 2 + 1, 0), 0).a;
    return (floor(hi * 255.0 + 0.5) * 256.0 + floor(lo * 255.0 + 0.5)) / 65535.0;
}

void writeSlot(int slot, float value) {
    ivec2 px = ivec2(gl_FragCoord.xy);
    if (px.y != 0 || px.x / 2 != slot) return;
    float bits = floor(clamp(value, 0.0, 1.0) * 65535.0 + 0.5);
    slowAlpha = (px.x % 2 == 0 ? floor(bits / 256.0) : mod(bits, 256.0)) / 255.0;
}

float keepSlow(int slot, float target) {
    float next = mix(target, readSlot(slot), slowKeep);
    writeSlot(slot, next);
    return next;
}

float slow(int index, float value, float lo, float hi) {
    float target = clamp((value - lo) / (hi - lo), 0.0, 1.0);
    // Only the bottom row does the averaging. Every other pixel reads last frame's result, which is cheaper.
    float next = slowKeep > 0.0 && gl_FragCoord.y > 1.0
        ? readSlot(index * 2)
        : keepSlow(index * 2, keepSlow(index * 2 - 1, target));
    return abs(next - target) < 0.001 ? value : mix(lo, hi, next);
}

void slowSignals() {
    float now = fract(time / 4.0) * 0.99;
    float before = readSlot(0);
    float dt = min(fract((now - before) / 0.99 + 1.0) * 4.0, 0.1);
    // A resize clears alpha to 1, which the clock never writes.
    slowKeep = frame < 2 || before > 0.995 ? 0.0 : exp(-dt / SLOW_SECONDS);
    writeSlot(0, now);
    slow_energyZScore = slow(1, energyZScore, -1.5, 2.5);
    slow_bassZScore = slow(2, bassZScore, -1.5, 2.5);
    slow_trebleZScore = slow(3, trebleZScore, -1.5, 2.5);
    slow_spectralFluxZScore = slow(4, spectralFluxZScore, -1.5, 2.5);
    slow_spectralFluxNormalized = slow(5, spectralFluxNormalized, 0.0, 1.0);
    slow_spectralEntropyNormalized = slow(6, spectralEntropyNormalized, 0.0, 1.0);
    slow_trebleNormalized = slow(7, trebleNormalized, 0.0, 1.0);
    slow_spectralCentroidNormalized = slow(8, spectralCentroidNormalized, 0.0, 1.0);
    slow_midsNormalized = slow(9, midsNormalized, 0.0, 1.0);
    slow_drop_glow = slow(10, drop_glow, 0.0, 1.0);
    // These bounce the size, pattern and colour of the whole coat: half as much on live music, and not at all in a drop,
    // when the coat is large and bright. A link that pins the energy gets neither: its average equals its raw value.
    float live = slow(11, energyZScore == slow_energyZScore ? 0.0 : 1.0, 0.0, 1.0);
    float drop = max(smoothstep(0.3, 0.5, slow_energyZScore), smoothstep(0.0, 0.2, slow_drop_glow));
    float calm = max(drop, live * 0.5);
    slow_energyNormalized = mix(energyNormalized, slow(12, energyNormalized, 0.0, 1.0), calm);
    slow_bassNormalized = mix(bassNormalized, slow(13, bassNormalized, 0.0, 1.0), calm);
    slow_spectralRoughnessNormalized = mix(spectralRoughnessNormalized, slow(14, spectralRoughnessNormalized, 0.0, 1.0), calm);
    slow_pitchClassNormalized = mix(pitchClassNormalized, slow(15, pitchClassNormalized, 0.0, 1.0), calm);
}
#define energyZScore slow_energyZScore
#define bassZScore slow_bassZScore
#define trebleZScore slow_trebleZScore
#define spectralFluxZScore slow_spectralFluxZScore
#define spectralFluxNormalized slow_spectralFluxNormalized
#define spectralEntropyNormalized slow_spectralEntropyNormalized
#define trebleNormalized slow_trebleNormalized
#define spectralCentroidNormalized slow_spectralCentroidNormalized
#define midsNormalized slow_midsNormalized
#define drop_glow slow_drop_glow
#define energyNormalized slow_energyNormalized
#define bassNormalized slow_bassNormalized
#define spectralRoughnessNormalized slow_spectralRoughnessNormalized
#define pitchClassNormalized slow_pitchClassNormalized
#define PI 3.14159265

// ============================================================================
// PALETTE KNOBS — reserved across shaders/redaphid/the-coat/
// ============================================================================
#define HUE_SHIFT      (knob_1)
#define PALETTE_WARMTH mix(-0.15, 0.15, knob_3)


#define DEBUG_OUTLINES 0

// ============================================================================
// KNOB CONTROLS — knobs override baked defaults from the jam session
// knob_1: zoom (0=wide, 1=tight) — live-remapped
// knob_3: god ray intensity override
// knob_4: eye wash override
// knob_5: drop zoom override
// knob_6: camera tilt swagger
// knob_7: fur thickness
// knob_13: sustain decay (via controller)
// ============================================================================

// --- ZOOM ---
// Baked from knob_2=-0.346 session value
// knob_1: 0=wide, 1=tight — live-remapped from knob_2
#define BASE_ZOOM (mix(0.7, 1.6, knob_5) + energyNormalized * 0.4)

// --- COAT SHAPE ---
#define SHOULDER_Y      (-0.02 + max(bassZScore, 0.0) * 0.015)
#define SHOULDER_SPREAD (0.158 + bassNormalized * 0.02)
#define SLEEVE_RADIUS   (0.04 + max(trebleZScore, 0.0) * 0.015)
#define SHOULDER_CAP     0.042
#define CHEST_W_BASE    (0.12 + bassNormalized * 0.03)
#define CHEST_H_BASE    (0.065 + bassNormalized * 0.01)
// Fur puffs up with energy — thick on drops, lean on quiet
#define FUR_THICK       (0.06 + clamp(energyZScore, 0.0, 1.0) * 0.04)
// V-neck opens on energy spikes — reveals more chest on drops
#define VNECK_WIDTH     (0.10 + clamp(energyZScore, 0.0, 1.0) * 0.06)
#define VNECK_BOTTOM    (-0.013 - clamp(energyZScore, 0.0, 1.0) * 0.03)

// --- MOTION ---
// Heavy pump from bass — body bounces with the kick drum
#define PUMP (bassNormalized * 0.6 + clamp(bassSlope * bassRSquared, 0.0, 0.5) * 3.0)
#define BEAT_PHASE (time * 2.2)
// Treble drives snap gestures — hi-hats make hands twitch
#define SNAP (clamp(trebleZScore, 0.0, 1.5))
#define HIP_SWAY (sin(time * 1.1))
// Mids drive groove — melodic content makes the body sway
#define GROOVE (midsNormalized * 0.8 + spectralCentroidNormalized * 0.2)

// --- DROP DETECTION ---
// Confident energy build = drop approaching
#define BUILD (clamp(energySlope * energyRSquared * 10.0, 0.0, 1.0))
#define IS_DROP clamp(BUILD + smoothstep(0.35, 0.85, energyZScore) * 0.75, 0.0, 1.0)
#define DROP_TRIGGER_THRESH 0.8
#define SUSTAIN_GAIN 1.2

// --- DROP VISUALS ---
// Drop zoom punches in hard — learned from wooli-drop preset (knob_5=0.764)
#define DROP_ZOOM 0.9
// God rays — quiet below average energy, bloom above it
#define GODRAY_INTENSITY (clamp(energyZScore, 0.0, 1.5) * 2.5 + clamp(trebleZScore, 0.0, 1.0) * 1.0)
// Eye wash — kicks in above-average energy, scales up from there
#define EYE_WASH_STRENGTH (clamp(energyZScore, 0.0, 1.0) * 0.5 + clamp(bassZScore, 0.0, 1.0) * 0.2 + clamp(trebleZScore, 0.0, 1.0) * 0.4)
// Continuous zoom breathes with intensity
#define INTENSITY_ZOOM (energyNormalized * 0.55 + max(trebleZScore, 0.0) * 0.2)

// --- COLOR ---
// Base hue shifts with pitch class — different notes = different colors
// VJ breathing rainbow — full cycle every ~60s, mids nudge the hue
#define HUE_BASE (fract(0.78 + time * 0.003 + pitchClassNormalized * 0.08 + midsNormalized * 0.10 + PALETTE_WARMTH + pitch_change * 0.06))
// Drop shifts toward hot orange/yellow
#define HUE_DROP (fract(0.99 + spectralCentroidNormalized * 0.05 + PALETTE_WARMTH))

// --- COAT SURFACE (the star of the show) ---
// Fluff bristles up on energy spikes AND spectral roughness
#define FLUFF_AGITATION (clamp(energyZScore, 0.0, 1.0) * 0.5 + spectralRoughnessNormalized * 0.5)
// Bass pulse drives color warmth — kicks make the coat glow
#define BASS_PULSE_AMT (clamp(bassZScore, 0.0, 1.0) * 0.8)
// Color shift driven by drops AND energy — more reactive than before
#define DROP_COLOR_AMT clamp(IS_DROP + clamp(energyZScore, 0.0, 1.0) * 0.4 + clamp(bassZScore, 0.0, 1.0) * 0.2, 0.0, 1.0)
// Shoulder gleam pulses with spectral flux — light catches on timbral changes
#define GLEAM_INTENSITY (0.15 + spectralFluxNormalized * 0.35)

// Fractal fur — THE signature feature (living-coat preset)
// Entropy (chaos) + roughness (grit) + kurtosis (peaked) trigger the fur fibers
// Lower threshold than before so it's visible more often
#define FUR_TRIGGER clamp(spectralEntropyNormalized * 0.7 + spectralRoughnessNormalized * 0.5 + clamp(spectralKurtosisZScore, 0.0, 1.0) * 0.2, 0.0, 1.0)
// Warp speed driven by centroid — brighter sounds = faster swirl
#define WARP_SPEED (spectralCentroidNormalized * 0.6 + spectralFluxNormalized * 0.2)
// Rim boost: flux + bass make the chrome edge blaze
#define RIM_BOOST (2.5 + spectralFluxNormalized * 2.0 + clamp(bassZScore, 0.0, 1.0) * 1.0 + smoothstep(0.6, 0.85, spectralEntropyNormalized) * smoothstep(0.5, 0.85, spectralRoughnessNormalized) * 1.5 + clamp(energyZScore, 0.0, 1.5) * 0.8 + pitch_change * 0.4)

// --- DERIVED ---
#define DROP_TRIGGER clamp(max(energyZScore, BUILD), 0.0, 1.0)

// ============================================================================
// SDFs
// ============================================================================

float sdCircle(vec2 p, float r) { return length(p) - r; }

float sdEllipse(vec2 p, vec2 r) {
    float k1 = length(p / r);
    float k2 = length(p / (r * r));
    return k1 * (k1 - 1.0) / max(k2, 1e-4);
}

float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Smooth value noise for fur texture
float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
        s += a * vnoise(p);
        p *= 2.03;
        a *= 0.5;
    }
    return s;
}

struct Pose {
    float bob;
    float tilt;
    float hip;
    vec2  head_c;
    vec2  l_hand;
    vec2  r_hand;
    float l_open;
    float r_open;
};

Pose makePose(float beat_phase, float hip_sway, float snap, float groove) {
    Pose P;
    P.bob = -abs(sin(beat_phase)) * 0.025 + groove * 0.005;
    P.tilt = hip_sway * 0.18 + sin(beat_phase * 0.5) * 0.05;
    P.hip = sign(hip_sway) * pow(abs(hip_sway), 0.6) * 0.05;
    P.head_c = vec2(P.hip * 0.6, 0.24 + P.bob);
    float l_gesture = snap * 1.2;
    float r_gesture = snap * 1.2;
    P.l_open = l_gesture;
    P.r_open = r_gesture;
    // Arms hang naturally at the sides, symmetric, proportional length.
    // Hands end just past the hips (y ≈ -0.38).
    P.l_hand = vec2(-0.30 - l_gesture * 0.15, -0.38 + l_gesture * 0.25);
    P.r_hand = vec2( 0.30 + r_gesture * 0.15, -0.38 + r_gesture * 0.25 + sin(beat_phase) * 0.01);
    return P;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    return length(pa - ba * h) - r;
}

// Slimmer daddy — smaller frame, no bulging biceps
float sdDaddy(vec2 p, float pump, Pose P) {
    float ct = cos(P.tilt), st = sin(P.tilt);
    vec2 hp = p - P.head_c;
    hp = vec2(hp.x * ct - hp.y * st, hp.x * st + hp.y * ct);

    float head = sdEllipse(hp, vec2(0.13, 0.15));
    float jaw = sdEllipse(hp - vec2(0.0, -0.05), vec2(0.11, 0.09));
    head = smin(head, jaw, 0.04);

    vec2 np = p - vec2(P.hip * 0.7, 0.11);
    float neck = sdEllipse(np, vec2(0.035, 0.045));

    // Slimmer chest
    float chest_w = 0.23 + pump * 0.04;
    float chest_h = 0.17 + pump * 0.02;
    vec2 cp = p - vec2(P.hip * 0.7, -0.02);
    float chest = sdEllipse(cp, vec2(chest_w, chest_h));

    // Slimmer hips
    vec2 wp = p - vec2(P.hip * 1.4, -0.22);
    float hips = sdEllipse(wp, vec2(0.20, 0.09));

    // Shoulders at the natural resting line — not raised (no shrugging)
    float coat_edge = SHOULDER_SPREAD;
    vec2 ls = vec2(-coat_edge + P.hip * 0.4, SHOULDER_Y);
    vec2 rs = vec2( coat_edge + P.hip * 0.4, SHOULDER_Y);
    float lshoulder = sdCircle(p - ls, SHOULDER_CAP);
    float rshoulder = sdCircle(p - rs, SHOULDER_CAP);

    // Arms hang proportionally — elbow at the midpoint between shoulder and
    // hand, slightly biased inward so the lower arm curves toward the body
    vec2 l_mid = mix(ls, P.l_hand, 0.5);
    vec2 r_mid = mix(rs, P.r_hand, 0.5);
    vec2 l_elbow = l_mid + vec2(0.015, 0.0) + vec2(-0.02, 0.02) * P.l_open;
    vec2 r_elbow = r_mid + vec2(-0.015, 0.0) + vec2(0.02, 0.02) * P.r_open;
    float l_upper = sdCapsule(p, ls, l_elbow, 0.04);
    float l_lower = sdCapsule(p, l_elbow, P.l_hand, 0.035);
    float r_upper = sdCapsule(p, rs, r_elbow, 0.04);
    float r_lower = sdCapsule(p, r_elbow, P.r_hand, 0.035);

    float l_fist = sdCircle(p - P.l_hand, 0.055 + P.l_open * 0.01);
    float r_fist = sdCircle(p - P.r_hand, 0.055 + P.r_open * 0.01);

    float d = head;
    d = smin(d, neck, 0.035);
    d = smin(d, chest, 0.05);
    d = smin(d, hips, 0.05);
    d = smin(d, lshoulder, 0.04);
    d = smin(d, rshoulder, 0.04);
    d = smin(d, l_upper, 0.035);
    d = smin(d, l_lower, 0.035);
    d = smin(d, r_upper, 0.035);
    d = smin(d, r_lower, 0.035);
    d = smin(d, l_fist, 0.025);
    d = smin(d, r_fist, 0.025);
    return d;
}

// Torso-only SDF: chest + shoulders + hips, NO head/neck/arms/hands.
// Used as the base shape the fur coat inflates from, so arms poke out.
// Chest is intentionally shorter than the body's chest so that when the coat
// inflates outward by fur_thickness, its top sits below the neck — no hard
// cut needed, no visible "back of collar" line.
float sdTorso(vec2 p, float pump, Pose P) {
    // Tailored torso: narrower chest, pinched waist, slight hip flare so
    // the coat silhouette reads as a fitted garment instead of a sack.
    float chest_w = CHEST_W_BASE + pump * 0.04;
    float chest_h = CHEST_H_BASE + pump * 0.02;
    vec2 cp = p - vec2(P.hip * 0.7, 0.01);
    float chest = sdEllipse(cp, vec2(chest_w, chest_h));

    // Waist — narrower pinch at midsection
    vec2 wpn = p - vec2(P.hip * 0.8, -0.12);
    float waist = sdEllipse(wpn, vec2(0.16, 0.08));

    vec2 wp = p - vec2(P.hip * 1.4, -0.24);
    float hips = sdEllipse(wp, vec2(0.17, 0.09));

    float d = chest;
    d = smin(d, waist, 0.08);
    d = smin(d, hips, 0.08);
    return d;
}

// Fur coat: inflates the torso AND arms (long sleeves) by a fur thickness,
// caps at the neckline with a V, lets the hem run off-screen.
float sdFurCoat(vec2 p, Pose P, float pump) {
    float d_torso = sdTorso(p, pump, P);

    // Long sleeves — capsules from shoulder to WRIST (not hand), so the
    // fists poke out of the cuffs. Wrist = 80% of the way from shoulder to hand.
    float coat_edge = SHOULDER_SPREAD;
    vec2 ls = vec2(-coat_edge + P.hip * 0.4, SHOULDER_Y);
    vec2 rs = vec2( coat_edge + P.hip * 0.4, SHOULDER_Y);
    vec2 l_wrist = mix(ls, P.l_hand, 0.55);
    vec2 r_wrist = mix(rs, P.r_hand, 0.55);
    float l_sleeve = sdCapsule(p, ls, l_wrist, SLEEVE_RADIUS);
    float r_sleeve = sdCapsule(p, rs, r_wrist, SLEEVE_RADIUS);

    // Shoulder caps smin'd with both torso and sleeves
    float l_cap = sdCircle(p - ls, SHOULDER_CAP);
    float r_cap = sdCircle(p - rs, SHOULDER_CAP);
    float coat_base = min(d_torso, l_sleeve);
    coat_base = min(coat_base, r_sleeve);
    coat_base = smin(coat_base, l_cap, 0.04);
    coat_base = smin(coat_base, r_cap, 0.04);

    // Looser, straighter fit (not form-fitting) — more fur thickness so the
    // coat hangs straight down rather than hugging every curve.
    float fur_thickness = FUR_THICK + pump * 0.005;
    float inflated = coat_base - fur_thickness;

    // Straight hem: a tall narrow rectangle-ish ellipse that gives the coat a
    // straight drop through the hips and off the bottom. Not wider than the
    // shoulders, so it reads as "long coat" not "ball gown."
    vec2 hem_c = vec2(P.hip * 1.0, -0.55);
    float hem = sdEllipse(p - hem_c, vec2(0.26, 0.45));
    inflated = smin(inflated, hem, 0.06);

    // V-neckline: opens from the sternum to the top of the coat. The V is
    // bounded so it only carves within its y-range — outside the range,
    // v_wedge stays positive so `-v_wedge` is negative and max() ignores it.
    // V-neck carved with a smooth subtraction. Wedge is unbounded at the top
    // so its sides continue upward past the coat top — this means the wedge
    // has NO visible "top corners" inside the coat, so rim lighting can't
    // trace a phantom collar back-edge at the top of the V.
    float cx = P.hip * 0.7;
    float v_bottom = VNECK_BOTTOM;
    float v_half_at_top = VNECK_WIDTH;
    // Slope of the V: widens as y increases, no upper bound
    float v_slope = v_half_at_top / 0.17;  // reaches 0.07 at y=0.15
    float v_half = max(0.0, (p.y - v_bottom)) * v_slope;
    float v_horiz = abs(p.x - cx) - v_half;
    float v_vert = v_bottom - p.y;  // only the bottom is a hard wall
    float v_wedge = max(v_horiz, v_vert);

    // Smooth subtraction (smooth max via -smin)
    float d = -smin(-inflated, v_wedge, 0.015);
    return d;
}

float sdCurls(vec2 p, Pose P, float beat_phase, float pump) {
    float ct = cos(P.tilt), st = sin(P.tilt);
    vec2 hp = p - P.head_c;
    hp = vec2(hp.x * ct - hp.y * st, hp.x * st + hp.y * ct);

    float d = 1e6;
    for (int i = 0; i < 8; i++) {
        float fi = float(i);
        float t = fi / 7.0;
        float ang = mix(PI * 1.05, PI * -0.05, t);
        float radius = 0.155;
        float jx = hash(vec2(fi, 1.0)) - 0.5;
        float jy = hash(vec2(fi, 2.0)) - 0.5;
        vec2 c = vec2(cos(ang), sin(ang)) * radius + vec2(jx, jy) * 0.025;
        float crown_bias = sin(t * PI);
        float r = 0.045 + crown_bias * 0.015 + hash(vec2(fi, 3.0)) * 0.01;
        float ph = hash(vec2(fi, 4.0)) * 6.28;
        float bounce = sin(beat_phase * 1.0 + ph) * 0.012 + pump * 0.008;
        c.y += bounce;
        d = smin(d, sdCircle(hp - c, r), 0.025);
    }
    return d;
}

// ============================================================================
// MAIN
// ============================================================================

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 res = iResolution.xy;
    vec2 uv = (fragCoord - 0.5 * res) / min(res.x, res.y);

    slowSignals();
    float pump = PUMP;
    Pose P = makePose(BEAT_PHASE, HIP_SWAY, SNAP, GROOVE);

    vec2 raw_uv01 = fragCoord / res;

    // --- DROP SUSTAIN ---
    // drop_glow is a controller-computed uniform with exponential decay.
    // It latches high on energy spikes and decays smoothly over ~1-2 seconds.
    // Falls back to instantaneous IS_DROP if no controller is loaded.
    float drop_spike = smoothstep(DROP_TRIGGER_THRESH, DROP_TRIGGER_THRESH + 0.5, BUILD);
    float sustain_signal = BUILD * SUSTAIN_GAIN;
    float drop_now = clamp(max(drop_spike, max(IS_DROP, sustain_signal)), 0.0, 1.0);
    drop_now = smoothstep(0.15, 0.5, drop_now);
    // drop_glow = controller-driven sustained drop glow (exponential decay)
    float drop_hit = max(drop_now, drop_glow);

    float intensity = max(PUMP, GROOVE);
    // Cubic ease-in: crushes twitchy low-end values, lets big moments punch through.
    // smoothstep(0.2, 0.9) maps to 0-1, then cube kills anything below ~0.5
    float zoom_intensity = smoothstep(0.2, 0.9, intensity);
    zoom_intensity = zoom_intensity * zoom_intensity * zoom_intensity;
    float zoomAmount = BASE_ZOOM + zoom_intensity * INTENSITY_ZOOM + drop_hit * DROP_ZOOM * 1.0;
    vec2 zoomCenter = P.head_c;
    // VJ CAMERA DRIFT — slow lateral sway + flux nudge so the frame never sits locked
    vec2 cam_drift = vec2(
        sin(time * 0.12) * 0.015 + spectralFluxZScore * 0.012,
        sin(time * 0.09 + 1.3) * 0.010
    );
    zoomCenter += cam_drift;
    uv = (uv - zoomCenter) / zoomAmount + zoomCenter;

    // Camera tilt — knob_6 controls how much swagger
    float tilt_angle = (sin(time * 0.7) * 0.15
                     + (spectralCentroidNormalized - 0.5) * 0.2
                     + bassZScore * 0.075) * knob_6;
    float ca = cos(tilt_angle), sa = sin(tilt_angle);
    uv -= zoomCenter;
    uv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
    uv += zoomCenter;

    // ---- BACKDROP ----
    float bg_grad = smoothstep(-0.8, 0.8, uv.y);
    vec3 bg = mix(vec3(0.04, 0.02, 0.10), vec3(0.01, 0.00, 0.04), bg_grad);
    float spot = exp(-uv.x*uv.x * 4.0) * smoothstep(-0.3, -0.6, uv.y);
    bg += spot * vec3(0.5, 0.2, 0.6) * (0.5 + 0.5 * sin(BEAT_PHASE * 2.0)) * (0.8 + clamp(energyZScore, -0.5, 2.0) * 0.6);
    // VJ STARFIELD — sparkle crosses in the upper sky, twinkle faster on treble
    {
        vec2 sp = uv * 14.0;
        vec2 scell = floor(sp);
        vec2 scf = fract(sp) - 0.5;
        float sr = hash(scell);
        float sr2 = hash(scell + vec2(3.7, 1.3));
        float star_active = step(0.80, sr);
        vec2 spos = (vec2(sr2, hash(scell + vec2(2.1, 5.9))) - 0.5) * 0.4;
        vec2 delta = scf - spos;
        float sd = length(delta);
        float cross_h = exp(-delta.y*delta.y * 2500.0) * exp(-abs(delta.x) * 15.0);
        float cross_v = exp(-delta.x*delta.x * 2500.0) * exp(-abs(delta.y) * 15.0);
        float core = exp(-sd * sd * 800.0);
        float tw_s = 0.5 + 0.5 * sin(time * (2.0 + sr * 4.0 + trebleNormalized * 6.0 + max(trebleZScore, 0.0) * 5.0) + sr * 30.0);
        float twinkle = 0.35 + 0.65 * tw_s * tw_s;
        float star = (core + (cross_h + cross_v) * 0.6) * star_active * twinkle;
        float sky_mask = smoothstep(-0.2, 0.3, uv.y);
        // Iter 54: dim stars by up to 50% as nebula thickens — stars feel behind haze instead of competing
        bg += vec3(1.0, 0.95, 0.85) * star * sky_mask * (1.3 + clamp(trebleZScore, 0.0, 2.5) * 0.8) * (1.0 - knob_10 * 0.5);
    }

    // VJ NEBULA FOG — slow drifting cosmic haze, no per-frame hashing
    {
        float t = time * 0.05 + trebleNormalized * 0.08;
        vec2 np = uv * 1.3;
        float n1 = sin(np.x * 1.7 + t * 1.3) * sin(np.y * 2.1 - t * 0.9);
        float n2 = sin(np.x * 3.1 - t * 0.7) * sin(np.y * 2.7 + t * 1.1);
        float n3 = sin((np.x + np.y) * 0.9 + t * 0.6);
        float fog = (n1 + n2 * 0.6 + n3 * 0.4) * 0.25 + 0.5;
        fog = smoothstep(0.25, 0.95, fog);
        // Iter 52: warm-shift nebula colors when knob_8 (DOOM RED) is high so BG layers harmonize.
        float warm_shift = smoothstep(0.5, 1.0, knob_8) * 0.7;
        vec3 nebula_a = mix(vec3(0.35, 0.15, 0.55), vec3(0.55, 0.10, 0.10), warm_shift);
        vec3 nebula_b = mix(vec3(0.10, 0.35, 0.70), vec3(0.65, 0.20, 0.10), warm_shift);
        vec3 nebula = mix(nebula_a, nebula_b, sin(np.x * 0.7 + t) * 0.5 + 0.5);
        // knob_2: nebula fog density (0 = clear, 1 = thick cosmic cloud) — auto-wired when twisted
        float fog_pulse = 1.0 + clamp(bassZScore, 0.0, 2.0) * 0.35;
        bg += nebula * fog * mix(0.04, 0.45, knob_10) * (0.7 + midsNormalized * 0.4) * fog_pulse;
    }
        // VJ AURORA VEILS — glowing green-teal curtains in dark/wonky phases (low centroid)
    {
        float aurora_on = smoothstep(0.35, 0.10, spectralCentroidNormalized);
        if (aurora_on > 0.02) {
            float t = time * 0.35;
            float v1 = sin(uv.x * 2.3 + t) * 0.5 + sin(uv.x * 1.1 - t * 0.7) * 0.25;
            float v2 = sin(uv.x * 3.7 - t * 0.6) * 0.35;
            float curtain1 = exp(-pow(uv.y - 0.35 - v1 * 0.25, 2.0) * 14.0);
            float curtain2 = exp(-pow(uv.y - 0.20 - v2 * 0.3, 2.0) * 10.0);
            float intensity = aurora_on * (0.5 + bassNormalized * 0.6);
            bg += vec3(0.25, 0.85, 0.55) * curtain1 * intensity * 0.7;
            bg += vec3(0.15, 0.55, 0.95) * curtain2 * intensity * 0.5;
        }
    }
    // VJ ROTOR GEAR — stepped 8-spoke halo behind head, ticks on treble-heavy phases
    {
        float gear_on = clamp((spectralCentroidNormalized - 0.45) * 2.0, 0.0, 1.0);
        gear_on *= clamp(trebleNormalized - 0.3, 0.0, 1.0) * 1.8;
        if (gear_on > 0.02) {
            vec2 gear_p = uv - P.head_c;
            float gear_r = length(gear_p);
            float gear_a = atan(gear_p.y, gear_p.x);
            // Stepped rotation — 2Hz clock, 8 positions
            float step_rot = floor(time * 2.0) * (PI / 4.0);
            float rot_a = gear_a + step_rot;
            // 8 spokes
            float spoke = 0.5 + 0.5 * cos(rot_a * 8.0);
            spoke = smoothstep(0.72, 0.95, spoke);
            // Only within a ring band behind head
            float band = smoothstep(0.18, 0.21, gear_r) * smoothstep(0.33, 0.28, gear_r);
            float gear = spoke * band;
            // Masked outside the silhouette — radial falloff instead of silhouette ref (not defined yet here)
            gear *= smoothstep(0.17, 0.20, gear_r);
            bg += vec3(0.95, 0.75, 0.25) * gear * gear_on * 1.2;
        }
    }
    float rays = pow(max(0.0, 1.0 - abs(uv.x) * 1.2), 4.0) * smoothstep(0.0, 1.0, uv.y);
    bg += rays * vec3(1.0, 0.7, 0.3) * IS_DROP * 0.6;

    // VJ DOOM RED — knob_8 tints the BG blood-red on bass. Track-name move tied to
    // Armageddon-Dr.Fresch corner: heavy bass + ultra-low centroid. Bass-pulsed.
    if (knob_8 > 0.01) {
        vec3 bloodTint = bg * vec3(1.4, 0.15, 0.10) + vec3(0.18, 0.0, 0.0) * bassNormalized;
        bg = mix(bg, bloodTint, knob_8 * 0.55);
    }

    // VJ Z-TRAIN — slow horizontal headlight sweep across the BG. Track-name move
    // for ZHU / dark-deep-house: high-bass + low-entropy + low-centroid corner.
    // Smooth math, no feedback, no hash. Sits BEHIND the figure (BG layer).
    {
        float zt_gate = smoothstep(0.6, 0.85, bassNormalized)
                      * smoothstep(0.30, 0.10, spectralEntropyNormalized)
                      * smoothstep(0.30, 0.10, spectralCentroidNormalized);
        if (zt_gate > 0.02) {
            float tx = mod(time * 0.10, 1.4) - 0.7;
            float beam = exp(-pow((uv.x - tx) * 6.0, 2.0));
            float vfall = exp(-pow(uv.y, 2.0) * 1.5);
            vec3 zt_col = hsl2rgb(vec3(HUE_BASE, 0.4, 0.75));
            // Iter 58: pitch_change brightens on chord arrivals; iter-65: extreme-bass amplifier (bass>0.85 → up to 1.5x) for peak ZHU corner
            bg += zt_col * beam * vfall * zt_gate * 0.5 * (1.0 + pitch_change * 0.6) * (1.0 + smoothstep(0.85, 1.0, bassNormalized) * 0.5);
        }
    }

    // ---- DADDY ----
    float d_body  = sdDaddy(uv, pump, P);
    float d_curls = sdCurls(uv, P, BEAT_PHASE, pump);
    float d_coat  = sdFurCoat(uv, P, pump);

    // Fur "fluff" — perturb the coat distance with noise so its edge is shaggy
    // Noise coords wobble with beat so the fur looks alive
    vec2 fur_p = uv * 38.0 + vec2(0.0, sin(BEAT_PHASE) * 0.15);
    float fur_n = fbm(fur_p);
    // Fur edge gets much more agitated on drops/bass — bristles up
    float fluff_amp = 0.018 + pump * 0.015 + SNAP * 0.012 + FLUFF_AGITATION * 0.02;
    float d_coat_fluff = d_coat - (fur_n - 0.5) * fluff_amp;

    float d = min(d_body, d_curls);

    float body  = smoothstep(0.005, -0.005, d);
    float curls = smoothstep(0.005, -0.005, d_curls);
    float coat  = smoothstep(0.006, -0.006, d_coat_fluff);

    // Rim light — body
    float rim_w = 0.006 + IS_DROP * 0.012 + SNAP * 0.006;
    float rim = smoothstep(rim_w, 0.0, abs(d));
    float edge_gate = body * (1.0 - body) * 4.0;
    rim *= edge_gate;

    // Rim light — coat (same chrome treatment on the fluffy edge)
    float coat_rim = smoothstep(rim_w, 0.0, abs(d_coat_fluff));
    float coat_edge_gate = coat * (1.0 - coat) * 4.0;
    coat_rim *= coat_edge_gate;

    float chest_glow_d = length(uv - vec2(P.hip * 0.7, -0.02)) * 3.0;
    float chest_glow = exp(-chest_glow_d*chest_glow_d);
    chest_glow *= smoothstep(0.005, -0.005, d_body) * (0.3 + pump * 0.7);

    // Eyes
    float ct = cos(P.tilt), st = sin(P.tilt);
    vec2 le_local = vec2(-0.045, 0.02);
    vec2 re_local = vec2( 0.045, 0.02);
    vec2 le = P.head_c + vec2(le_local.x * ct + le_local.y * st, -le_local.x * st + le_local.y * ct);
    vec2 re = P.head_c + vec2(re_local.x * ct + re_local.y * st, -re_local.x * st + re_local.y * ct);

    float eyes = exp(-dot(uv - le, uv - le) * 2500.0) + exp(-dot(uv - re, uv - re) * 2500.0);
    // Eye intensity: baseline + drop hits + treble snaps + iter-26 bright-sustained channel
    //                + iter-45 calm-vocal channel (Another You corner: mids present + low energy + low roughness)
    // 4-channel eye system: drop-hit, treble-snap, bright-sustained (iter 26), calm-vocal (iter 45),
    // chaotic-bright (iter 53), pitch-change harmony arrival (iter 57). Each fires on a distinct corner.
    eyes *= (0.25 + drop_hit * 1.8 + SNAP * 0.6
        + smoothstep(0.5, 0.85, energyNormalized) * smoothstep(0.4, 0.8, spectralCentroidNormalized) * 0.9
        + smoothstep(0.4, 0.75, midsNormalized) * smoothstep(0.5, 0.15, energyNormalized) * smoothstep(0.4, 0.15, spectralRoughnessNormalized) * 0.7
        + smoothstep(0.6, 0.85, spectralEntropyNormalized) * smoothstep(0.6, 0.85, spectralCentroidNormalized) * 0.9
        + pitch_change * 0.3);

    vec2 d_le2 = uv - le;
    vec2 d_re2 = uv - re;
    float r_le = length(d_le2);
    float r_re = length(d_re2);
    float a_le = atan(d_le2.y, d_le2.x);
    float a_re = atan(d_re2.y, d_re2.x);
    float fan_le = pow(abs(cos(a_le * 6.0 + time * 0.8)), 14.0);
    float fan_re = pow(abs(cos(a_re * 6.0 - time * 0.7 + 1.3)), 14.0);
    float fall_le = exp(-r_le * 1.2);
    float fall_re = exp(-r_re * 1.2);
    float up_le = smoothstep(-1.0, 0.3, d_le2.y / max(r_le, 0.001));
    float up_re = smoothstep(-1.0, 0.3, d_re2.y / max(r_re, 0.001));
    float god_rays = (fan_le * fall_le * up_le + fan_re * fall_re * up_re) * drop_hit;
    god_rays += (exp(-r_le * 10.0) + exp(-r_re * 10.0)) * drop_hit * 0.6;

    float wash_le = exp(-r_le * 0.8);
    float wash_re = exp(-r_re * 0.8);
    // Capped: a long drop holds these at full strength, which turns the whole picture white.
    float eye_wash = min((wash_le + wash_re) * drop_hit * EYE_WASH_STRENGTH, MAX_WASH);

    // ---- COLOR ----
    float hue = mix(HUE_BASE, HUE_DROP, IS_DROP);
    vec3 leather = hsl2rgb(vec3(hue, 0.8, mix(0.06, 0.14, spectralCentroidNormalized)));
    // VJ prism rim — chrome cycles its own rainbow based on uv angle + time
    float chrome_hue = fract(atan(uv.y - P.head_c.y, uv.x) / 6.2831 + time * (0.10 + pitchClassNormalized * 0.25) + hue * 0.3);
    vec3 chrome  = hsl2rgb(vec3(chrome_hue, 1.0, 0.65));
    vec3 hair    = hsl2rgb(vec3(0.06, 0.7, 0.12));
    vec3 hot     = hsl2rgb(vec3(0.08, 1.0, 0.6));

    // Coat fill — audio-reactive color. Base is deep blue, but:
    // - Lightness pulses brighter on bass hits
    // - Hue shifts toward electric cyan on drops
    // - Saturation dips slightly on quiet passages (more white/pastel)
    float coat_grad = smoothstep(0.15, -0.4, uv.y);
    float bass_pulse = BASS_PULSE_AMT;
    float drop_color = DROP_COLOR_AMT;
    // Hue slides from deep blue (0.62) toward electric cyan (0.50) on drops
    float fur_hue_hi = mix(0.62, 0.50, drop_color * 0.6);
    float fur_hue_lo = mix(0.58, 0.48, drop_color * 0.5);
    // Lightness pumps up on bass
    float fur_l_hi = 0.65 + bass_pulse * 0.15;
    float fur_l_lo = 0.45 + bass_pulse * 0.10;
    vec3 fur_hi = hsl2rgb(vec3(fur_hue_hi, 0.95, clamp(fur_l_hi, 0.0, 0.95)));
    vec3 fur_lo = hsl2rgb(vec3(fur_hue_lo, 0.9, clamp(fur_l_lo, 0.0, 0.85)));
    vec3 fur_col = mix(fur_hi, fur_lo, coat_grad);
    // Shoulder gleam pulses with spectral flux — light catching the coat
    float shoulder_gleam_d = (uv.y - 0.08) * 10.0;
    float shoulder_gleam = exp(-shoulder_gleam_d*shoulder_gleam_d);
    float gleam_intensity = GLEAM_INTENSITY;
    fur_col += shoulder_gleam * vec3(gleam_intensity * 0.5, gleam_intensity * 0.8, gleam_intensity * 1.5);
    // ---- FRACTAL FUR FIBERS ----
    // Swirling domain-warped fractal that appears inside the coat when the
    // music is "interesting" — triggered by spectral entropy (chaos) and
    // spectral roughness (dissonance). These are independent from the
    // energy/bass features that drive the eyes, so the coat and eyes
    // react to DIFFERENT musical qualities.
    float fur_trigger = FUR_TRIGGER;
    // Only show when musically interesting (above baseline)
    float fur_fractal_amt = smoothstep(0.55, 0.90, fur_trigger);
    if (fur_fractal_amt > 0.01) {
        // Domain warp: swirl the coords with low-freq noise so the fibers
        // look like curling fur strands, not a static grid
        vec2 fp = uv * 18.0;
        float warp_t = time * 0.3 + WARP_SPEED;
        vec2 warp = vec2(
            fbm(fp + vec2(warp_t, 0.0)),
            fbm(fp + vec2(0.0, warp_t + 3.7))
        );
        // Second domain warp for deeper swirl
        vec2 fp2 = fp + warp * 3.5;
        float fibers = fbm(fp2 + vec2(
            fbm(fp2 + vec2(warp_t * 0.7, 1.3)),
            fbm(fp2 + vec2(2.1, warp_t * 0.5))
        ) * 1.5);
        // Shape the fibers: sharp ridges that look like individual strands
        float strand = pow(abs(sin(fibers * PI * (4.0 + spectralFluxZScore * 1.5))), 3.0);
        // Color the strands: lighter than the base coat, tinted toward
        // cyan/white so they read as light catching individual fur fibers
        vec3 strand_col = mix(fur_col * 1.5, vec3(0.7, 0.9, 1.0), 0.3 + strand * 0.4);
        // Blend into the coat color, gated by the trigger amount
        fur_col = mix(fur_col, strand_col, strand * fur_fractal_amt * 0.5);
    }

    // Seam strength computed here; chrome glow added after compositing
    // so it matches the rim-light aesthetic. Thin + subtle.
    float seam_x_pos = P.hip * 0.7;
    float seam_dx = uv.x - seam_x_pos;
    float seam_glow = exp(-seam_dx * seam_dx * 40000.0);
    seam_glow *= smoothstep(-0.02, -0.10, uv.y) * 0.3;

    vec3 col = bg;
    // Body silhouette — warm plum skin that reads against the dark background
    // and complements the pink coat
    vec3 skin = hsl2rgb(vec3(0.92, 0.45, 0.18));
    col = mix(col, skin, body);
    // Coat sits OVER the body but UNDER the hair (so curls still fall)
    col = mix(col, fur_col, coat * (1.0 - curls));
    col = mix(col, hair, curls);
    // VJ WARM HEARTH — implements journal hypothesis (iter 39 on -6, iter 51 on -8)
    // Fires on mid-dominant warm-dark-instrumental corner — the music's *identity*
    // for tracks like Late Night Radio's "Odds & Ends" where mids are the character,
    // not a transient signal. Slow amber glow radiating outward from silhouette.
    // Smooth math, no hash, no prev-frame read.
    {
        // Iter 62: loosened energy ceiling 0.50 → 0.65 so high-mids+low-centroid passages with moderate energy still fire
        float warm_gate = smoothstep(0.45, 0.75, midsNormalized)
                        * smoothstep(0.50, 0.25, spectralCentroidNormalized)
                        * smoothstep(0.65, 0.20, energyNormalized);
        if (warm_gate > 0.02) {
            // d = signed distance to body silhouette. Negative inside, positive outside.
            // We want a soft glow extending OUTWARD from the silhouette edge.
            float hearth = exp(-max(d, 0.0) * 8.0);
            // Slow breathing — independent low-frequency oscillation so it feels alive
            float breath = 0.85 + 0.15 * sin(time * 0.4);
            // Iter 56: HUE_BASE-linked so user palette rotation (knob_3) drives the hearth color too;
            // 0.1 offset gives a "warm complement" of the base palette regardless of rotation.
            float hearth_hue = fract(HUE_BASE + 0.1);
            vec3 hearth_col = hsl2rgb(vec3(hearth_hue, 0.85, 0.45));
            // Iter 55: boost hearth when DOOM RED heavy + iter-60 pitch_change pulse on chord arrivals
            col += hearth_col * hearth * warm_gate * breath * (0.55 + knob_8 * 0.4) * (1.0 + pitch_change * 0.3);
        }
    }
    // VJ SIGIL SWIRL — radial iridescent swirl on the coat surface (iter 16, track: Wurk)
    // Only visible on the coat. Smooth math (no hash). knob_14 gates intensity.
    if (knob_14 > 0.01) {
        vec2 sc = uv - vec2(P.hip * 0.7, -0.05);
        float sr = length(sc);
        float sa = atan(sc.y, sc.x);
        // Spiral pattern: angle + radial wave
        float spiral = sin(sa * 5.0 + sr * 14.0 - time * 1.2 + midsNormalized * 3.0);
        float swirl_band = smoothstep(0.05, 0.22, sr) * smoothstep(0.45, 0.28, sr);
        float swirl = pow(0.5 + 0.5 * spiral, 3.0) * swirl_band;
        // Iridescent: hue cycles with angle + time
        float swirl_hue = fract(0.7 + sa / 6.28 + time * 0.08 + pitchClassNormalized * 0.25);
        vec3 swirl_col = hsl2rgb(vec3(swirl_hue, 0.85, 0.55));
        // Mids-boost (groove) + iter-50 bass-Z pulse + iter-59 pitch_change kick (harmony arrivals pulse the swirl)
        float mids_gain = 0.4 + midsNormalized * 0.8 + clamp(bassZScore, 0.0, 1.5) * 0.5 + pitch_change * 0.5;
        col += swirl_col * swirl * coat * (1.0 - curls) * mids_gain * knob_14 * 1.2;
    }
    col += rim * chrome * 1.3 * (1.0 - coat);
    // VJ SUB RING — expanding cone ring on bass spikes. Iter 25: gated by drop_hit too so
    // it only fires on real drops, not every ambient bass bump (was drowning the figure).
    {
        float bass_hit = clamp(bassZScore, 0.0, 2.5) * drop_hit;
        if (bass_hit > 0.3) {
            vec2 sub_c = vec2(0.0, -0.15);
            float sd = length(uv - sub_c);
            float ring_speed = 1.2 + clamp(energyZScore, -0.5, 1.5) * 0.6;
            float ring_radius = 0.2 + fract(time * ring_speed) * 0.5;
            float ring_d = sd - ring_radius;
            float ring = exp(-ring_d*ring_d * 400.0);
            float ring_fade = 1.0 - fract(time * ring_speed);
            col += vec3(1.0, 0.3, 0.1) * ring * bass_hit * ring_fade * 0.7;
        }
    }
    // VJ HEART PULSE — red glow from chest center, pulses on bass
    {
        vec2 heart_c = vec2(P.hip * 0.7, -0.08);
        float heart_d = length((uv - heart_c) * vec2(1.2, 1.0));
        // Heart-shape-ish falloff
        float heart = exp(-heart_d * 6.0);
        float heart_pulse = 0.3 + clamp(bassZScore, 0., 2.) * 1.2 + bassNormalized * 0.5 + midsNormalized * 0.4;
        vec3 heart_col = hsl2rgb(vec3(fract(0.92 + pitchClassNormalized * 0.10 + sin(time * 0.4) * 0.03), 1.0, 0.55));
        col += heart * heart_col * heart_pulse * coat * 0.6;
    }
    // VJ DRIP — liquid droplet descends from chest on bass hits (iter 13, track: DRIP)
    // knob_15 gates drip intensity. Smooth SDF = no grain, no feedback issues.
    if (knob_15 > 0.01) {
        vec2 drip_src = vec2(P.hip * 0.7, -0.02);
        float bass_hit = clamp(bassZScore, 0.0, 2.0);
        // Drop falls: phase resets on bass spikes, then advects down
        float drip_phase = fract(time * 0.6);
        float drip_y = drip_src.y - drip_phase * 0.55;
        // Teardrop shape: circle at top, elongated tail
        vec2 dp = uv - vec2(drip_src.x, drip_y);
        float drip_r = 0.022 + bass_hit * 0.01;
        // Tail stretches upward (back toward source)
        float tail_y = max(0.0, uv.y - drip_y) * 2.5;
        float drop_sd = length(vec2(dp.x, dp.y + tail_y * 0.15)) - drip_r;
        float drop_glow = exp(-max(drop_sd, 0.0) * 80.0);
        // Plus a faint trail from the source to the current drop position
        float trail_dist = abs(uv.x - drip_src.x);
        float trail_mask = smoothstep(drip_src.y, drip_y, uv.y) * smoothstep(drip_y - 0.02, drip_y, uv.y);
        float trail = exp(-trail_dist * trail_dist * 3000.0) * trail_mask * (0.4 + bass_hit * 0.6);
        vec3 drip_col = hsl2rgb(vec3(fract(0.58 + pitchClassNormalized * 0.15), 0.85, 0.6));
        col += drip_col * (drop_glow + trail * 0.5) * (0.4 + bass_hit * 0.8) * knob_15 * 1.3;
    }
    // VJ DRIP POOL — rippling puddle at bottom of frame that catches the drops (iter 15)
    // Concentric rings expand outward on bass hits; piggy-backs on knob_15 so drip+pool scale together.
    if (knob_15 > 0.01) {
        vec2 pool_c = vec2(P.hip * 0.7, -0.72);
        vec2 pd = uv - pool_c;
        float pool_d = length(pd * vec2(1.0, 2.4));  // flattened ellipse = ground puddle
        float pool_edge = smoothstep(0.28, 0.06, pool_d);
        float pool_mask = smoothstep(-0.55, -0.70, uv.y);  // only lower region
        // Ripples: radial sine with bass-sync speed, decaying amplitude
        float ripple_speed = 1.8 + clamp(bassZScore, 0.0, 2.0) * 1.2;
        float ripple = 0.5 + 0.5 * sin(pool_d * 28.0 - time * ripple_speed);
        ripple = pow(ripple, 3.0);
        // Ripple fades outward
        float ripple_falloff = exp(-pool_d * 6.0);
        vec3 pool_col = hsl2rgb(vec3(fract(0.58 + pitchClassNormalized * 0.15), 0.75, 0.45));
        vec3 ripple_col = hsl2rgb(vec3(fract(0.58 + pitchClassNormalized * 0.15 + 0.08), 0.9, 0.65));
        col += pool_col * pool_edge * pool_mask * knob_15 * 0.6;
        col += ripple_col * ripple * ripple_falloff * pool_mask * pool_edge * knob_15 * 0.8;
    }
    col += chest_glow * chrome * 0.8 * (1.0 - coat);
    // Coat rim — chrome edge hugs the shaggy outline (boosted for visibility)
    // Coat rim pulses with spectral flux — brighter on timbral changes
    float rim_boost = RIM_BOOST;
    col += coat_rim * chrome * rim_boost * (1.0 - curls);
    // VJ CRYSTALLINE FACETS — REMOVED iter 19 (user: "terrible flashing flannel-like diamonds and colored squares on the jacket")

    // Button seam glow — chrome line down the center
    col += seam_glow * coat * chrome * 0.25 * (1.0 - curls);
    col += eyes * hot * 2.2;
    col = mix(col, col + hot * 0.6, eye_wash);
    col += eye_wash * hot * 0.4;
    vec3 ray_col = mix(hot, vec3(0.4, 0.85, 1.0), smoothstep(0.45, 0.85, spectralCentroidNormalized));
    col += god_rays * ray_col * min(GODRAY_INTENSITY, MAX_RAYS);

    // ---- INFINITY MIRROR removed (spinning-tile repetition clashed with spacy ambient bg) ----

    // ---- FEEDBACK ----
    vec2 fb_uv = fragCoord / res;
    fb_uv.x -= P.hip * 0.01;
    fb_uv.y -= 0.002 + pump * 0.003;
    vec3 prev = getLastFrameColor(fb_uv).rgb * 0.88;
    float silhouette = max(body, coat);
    // knob_9: feedback/trails (0=crisp, 1=heavy smear)
    // knob_9 endpoints widened iter 49: 0=actually crisp (was leaving 55%/85% prev = mushy)
    float feedback_amt = mix(mix(0.85, 0.05, knob_9), mix(0.70, 0.03, knob_9), silhouette);
    // VJ GHOST ECHO — bass spikes briefly raise feedback for a coat afterimage
    feedback_amt = mix(feedback_amt, 0.35, clamp(bassZScore - 0.4, 0.0, 1.0) * 0.5);
    // FLASH SAFETY: never step this mix on a beat. prev already has the palette hue shift, so a step flips the whole coat's colour.
    if (frame < 30) feedback_amt = 0.0;
    col = mix(prev, col, feedback_amt);
    // VJ MERCURY FLOW — REMOVED iter 19 (user: "flannel-like diamond lattice, artifacting" — confirmed same as prior -6 journal flag)


    // VJ TIME-ECHO — on energy surges, triple-expose previous frame around head
    {
        float echo = clamp(energyZScore - 0.5, 0.0, 1.0);
        if (echo > 0.05) {
            vec2 ec = P.head_c;
            vec3 e1 = getLastFrameColor(fb_uv + vec2( 0.020,  0.006)).rgb;
            vec3 e2 = getLastFrameColor(fb_uv + vec2(-0.024,  0.009)).rgb;
            vec3 e3 = getLastFrameColor(fb_uv + vec2( 0.004, -0.018)).rgb;
            vec3 echoed = (e1 * vec3(1.2, 0.7, 0.7) + e2 * vec3(0.7, 1.1, 0.9) + e3 * vec3(0.8, 0.9, 1.2)) * 0.34;
            col = mix(col, col + echoed * 0.5, echo * 0.9);
        }
    }
    // VJ BLACK HOLE — silhouette becomes a gravitational lens. Iter 25: gated by drop_hit so
    // it doesn't darken the figure during calm passages (prior lock-in hazard noted in journals).
    {
        float bh_strength = clamp(bassZScore - 0.3, 0.0, 1.5) * drop_hit;
        if (bh_strength > 0.05 && silhouette > 0.0) {
            vec2 bh_center = P.head_c + vec2(0.0, -0.05);
            vec2 to_center = bh_center - uv;
            float bh_d = length(to_center);
            vec2 dir_lens = to_center / max(bh_d, 0.001);
            float lens_strength = bh_strength * 0.08 / max(bh_d * bh_d + 0.04, 0.04);
            vec2 lens_uv = fb_uv + dir_lens * lens_strength * vec2(res.y / res.x, 1.0);
            vec3 lensed = getLastFrameColor(lens_uv).rgb;
            col = mix(col, lensed, bh_strength * (1.0 - silhouette) * 0.8);
            col = mix(col, vec3(0.0), silhouette * bh_strength * 0.85);
        }
    }


    // VJ RGB SPLIT — REMOVED iter 25 (user veto from -11 carried over)
    // VJ SCAN LINE — REMOVED iter 25 (user veto from -11 carried over)
    // VJ LIGHTNING — REMOVED iter 25 (user veto from -11 carried over; drowns out figure)
    // VJ COSMIC SHOCKWAVE — REMOVED iter 25 (user veto from -11 carried over; drowns out figure)
    // VJ WATER POOL — bottom-third reflective pool ripples in dark/deep phases
    {
        float pool_on = smoothstep(0.25, 0.05, spectralCentroidNormalized);
        if (pool_on > 0.02 && uv.y < -0.15) {
            // Reflect uv: below waterline, sample mirrored above + gentle ripple
            float depth = clamp(-uv.y - 0.15, 0.0, 0.6);
            float ripple_x = sin(uv.x * 10.0 + time * 1.2) * 0.006 * (1.0 + bassNormalized);
            float ripple_y = sin(uv.x * 6.0 - time * 0.8) * 0.004;
            vec2 refl_uv = fb_uv;
            refl_uv.y = 0.5 - (fb_uv.y - 0.5) - 0.05;
            refl_uv.x += ripple_x;
            refl_uv.y += ripple_y;
            vec3 pool = getLastFrameColor(refl_uv).rgb;
            pool *= vec3(0.4, 0.7, 0.8); // teal tint
            float pool_fade = smoothstep(0.0, 0.45, depth);
            col = mix(col, pool, pool_on * pool_fade * 0.65);
        }
    }
    // VJ VOLUMETRIC BEAMS — light shafts radiating from upper backlight through silhouette gaps
    {
        float beams_on = clamp((spectralCentroidNormalized - 0.4) * 2.0, 0.0, 1.0);
        beams_on *= clamp(energyNormalized * 1.5, 0.0, 1.0);
        if (beams_on > 0.02) {
            vec2 light_origin = vec2(0.3, 0.9);
            vec2 to_origin = light_origin - uv;
            float beam_a = atan(to_origin.y, to_origin.x);
            float beam = 0.5 + 0.5 * sin(beam_a * 30.0 + time * 0.3);
            beam = pow(beam, 8.0);
            float dist_fade = 1.0 - smoothstep(0.2, 1.4, length(to_origin));
            float sil_mask = 1.0 - silhouette;
            vec3 beam_col = vec3(0.95, 0.85, 0.55);
            col += beam_col * beam * dist_fade * sil_mask * beams_on * 0.45;
        }
    }
    // VJ GROUND QUAKE — concentric amber rings from floor. Iter 25: gated by drop_hit so
    // it stops competing with the figure during ambient bass passages.
    {
        float quake_on = clamp(bassNormalized - 0.3, 0.0, 1.0) * drop_hit;
        quake_on *= smoothstep(0.5, 0.15, spectralCentroidNormalized);
        if (quake_on > 0.02) {
            vec2 feet_c = vec2(0.0, -0.6);
            vec2 dvec = uv - feet_c;
            // Squash vertically so rings look like ground waves (elliptical)
            dvec.y *= 2.0;
            float r = length(dvec);
            float wavefronts = 0.0;
            for (int wi = 0; wi < 3; wi++) {
                float wf = float(wi);
                float ring_r = fract(time * 0.6 + wf * 0.33) * 1.2;
                float dr = r - ring_r;
                float w = exp(-dr * dr * 90.0);
                float fade = 1.0 - ring_r / 1.2;
                wavefronts += w * fade;
            }
            vec3 quake_col = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.75, 0.3), bassNormalized);
            // knob_10: GROUND QUAKE gain (0 = subtle current default 0.55, 1 = ~2.5x louder rumble)
            col += quake_col * wavefronts * quake_on * mix(0.55, 1.4, knob_10);
        }
    }
    // VJ EMBER RISE — upward-drifting embers in the lower half. Track-name move for
    // fire-themed tracks ("Everything Is Burning" / Disclosure / VonStroke / etc).
    // Smooth math (no hash), 6 deterministic spark positions, no feedback.
    // Gate: mids-dominant + low-centroid (warm-low corner).
    {
        float ember_gate = smoothstep(0.45, 0.75, midsNormalized)
                         * smoothstep(0.30, 0.10, spectralCentroidNormalized);
        if (ember_gate > 0.02) {
            float ember_emit = 0.0;
            for (int i = 0; i < 6; i++) {
                float fi = float(i);
                float ex = (fract(fi * 0.31) - 0.5) * 1.6 + sin(time * 1.7 + fi * 1.3) * 0.04;
                float speed = 0.16 + fract(fi * 0.13) * 0.18;
                float phase = fract(time * speed + fi * 0.27);
                float ey = -0.7 + phase * 1.2;
                vec2 dE = uv - vec2(ex, ey);
                float fade = pow(1.0 - phase, 1.5);
                ember_emit += exp(-dot(dE, dE) * 800.0) * fade;
            }
            vec3 ember_col = vec3(1.0, 0.55 + 0.2 * sin(time * 2.0), 0.10);
            float lower_mask = smoothstep(0.2, -0.3, uv.y);
            col += ember_col * ember_emit * ember_gate * lower_mask * (1.0 - silhouette) * 1.1;
        }
    }
    // VJ GROOVE BREATH — slow full-frame brightness breathing during calm-groove passages.
    // Bell-curve energy gate (peaks around 0.4) + mids dominance. Multiplied by knob_6
    // so the user's camera-tilt-swagger knob drives the breath depth. Additive only.
    {
        float groove_gate = smoothstep(0.25, 0.55, energyNormalized)
                          * smoothstep(0.65, 0.35, energyNormalized)
                          * smoothstep(0.4, 0.65, midsNormalized)
                          * smoothstep(0.6, 0.2, max(energyZScore, 0.0));
        if (groove_gate > 0.02 && knob_6 > 0.01) {
            float breath = 0.5 + 0.5 * sin(time * 1.6);
            col += vec3(0.05, 0.04, 0.025) * breath * groove_gate * knob_6;
        }
    }
    // VJ STEP RIPPLE — knob_11. Horizontal beat-driven wave radiating laterally from chest.
    // Track-name move for 1,2-Step / dance corner. Smooth math, no feedback. Silhouette-masked.
    if (knob_11 > 0.01) {
        float chest_y = -0.05;
        float dy = uv.y - chest_y;
        float sweep = abs(uv.x);
        float wave = sin(sweep * 18.0 - BEAT_PHASE * 6.0);
        wave = pow(0.5 + 0.5 * wave, 4.0);
        float band = exp(-dy * dy * 80.0);
        float step_intensity = wave * band * smoothstep(0.3, 0.8, energyNormalized);
        vec3 step_col = hsl2rgb(vec3(HUE_BASE, 0.7, 0.6));
        col += step_col * step_intensity * knob_11 * (1.0 - silhouette) * 0.6;
    }
    // VJ CHAOS HALO — REMOVED iter 27 (user: "Remove that aura effect entirely")

    // VJ BEAT STROBE — full-frame warm bump on each beat, knob_13 gates intensity (iter 17)
    // Additive only (never darkens), uses a quick decay from beat-true so it feels like a hit.
    // Decays via BEAT_PHASE (already in scope — climbs from 0→1 over a beat period).
    if (knob_13 > 0.01) {
        float beat_pulse = pow(1.0 - clamp(BEAT_PHASE, 0.0, 1.0), 3.0);
        float beat_boost = beat_pulse * (0.8 + clamp(bassZScore, 0.0, 1.5) * 0.5);
        // Warm tint — cream/peach so it feels like a room light, not a strobe
        vec3 pulse_col = vec3(1.0, 0.85, 0.65);
        col += pulse_col * beat_boost * knob_13 * 0.25;
    }
    // VJ INKY BG — knob_12: dim + desaturate outside the silhouette. oklab-space,
    // chroma-preserving on the figure. Entropy sharpens the effect so
    // high-entropy chaotic post-drops feel crisper. (iter 33)
    if (knob_12 > 0.01) {
        float entropy_sharpen = 0.5 + 0.5 * spectralEntropyNormalized;
        float bg_mask = 1.0 - silhouette;
        float dim_amt = knob_12 * entropy_sharpen * bg_mask;
        vec3 lab = rgb2oklab(col);
        lab.x *= mix(1.0, 0.35, dim_amt);    // darken L
        lab.yz *= mix(1.0, 0.45, dim_amt);   // mute chroma
        col = oklab2rgb(lab);
    }
    col *= 1.0 - smoothstep(0.7, 1.4, length(uv * vec2(1.0, 0.85)));

#if DEBUG_OUTLINES
    col *= 0.25;
    float body_outline = smoothstep(0.003, 0.0, abs(d_body));
    float coat_outline = smoothstep(0.003, 0.0, abs(d_coat));
    col += body_outline * vec3(0.0, 1.0, 1.0);
    col += coat_outline * vec3(1.0, 1.0, 0.0);
#endif

    
    // ========================================================================
    // PALETTE POST-PROCESS — universal across shaders/redaphid/the-coat/
    // ========================================================================
    if (knob_1 > 0.001 || knob_2 > 0.001) {
        vec3 hsl_p = rgb2hsl(col);
        hsl_p.x = fract(hsl_p.x + HUE_SHIFT);
        if (knob_2 > 0.001) {
            float sat_mul = knob_2 < 0.5
                ? mix(0.3, 1.0, knob_2 * 2.0)
                : mix(1.0, 1.7, (knob_2 - 0.5) * 2.0);
            hsl_p.y = clamp(hsl_p.y * sat_mul, 0.0, 1.0);
        }
        col = hsl2rgb(hsl_p);
    }
    fragColor = vec4(clamp(col, 0.0, 1.0), slowAlpha);
}
