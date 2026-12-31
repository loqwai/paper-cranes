// @fullscreen: true
// @mobile: true
// @tags: the-coat
// the-coat / bracelet-navy: dark navy coat colorway — matches the LEFT navy NFC bead
// Source: the-coat-15 (indomitable-monster: slow + large + weighted, dr-fresch corner)
//
// URL: http://localhost:6969/jam.html?shader=redaphid/the-coat/bracelet-navy&controller=the-coat&audio=tab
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
//   knob_10: fine zoom trim (from parent)
//   knob_11: VJ FRY
//   knob_12: INKY BG
//   knob_13: drop sustain decay (the-coat controller)
//   knob_14: PINWHEEL — leave at 0 (HATED)
//   knob_15: drip + drip pool intensity
//   knob_16: BRACELET_SEED — picks eye color (4 buckets) + coat lightness anchor (deep ↔ bright)
//            so each wearer's bracelet feels uniquely theirs while staying in the navy family.
uniform float drop_glow;    // from the-coat controller
uniform float pitch_change; // from the-coat controller

// ============================================================================
// FLASH SAFETY: photosensitive viewers need 3 flashes a second or fewer.
// Whatever lights or moves a large area reads these ~1s averages, not the raw per-kick features.
// Each is averaged twice in a row: one pass leaves a ripple that adds up where several inputs multiply.
// The canvas is opaque, so the alpha of the bottom-left pixels is free to carry them between frames,
// 16 bits per slot over two pixels. Slot 0 is the clock, which keeps the timing equal at 60 and 120 fps.
// ============================================================================
#define SLOW_SECONDS 0.5
float slowZoom, slowDrop, slowIsDrop, slowEnergyZ, slowBassZ, slowTrebleZ;
float slowBass, slowMids, slowTreble, slowEnergy, slowCentroid, slowEntropy, slowPitch, slowPitchChange;
float slowFurTrigger, slowFlux, slowFluxZ, slowPump;
float slowKeep;      // share of the old value kept this frame; 0 when there is none
float slowAlpha = 1.0;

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

void startSlow() {
    float now = fract(time / 4.0) * 0.99;
    float before = readSlot(0);
    float dt = min(fract((now - before) / 0.99 + 1.0) * 4.0, 0.1);
    // A resize clears alpha to 1, which the clock never writes.
    slowKeep = frame < 2 || before > 0.995 ? 0.0 : exp(-dt / SLOW_SECONDS);
    writeSlot(0, now);
}

float keepSlow(int slot, float target) {
    float next = mix(target, readSlot(slot), slowKeep);
    writeSlot(slot, next);
    return next;
}

// Only the bottom row does the averaging. Every other pixel reads last frame's result, which is cheaper.
float slow(int index, float value, float lo, float hi) {
    if (slowKeep > 0.0 && gl_FragCoord.y > 1.0) return mix(lo, hi, readSlot(index * 2));
    float once = keepSlow(index * 2 - 1, clamp((value - lo) / (hi - lo), 0.0, 1.0));
    return mix(lo, hi, keepSlow(index * 2, once));
}
#define PI 3.14159265

// ============================================================================
// PALETTE KNOBS — reserved across shaders/redaphid/the-coat/
// ============================================================================
#define HUE_SHIFT      (knob_1)
#define PALETTE_WARMTH mix(-0.15, 0.15, knob_3)

// ============================================================================
// BRACELET SEED — knob_16 drives readable per-wearer variation visible at a glance.
// ============================================================================
#define BRACELET_SEED (knob_16)
#define SEED_HASH(n) fract(sin(BRACELET_SEED * 12.9898 + (n) * 78.233) * 43758.5453)
#define SEED_EYE_BUCKET   floor(SEED_HASH(1.0) * 4.0)
// Coat lightness — navy must read as blue, not as abyss. Range gives meaningful
// "deep storm vs electric cobalt" spread that's visible from across the room.
#define SEED_COAT_LIGHT   mix(0.22, 0.42, SEED_HASH(2.0))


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
// BASE_ZOOM: knob-driven only. Audio-driven zoom comes from INTENSITY_ZOOM + drop_hit, both smoothed below.
// knob_10: fine zoom trim. 0 = 0.6× knob_1 zoom, 0.5 = exact knob_1 zoom, 1 = 1.4× knob_1 zoom. Lets user fine-tune without sweeping knob_1.
#define BASE_ZOOM (mix(0.7, 1.6, knob_5) * mix(0.6, 1.4, knob_10))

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
#define IS_DROP clamp(BUILD + smoothstep(0.35, 0.85, energyZScore) * 0.75 + smoothstep(0.7, 0.95, trebleNormalized) * smoothstep(0.85, 1.0, spectralEntropyNormalized) * 0.6 + max(trebleZScore, 0.0) * 0.35, 0.0, 1.0)
#define DROP_TRIGGER_THRESH 0.8
#define SUSTAIN_GAIN 1.2

// --- DROP VISUALS ---
// Drop zoom punches in hard — learned from wooli-drop preset (knob_5=0.764)
#define DROP_ZOOM 0.9
// God rays — quiet below average energy, bloom above it
#define GODRAY_INTENSITY (clamp(slowEnergyZ, 0.0, 1.5) * 2.5 + clamp(slowTrebleZ, 0.0, 1.0) * 1.0)
// Eye wash — kicks in above-average energy, scales up from there
#define EYE_WASH_STRENGTH (clamp(slowEnergyZ, 0.0, 1.0) * 0.5 + clamp(slowBassZ, 0.0, 1.0) * 0.2)
// Continuous zoom breathes with intensity
// INTENSITY_ZOOM: slowly-varying audio terms only. energyMean is a long-window average (no per-frame jitter); slow sin breath adds musical pulse synced to time.
// Smooth audio-synced zoom: slow breath oscillator (~0.55Hz, ~1.8sec period) gives the timing; current energy level scales the magnitude. Per-frame transients average out across each breath cycle.
#define INTENSITY_ZOOM ((sin(time * 0.55) * 0.5 + 0.5) * energyNormalized * 0.32 + bassMean * 0.06)

// --- COLOR ---
// Base hue shifts with pitch class — different notes = different colors
// VJ breathing rainbow — full cycle every ~60s, mids nudge the hue
// knob_16: THEME SHIFT — proportional aesthetic dial. 0 = baseline, 1 = full theme inversion (hue +0.5 rotation, sat boost).
#define THEME_SHIFT 0.0  // BRACELET: knob_16 is BRACELET_SEED; theme shift forced 0
#define HUE_BASE (fract(0.78 + time * 0.003 + slowPitch * 0.08 + slowMids * 0.10 + PALETTE_WARMTH + THEME_SHIFT * 0.5))
// Drop shifts toward hot orange/yellow
#define HUE_DROP (fract(0.99 + slowCentroid * 0.05 + PALETTE_WARMTH + THEME_SHIFT * 0.5))

// --- COAT SURFACE (the star of the show) ---
// Fluff bristles up on energy spikes AND spectral roughness
#define FLUFF_AGITATION (clamp(energyZScore, 0.0, 1.0) * 0.5 + spectralRoughnessNormalized * 0.5)
// Bass pulse drives color warmth — kicks make the coat glow
#define BASS_PULSE_AMT (clamp(slowBassZ, 0.0, 1.0) * 0.8)
// Color shift driven by drops AND energy — more reactive than before
#define DROP_COLOR_AMT clamp(slowIsDrop + clamp(slowEnergyZ, 0.0, 1.0) * 0.4 + clamp(slowBassZ, 0.0, 1.0) * 0.2, 0.0, 1.0)
// Shoulder gleam pulses with spectral flux — light catches on timbral changes
#define GLEAM_INTENSITY (0.15 + slowFlux * 0.35)

// Fractal fur — THE signature feature (living-coat preset)
// Entropy (chaos) + roughness (grit) + kurtosis (peaked) trigger the fur fibers
// Lower threshold than before so it's visible more often
#define FUR_TRIGGER clamp(spectralEntropyNormalized * 0.7 + spectralRoughnessNormalized * 0.5 + clamp(spectralKurtosisZScore, 0.0, 1.0) * 0.2, 0.0, 1.0)
// Warp speed driven by centroid — brighter sounds = faster swirl
#define WARP_SPEED (slowCentroid * 0.6 + slowFlux * 0.2)
// Rim boost: flux + bass make the chrome edge blaze
#define RIM_BOOST (2.5 + spectralFluxNormalized * 2.0 + clamp(bassZScore, 0.0, 1.0) * 1.0 + (beat ? 1.5 : 0.0) + smoothstep(0.5, 0.9, energyNormalized) * 1.2)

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

    startSlow();
    slowEnergyZ = slow(3, energyZScore, -1.5, 2.5);
    slowBassZ   = slow(4, bassZScore, -1.5, 2.5);
    slowTrebleZ = slow(5, trebleZScore, -1.5, 2.5);
    slowIsDrop  = slow(6, IS_DROP, 0.0, 1.0);
    slowBass     = slow(7, bassNormalized, 0.0, 1.0);
    slowMids     = slow(8, midsNormalized, 0.0, 1.0);
    slowTreble   = slow(9, trebleNormalized, 0.0, 1.0);
    slowEnergy   = slow(10, energyNormalized, 0.0, 1.0);
    slowCentroid = slow(11, spectralCentroidNormalized, 0.0, 1.0);
    slowEntropy  = slow(12, spectralEntropyNormalized, 0.0, 1.0);
    slowPitch    = slow(13, pitchClassNormalized, 0.0, 1.0);
    slowPitchChange = slow(14, pitch_change, 0.0, 1.0);
    slowFurTrigger  = slow(15, FUR_TRIGGER, 0.0, 1.0);
    slowFlux     = slow(16, spectralFluxNormalized, 0.0, 1.0);
    slowFluxZ    = slow(17, spectralFluxZScore, -1.5, 2.5);
    slowPump     = slow(18, PUMP, 0.0, 2.1);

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
    float drop_beat = max(drop_now, drop_glow);
    slowDrop = slow(2, drop_beat, 0.0, 1.0);
    float drop_hit = slowDrop;

    float intensity = max(PUMP, GROOVE);
    // Cubic ease-in: crushes twitchy low-end values, lets big moments punch through.
    // smoothstep(0.2, 0.9) maps to 0-1, then cube kills anything below ~0.5
    // Single smoothstep (no cube) — gentle ease without crushing the mid range.
    float zoom_intensity = smoothstep(0.25, 0.85, intensity);
    // Beat zoom: tiny per-kick snap (~3% scale punch) on top of the smooth breath. Subtle — just enough to feel the kick without competing with drop-zoom.
    float beat_zoom = (beat ? 0.06 : 0.0) + smoothstep(0.4, 1.2, bassZScore) * 0.025;
    float zoomAmount = BASE_ZOOM + zoom_intensity * INTENSITY_ZOOM + drop_hit * DROP_ZOOM * 1.0 + beat_zoom;
    slowZoom = slow(1, zoomAmount, 0.0, 4.0);
    zoomAmount = slowZoom;
    // Zoom center offset DOWN from head_c so the head stays in upper-third framing — top of head doesn't crop on tight zoom.
    vec2 zoomCenter = P.head_c + vec2(0.0, 0.18);
    // VJ CAMERA DRIFT — slow lateral sway + flux nudge so the frame never sits locked
    vec2 cam_drift = vec2(
        sin(time * 0.12) * 0.015 + slowFluxZ * 0.012,
        sin(time * 0.09 + 1.3) * 0.010
    );
    zoomCenter += cam_drift;
    uv = (uv - zoomCenter) / zoomAmount + zoomCenter;

    // Camera tilt — knob_6 controls how much swagger
    // Tilt rate synced to 0.4Hz organism breath (HEART PULSE + WARM HEARTH match) — figure sways and breathes in shared rhythm.
    float tilt_angle = (sin(time * 0.4) * 0.15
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
    bg += spot * vec3(0.5, 0.2, 0.6) * (0.5 + 0.5 * sin(BEAT_PHASE * 2.0)) * (0.8 + clamp(slowEnergyZ, -0.5, 2.0) * 0.6);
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
        float tw_s = 0.5 + 0.5 * sin(time * (1.2 + sr * 2.0 + slowTreble * 2.5 + max(trebleZScore, 0.0) * 2.0 + slowEntropy * 2.0) + sr * 30.0);
        float twinkle = 0.35 + 0.65 * tw_s * tw_s;
        float star = (core + (cross_h + cross_v) * 0.6) * star_active * twinkle;
        float sky_mask = smoothstep(-0.2, 0.3, uv.y);
        bg += vec3(1.0, 0.95, 0.85) * star * sky_mask * (1.3 + clamp(trebleZScore, 0.0, 2.5) * 0.8);
    }

    // VJ NEBULA FOG — slow drifting cosmic haze, no per-frame hashing
    {
        float t = time * 0.05 + slowTreble * 0.08;
        vec2 np = uv * 1.3;
        float n1 = sin(np.x * 1.7 + t * 1.3) * sin(np.y * 2.1 - t * 0.9);
        float n2 = sin(np.x * 3.1 - t * 0.7) * sin(np.y * 2.7 + t * 1.1);
        float n3 = sin((np.x + np.y) * 0.9 + t * 0.6);
        float fog = (n1 + n2 * 0.6 + n3 * 0.4) * 0.25 + 0.5;
        fog = smoothstep(0.25, 0.95, fog);
        vec3 nebula_a = vec3(0.35, 0.15, 0.55);
        vec3 nebula_b = vec3(0.10, 0.35, 0.70);
        vec3 nebula = mix(nebula_a, nebula_b, sin(np.x * 0.7 + t) * 0.5 + 0.5);
        // knob_2: nebula fog density (0 = clear, 1 = thick cosmic cloud) — auto-wired when twisted
        float fog_pulse = 1.0 + clamp(slowBassZ, 0.0, 2.0) * 0.35;
        // knob_2 is SATURATION in the bracelet contract, but as a fog gain factor it's harmless.
        bg += nebula * fog * mix(0.04, 0.45, knob_2) * (0.7 + slowMids * 0.4) * fog_pulse;
    }
        // VJ AURORA VEILS — glowing green-teal curtains in dark/wonky phases (low centroid)
    {
        float aurora_on = smoothstep(0.35, 0.10, slowCentroid);
        if (aurora_on > 0.02) {
            float t = time * 0.35;
            float v1 = sin(uv.x * 2.3 + t) * 0.5 + sin(uv.x * 1.1 - t * 0.7) * 0.25;
            float v2 = sin(uv.x * 3.7 - t * 0.6) * 0.35;
            float curtain1 = exp(-pow(uv.y - 0.35 - v1 * 0.25, 2.0) * 14.0);
            float curtain2 = exp(-pow(uv.y - 0.20 - v2 * 0.3, 2.0) * 10.0);
            float intensity = aurora_on * (0.5 + slowBass * 0.6);
            // THEME_SHIFT-aware: rotate aurora curtain hue with the global palette
            float aurora_h1 = fract(0.4 + THEME_SHIFT * 0.5);
            float aurora_h2 = fract(0.55 + THEME_SHIFT * 0.5);
            bg += hsl2rgb(vec3(aurora_h1, 0.7, 0.5)) * curtain1 * intensity * 0.7;
            bg += hsl2rgb(vec3(aurora_h2, 0.85, 0.5)) * curtain2 * intensity * 0.5;
        }
    }
    // VJ ROTOR GEAR — stepped 8-spoke halo behind head, ticks on treble-heavy phases
    {
        float gear_on = clamp((slowCentroid - 0.45) * 2.0, 0.0, 1.0);
        gear_on *= clamp(slowTreble - 0.3, 0.0, 1.0) * 1.8;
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
    bg += rays * vec3(1.0, 0.7, 0.3) * slowIsDrop * 0.6;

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
    // BRACELET-NAVY: tightened smoothstep so hair reaches full opacity faster on the
    // inner edge — eliminates the lighter-brown band where partial-curls blends with
    // the head/face beneath.
    float curls = smoothstep(0.001, -0.001, d_curls);
    float coat  = smoothstep(0.006, -0.006, d_coat_fluff);

    // Rim light — body
    float rim_w = 0.006 + slowIsDrop * 0.012 + SNAP * 0.006;
    float rim = smoothstep(rim_w, 0.0, abs(d));
    float edge_gate = body * (1.0 - body) * 4.0;
    rim *= edge_gate;

    // Rim light — coat (same chrome treatment on the fluffy edge)
    float coat_rim = smoothstep(rim_w, 0.0, abs(d_coat_fluff));
    float coat_edge_gate = coat * (1.0 - coat) * 4.0;
    coat_rim *= coat_edge_gate;

    float chest_glow_d = length(uv - vec2(P.hip * 0.7, -0.02)) * 3.0;
    float chest_glow = exp(-chest_glow_d*chest_glow_d);
    chest_glow *= smoothstep(0.005, -0.005, d_body) * (0.3 + slowPump * 0.7);

    // Eyes
    float ct = cos(P.tilt), st = sin(P.tilt);
    vec2 le_local = vec2(-0.045, 0.02);
    vec2 re_local = vec2( 0.045, 0.02);
    vec2 le = P.head_c + vec2(le_local.x * ct + le_local.y * st, -le_local.x * st + le_local.y * ct);
    vec2 re = P.head_c + vec2(re_local.x * ct + re_local.y * st, -re_local.x * st + re_local.y * ct);

    float eyes = exp(-dot(uv - le, uv - le) * 2500.0) + exp(-dot(uv - re, uv - re) * 2500.0);
    eyes *= (0.25 + drop_beat * 1.8 + SNAP * 0.6 + smoothstep(0.5, 0.85, slowEnergy) * smoothstep(0.4, 0.8, slowCentroid) * 0.9);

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
    float eye_wash = (wash_le + wash_re) * drop_hit * EYE_WASH_STRENGTH;

    // VJ EYE TUNNELS — Rezz-inspired hypnotic concentric rings inside each eye, latched in "blast mode"
    // (drop_hit sustained OR knob_4 cranked >0.8). Tunnels read as receding rings via log-radius.
    float blast_mode = max(drop_hit, smoothstep(0.78, 1.0, knob_4));
    float tunnel = 0.0;
    if (blast_mode > 0.02) {
        // Log-radius gives perspective-tunnel feel: rings get tighter as r increases (depth illusion).
        // Add time drift so rings move INTO the eye (hypnotic / pulling-you-in).
        float lr_le = log(max(r_le, 0.005)) * 8.0;
        float lr_re = log(max(r_re, 0.005)) * 8.0;
        float ring_le = pow(0.5 + 0.5 * sin(lr_le - time * 2.5 + a_le * 0.8), 8.0);
        float ring_re = pow(0.5 + 0.5 * sin(lr_re - time * 2.5 - a_re * 0.8), 8.0);
        // Confine rings to eye region — fall off past r > 0.06
        float eye_falloff_le = smoothstep(0.07, 0.012, r_le);
        float eye_falloff_re = smoothstep(0.07, 0.012, r_re);
        tunnel = ring_le * eye_falloff_le + ring_re * eye_falloff_re;
        tunnel *= blast_mode;
    }

    // ---- COLOR ----
    float hue = mix(HUE_BASE, HUE_DROP, slowIsDrop);
    // BRACELET-NAVY: body (leather) lifted from 0.06..0.14 → 0.10..0.20 so the
    // v-neck visible under the chin reads as navy not abyss.
    vec3 leather = hsl2rgb(vec3(hue, 0.8, mix(0.10, 0.20, slowCentroid)));
    // BRACELET-NAVY: chrome locked to icy-white-blue rim. Slow oscillation, no rainbow prism.
    float chrome_hue = mix(0.58, 0.62, sin(time * 0.5) * 0.5 + 0.5);
    vec3 chrome  = hsl2rgb(vec3(chrome_hue, 0.35, 0.85 + max(trebleZScore, 0.0) * 0.10));
    // BRACELET-NAVY: hair near-black to match the navy bead's solid dark hair.
    vec3 hair    = hsl2rgb(vec3(0.62, 0.4, 0.04));
    // SEED_EYE_BUCKET picks one of 4 eye hues — colorway-specific palette.
    float eye_hue = SEED_EYE_BUCKET < 1.0 ? 0.08      // orange (default)
                  : SEED_EYE_BUCKET < 2.0 ? 0.14      // amber-yellow
                  : SEED_EYE_BUCKET < 3.0 ? 0.99      // red
                  :                          0.78;    // violet
    vec3 hot     = hsl2rgb(vec3(eye_hue, 1.0, 0.6));

    // Coat fill — audio-reactive color. Base is deep blue, but:
    // - Lightness pulses brighter on bass hits
    // - Hue shifts toward electric cyan on drops
    // - Saturation dips slightly on quiet passages (more white/pastel)
    float coat_grad = smoothstep(0.15, -0.4, uv.y);
    float bass_pulse = BASS_PULSE_AMT;
    float drop_color = DROP_COLOR_AMT;
    // BRACELET-NAVY: coat hue locked deep navy. Drop pulls toward slightly brighter navy, never cyan.
    float fur_hue_hi = mix(0.66, 0.62, drop_color * 0.4) + (slowCentroid - 0.5) * 0.02;
    float fur_hue_lo = mix(0.66, 0.62, drop_color * 0.4) + (slowCentroid - 0.5) * 0.02;
    // SEED_COAT_LIGHT (0.08..0.22) anchors lightness — deep storm to medium cobalt.
    float fur_l_hi = SEED_COAT_LIGHT + 0.08 + bass_pulse * 0.10;
    float fur_l_lo = SEED_COAT_LIGHT + bass_pulse * 0.08;
    vec3 fur_hi = hsl2rgb(vec3(fur_hue_hi, clamp(0.95 + THEME_SHIFT * 0.05, 0.0, 1.0), clamp(fur_l_hi, 0.0, 0.95)));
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
    float fur_trigger = slowFurTrigger;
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
        float strand = pow(abs(sin(fibers * PI * (4.0 + slowFluxZ * 1.5))), 3.0);
        // Color the strands: lighter than the base coat, tinted toward
        // cyan/white so they read as light catching individual fur fibers
        // BRACELET-NAVY: strands tint toward slightly-brighter navy
        vec3 strand_col = mix(fur_col * 1.4, hsl2rgb(vec3(0.62, 0.7, 0.35)), 0.25 + strand * 0.25);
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
    // BRACELET-NAVY: skin/body is also navy so the v-neck reads navy under the chin.
    vec3 skin = hsl2rgb(vec3(0.62, 0.65, 0.07));
    // Skin painted only OUTSIDE the hair area — so when hair blends in below at partial
    // opacity, the underlying color is still bg (dark) rather than skin. No more lighter
    // brown band at the hair/face overlap.
    col = mix(col, skin, body * (1.0 - curls));
    // Coat sits OVER the body but UNDER the hair (so curls still fall)
    col = mix(col, fur_col, coat * (1.0 - curls));
    col = mix(col, hair, curls);
    // VJ WARM HEARTH — implements journal hypothesis (iter 39 on -6, iter 51 on -8)
    // Fires on mid-dominant warm-dark-instrumental corner — the music's *identity*
    // for tracks like Late Night Radio's "Odds & Ends" where mids are the character,
    // not a transient signal. Slow amber glow radiating outward from silhouette.
    // Smooth math, no hash, no prev-frame read.
    {
        float warm_gate = smoothstep(0.45, 0.75, slowMids)
                        * smoothstep(0.50, 0.25, slowCentroid)
                        * smoothstep(0.65, 0.25, slowEnergy);
        if (warm_gate > 0.02) {
            // d = signed distance to body silhouette. Negative inside, positive outside.
            // We want a soft glow extending OUTWARD from the silhouette edge.
            float hearth = exp(-max(d, 0.0) * 8.0);
            // Slow breathing — independent low-frequency oscillation so it feels alive
            float breath = 0.85 + 0.15 * sin(time * 0.4) + clamp(slowBassZ, 0.0, 1.5) * 0.25;
            // Amber hue — slight pitchClass wander keeps it musical
            float hearth_hue = fract(0.08 + slowPitch * 0.04);
            vec3 hearth_col = hsl2rgb(vec3(hearth_hue, 0.85, 0.45));
            col += hearth_col * hearth * warm_gate * breath * 0.55;
        }
    }
    // VJ COAT RIBBONS — flowing iridescent horizontal bands drift down the coat (replaced the pinwheel iter 23, user: "I'm bored with the pinwheel").
    // Only visible on the coat. Smooth math (no hash). knob_14 gates intensity.
    if (knob_14 > 0.01) {
        vec2 sc = uv - vec2(P.hip * 0.7, -0.05);
        // Three sine waves at different rates and amplitudes that warp horizontally — produces flowing band shapes
        float wave1 = sin(sc.y * 18.0 - time * 1.4 + sc.x * 4.0 + slowMids * 2.5);
        float wave2 = sin(sc.y * 11.0 + time * 0.9 - sc.x * 2.5 + slowBass * 1.8);
        float wave3 = sin(sc.y * 6.0 - time * 0.6 + sc.x * 6.5);
        float ribbon = (wave1 + wave2 * 0.7 + wave3 * 0.5) / 2.2;
        // Sharpen into thin bright bands
        float bands = pow(0.5 + 0.5 * ribbon, 4.0);
        // Coat-y region only (not at the very edge or top, like before)
        float band_region = smoothstep(0.4, 0.18, length(sc));
        bands *= band_region;
        // Iridescent: hue drifts with vertical position + time + pitch — different bands have different hues
        float ribbon_hue = fract(0.7 + sc.y * 0.8 + time * 0.06 + slowPitch * 0.25);
        vec3 ribbon_col = hsl2rgb(vec3(ribbon_hue, 0.85, 0.55));
        float mids_gain = 0.4 + slowMids * 0.8;
        col += ribbon_col * bands * coat * (1.0 - curls) * mids_gain * knob_14 * 1.2;
    }
    // BRACELET-NAVY: rim masked by hair so the head outline doesn't get a bright halo.
    col += rim * chrome * 1.3 * (1.0 - coat) * (1.0 - curls);
    // VJ SUB RING — expanding cone ring on bass spikes. Iter 25: gated by drop_hit too so
    // it only fires on real drops, not every ambient bass bump (was drowning the figure).
    {
        float bass_hit = clamp(slowBassZ, 0.0, 2.5) * drop_hit;
        if (bass_hit > 0.3) {
            vec2 sub_c = vec2(0.0, -0.15);
            float sd = length(uv - sub_c);
            float ring_speed = 1.2;
            float ring_radius = 0.2 + fract(time * ring_speed) * 0.5;
            float ring_d = sd - ring_radius;
            float ring = exp(-ring_d*ring_d * 400.0);
            float ring_fade = 1.0 - fract(time * ring_speed);
            col += vec3(1.0, 0.3, 0.1) * ring * bass_hit * ring_fade * 0.7;
        }
    }
    // BRACELET-NAVY: HEART PULSE disabled — magenta would clash with the navy colorway.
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
        vec3 drip_col = hsl2rgb(vec3(fract(0.58 + slowPitch * 0.15), 0.85, 0.6));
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
        vec3 pool_col = hsl2rgb(vec3(fract(0.58 + slowPitch * 0.15), 0.75, 0.45));
        vec3 ripple_col = hsl2rgb(vec3(fract(0.58 + slowPitch * 0.15 + 0.08), 0.9, 0.65));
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
    // BRACELET-NAVY: aggressive hair_mask — once curls > 0.5, hair fully occludes.
    // This stops the lighter-brown band on the inner hair edge that came from
    // partial eye-lighting bleeding into the curls transition zone.
    float hair_mask = 1.0 - smoothstep(0.0, 0.5, curls);
    float face_mask = body * hair_mask;
    col = mix(col, col + hot * 0.6, eye_wash * face_mask);
    col += eye_wash * hot * 0.4 * face_mask;
    // EYE TUNNELS composite — bright rings in hot palette, sit on top of base eye glow.
    // EYE TUNNELS color: hue cycles with depth (log-radius), so each ring band is a different color — Rezz-style harsh contrast palette instead of flat warm.
    if (tunnel > 0.001) {
        float tunnel_hue = fract(0.55 + log(max((r_le + r_re) * 0.5, 0.005)) * 0.4 + time * 0.15 + slowPitch * 0.25);
        vec3 tunnel_col = hsl2rgb(vec3(tunnel_hue, 0.9, 0.65));
        // Tunnel brightness scales with energy — permanent presence, but louder on louder music.
        float tunnel_loudness = 0.6 + smoothstep(0.2, 0.8, slowEnergy) * 1.4;
        col += tunnel * tunnel_col * 1.8 * tunnel_loudness;
    }
    vec3 ray_col = mix(hot, vec3(0.4, 0.85, 1.0), smoothstep(0.45, 0.85, slowCentroid));
    // BRACELET-NAVY: godrays emit OVER everything (face + hair). They are the dominant
    // light source on drops — they don't get occluded by the figure.
    col += god_rays * ray_col * GODRAY_INTENSITY;

    // ---- INFINITY MIRROR removed (spinning-tile repetition clashed with spacy ambient bg) ----

    // ---- FEEDBACK ----
    vec2 fb_uv = fragCoord / res;
    fb_uv.x -= P.hip * 0.01;
    fb_uv.y -= 0.002 + pump * 0.003;
    vec3 prev = getLastFrameColor(fb_uv).rgb * 0.75;
    float silhouette = max(body, coat);
    // BRACELET-NAVY: knob_9 controls trail intensity. 0 = crisp (no smear on motion),
    // 1 = heavy smear. feedback_amt is the WEIGHT OF THE PREVIOUS FRAME, so default is small.
    float feedback_amt = mix(mix(0.05, 0.55, knob_9), mix(0.03, 0.25, knob_9), silhouette);
    // VJ GHOST ECHO — bass spikes briefly raise feedback for a coat afterimage (capped low at default)
    feedback_amt = mix(feedback_amt, 0.20, clamp(bassZScore - 0.4, 0.0, 1.0) * 0.5);
    if (beat) feedback_amt *= 0.6;
    if (frame < 30) feedback_amt = 0.0;
    // mix(prev, col, feedback_amt) → feedback_amt is weight of NEW color. Inverted so that
    // small feedback_amt now means CRISP (most weight on new). Camera drift no longer smears.
    col = mix(col, prev, feedback_amt);
    // VJ MERCURY FLOW — REMOVED iter 19 (user: "flannel-like diamond lattice, artifacting" — confirmed same as prior -6 journal flag)


    // BRACELET-NAVY: VJ TIME-ECHO disabled — triple-exposure of previous frames was
    // the actual source of motion blur on energy surges (independent of feedback_amt).
    // VJ BLACK HOLE — silhouette becomes a gravitational lens. Iter 25: gated by drop_hit so
    // it doesn't darken the figure during calm passages (prior lock-in hazard noted in journals).
    {
        float bh_strength = clamp(slowBassZ - 0.3, 0.0, 1.5) * drop_hit;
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
        float pool_on = smoothstep(0.25, 0.05, slowCentroid);
        if (pool_on > 0.02 && uv.y < -0.15) {
            // Reflect uv: below waterline, sample mirrored above + gentle ripple
            float depth = clamp(-uv.y - 0.15, 0.0, 0.6);
            float ripple_x = sin(uv.x * 10.0 + time * 1.2) * 0.006 * (1.0 + slowBass);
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
        float beams_on = clamp((slowCentroid - 0.4) * 2.0, 0.0, 1.0);
        beams_on *= clamp(slowEnergy * 1.5, 0.0, 1.0);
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
        float quake_on = clamp(slowBass - 0.3, 0.0, 1.0) * drop_hit;
        quake_on *= smoothstep(0.5, 0.15, slowCentroid);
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
            vec3 quake_col = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.75, 0.3), slowBass);
            col += quake_col * wavefronts * quake_on * 0.55;
        }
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
        float entropy_sharpen = 0.5 + 0.5 * slowEntropy;
        float bg_mask = 1.0 - silhouette;
        // bass_pump: BG goes deeper-dark on each kick when INKY is engaged. Subtle (cap 0.18) to not crush silhouette.
        float bass_pump = clamp(bassZScore, 0.0, 1.5) * 0.10;
        float dim_amt = clamp(knob_12 * entropy_sharpen + bass_pump * knob_12, 0.0, 1.0) * bg_mask;
        vec3 lab = rgb2oklab(col);
        lab.x *= mix(1.0, 0.35, dim_amt);    // darken L
        lab.yz *= mix(1.0, 0.45, dim_amt);   // mute chroma
        col = oklab2rgb(lab);
    }
    // DREAD VIGNETTE — tightens during build-up fingerprint (high entropy + bright centroid + low bass + rising energy), lifts on drop.
    // Wider gate ranges = much less jumpy (each factor changes slowly, product changes very slowly)
    // Original DREAD = build-up fingerprint (chaos + bright + lowbass + rising)
    // Build-corner trigger: chaos + bright + low bass. Fourth factor takes the MAX of energyZ-rising OR sustained-treble — so chaotic atmospheric passages dread even when energyZ is flat.
    float dread_build = smoothstep(0.55, 1.0, slowEntropy) * smoothstep(0.45, 0.95, slowCentroid) * smoothstep(0.55, 0.05, slowBass) * max(smoothstep(0.0, 0.6, max(slowEnergyZ, 0.0)), smoothstep(0.5, 0.85, slowTreble) * 0.6);
    // MONSTER DREAD = warm-bass corner (mid-dominant + dark + sustained-bass), darkens corners to spotlight the monster
    float dread_monster = smoothstep(0.45, 0.80, slowMids) * smoothstep(0.50, 0.20, slowCentroid) * smoothstep(0.20, 0.50, slowBass) * 0.7;
    float dread = max(dread_build, dread_monster);
    float vig_inner = mix(0.7, 0.58, dread) + slowIsDrop * 0.25;
    float vig_outer = mix(1.4, 1.20, dread) + slowIsDrop * 0.25;
    col *= 1.0 - smoothstep(vig_inner, vig_outer, length(uv * vec2(1.0, 0.85)));

#if DEBUG_OUTLINES
    col *= 0.25;
    float body_outline = smoothstep(0.003, 0.0, abs(d_body));
    float coat_outline = smoothstep(0.003, 0.0, abs(d_coat));
    col += body_outline * vec3(0.0, 1.0, 1.0);
    col += coat_outline * vec3(1.0, 1.0, 0.0);
#endif

    // VJ DARKNESS — knob_8: pull global brightness down. 0 = full color, 1 = near-black silhouette only.
    col *= mix(1.0, 0.12, knob_8);
    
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
