// @fullscreen: true
// @mobile: true
// @tags: btsm, story, iris, rave
// https://visuals.beadfamous.com/?shader=wip/btsm-show/2&wavelet=true&controller=wavelet-ease&controller=btsm-story&controller=btsm-roomcam&controller=btsm-rec&fullscreen=true
// License: CC0
//
//  BTSM-show 2 — THE TIGER'S EYE, with the TIGER-HEAD MASK: a tiger-head mark (an SDF drawn here,
//  not anyone's artwork) reveals the scene on drops and through the POUNCE, and cuts out of it
//  through THE MACHINE.
//  From 1: A story in one iris (forked from redaphid/iris/1, the wavelet iris).
//  The btsm-show controller runs the acts (POWER ON → TIGER'S EYE → NEON HUNT → THE MACHINE →
//  POUNCE → AFTERGLOW → rebirth); the music decides when. This file only paints what the story says.
//  Requires: ?wavelet=true&controller=wavelet-ease&controller=btsm-show
//  knob_5 forces an act (0 = let the music drive). Every other dial is baked in below: the phone in
//  the crowd has no hands free.
//
//  Phone cuts vs iris/1: 12 petals (was 15), 4 plasma steps (was 5), the deep sub-layer only when diving.

// ── STORY (from controllers/btsm-show.js) ───────────────────────────────────────────────
uniform float bt_open;    // eyelid 0 shut .. 1 wide
uniform float bt_stripe;  // tiger stripes
uniform float bt_neon;    // two-tone neon split
uniform float bt_visor;   // helmet scanlines
uniform float bt_machine; // aperture pupil + LED ring
uniform float bt_fire;    // embers, hot tunnel
uniform float bt_dive;    // zoom into the tunnel
uniform float bt_dark;    // dimming
uniform float bt_gaze;    // the hunt
uniform float bt_hueA;    // palette hue A (oklch rad, unwrapped)
uniform float bt_hueB;    // palette hue B
uniform float bt_kick;    // eased kick
uniform float bt_pounce;  // 1 at the pounce, fades over ~6 s
uniform float bt_logo;    // tiger-head mask reveals the scene
uniform float bt_logoCut; // tiger-head mark cuts out of the scene

// ── BAKED DIALS (iris/1's good reactive preset, then bent by the story) ──────────────────
#define K1  (0.30 + 0.55 * bt_dive)          // zoom
#define K2  0.2                              // spin base
#define K3  0.66                             // facet size
#define K4  0.55                             // ripple
#define K5  (bt_gaze * 0.6)                  // gaze travel
#define K6  1.0
#define K7  0.1
#define K8  1.0
#define K9  0.7
#define K10 0.6
#define K11 0.6
#define K12 0.6
#define K13 0.6
#define K14 0.4
#define K15 (0.4 + 0.7 * bt_fire)            // tunnel rush
#define K16 (0.3 + 0.4 * bt_fire)            // tunnel swirl
#define K17 (0.35 + 0.45 * bt_fire)          // feedback strength
#define K18 0.7
#define K19 0.37
#define K20 0.1
#define K21 1.0
#define K22 0.4
#define K23 0.55                             // pupil
#define K24 0.5
#define K25 0.5
#define K26 0.8
#define K27 1.0
#define K28 (0.08 + 0.85 * bt_fire)          // ember tips
#define K29 0.0
#define K30 0.35
#define K31 0.35                             // wet catchlight
#define K32 0.6
#define K33 0.27
#define K34 0.4
#define K35 (0.3 + 0.6 * bt_machine + 0.4 * bt_pounce) // LED rim
#define K36 0.5
#define K37 (0.8 * bt_fire)
#define K38 (0.3 + 0.4 * bt_neon)
#define K39 (0.6 * bt_neon)
#define K40 0.2
#define K41 0.6

const float baseSize = 0.75;
const float baseOffc = 1.05;
const float width = 0.0125;
const int rep = 12;

#define PHI   (.5*(1.+sqrt(5.)))
#define PI    3.141592654
#define TAU   (2.0*PI)
#define TTIME (TAU*iTime)

// === DRIVEN BY OUR WAVELET + SPECTRAL FEATURES (no dodeca-bloom controller) ===
// This variant feeds the iris directly from the wavelet-ease controller + FFT spectral
// features instead of dodeca-bloom. The monotonic *_phase accumulators the controller used
// (shaders can't accumulate) are replaced with iTime-based phases, which are monotonic by
// construction. The *_env LEVELS map to our smooth spring-eased wavelet/spectral signals.
//   Run: ?shader=claude/wip/iris/wavelet&wavelet=true&controller=wavelet-ease&fullscreen=true
//
// Our feature uniforms (from wavelet-ease controller, + FFT spectral auto-declared):
uniform float waveletBassSpring; // smooth deep-bass level
uniform float waveletBand2Spring; // low-mid (vocal/instrument body)
uniform float waveletBand3Spring; // mid
uniform float waveletBand5Spring; // treble/air
uniform float waveletCentroidSpring; // wavelet brightness
uniform float energySpring; // loudness
uniform float wubDepth; // dubstep wobble intensity
uniform float melodyFlow; // flowing melody/pitch contour
uniform float wavelet_bassHit; // sharp kick/drop trigger — drives the zoom punch
uniform float waveletBassZScore; // self-calibrating bass spike — kick zoom (works at any gain)
// spectralCrestSmooth, spectralRoughnessSmooth, spectralEntropyNormalized,
// spectralFluxZScore are FFT features — auto-declared by the wrapper.

// MOTION phases — monotonic from iTime (the controller did this in JS; iTime is monotonic).
// Speed modulated by audio LEVELS so motion quickens with intensity, K2 = base speed.
// Slowed way down — was spinning too fast. Rates are monotonic (always forward); audio
// gently modulates SPEED via a small +term, never the angle (so no rotate-back).
// quietGate (0 in quiet, 1 when loud) multiplies the AUDIO offsets so quiet-noise can't
// drive fast spin / hue flashing — at low energy these fall back to their gentle base rate.
// STRICTLY MONOTONIC: audio modulates the RATE (inside the iTime multiplier), never adds to
// the angle — so these only ever move FORWARD, faster on louder/bassier audio, never back.
// SPIN SPEED is now fully knob-controlled: K2 sets base spin (0 = nearly still), K41
// sets how much the BASS speeds it up. Base rate cut way down — at K2=0 it barely drifts.
// PHASES come from the controller as MONOTONIC ACCUMULATORS (phase += rate*dt). This avoids
// the iTime*rate ACCELERATION bug: with iTime*rate, any change in rate jumps the angle by
// iTime*Δrate, and that jump grows as iTime grows → the spin speeds up over time. Accumulated
// phases never do that — the bass-speedup is baked into the accumulator's RATE in the
// controller, so here we only scale by the STATIC knob (a constant factor can't accelerate).
// PER-DEVICE SEEDS: index.js gives every phone 4 persistent random seeds (seed..seed4), so the same
// NFC tag looks different on each phone. A ?seed= in the URL pins them. The preset keeps its
// character: hue shifts up to +-70deg, shape +-8%, and spin direction flips on seed4.
#define SEED_HUE     ((seed - 0.5) * 0.35)   // small: the story owns the palette
#define SEED_SPIN    (seed4 < 0.5 ? -1.0 : 1.0)
#define SEED_SIZE    (1.0 + (seed2 - 0.5) * 0.16)
#define SEED_SPREAD  (1.0 + (seed3 - 0.5) * 0.16)
#define spin_angle   (spinPhase * K2 * 2.0 * SEED_SPIN)
#define morph_phase  (morphPhase)
#define flow_phase   (flowPhase)
#define hue_phase    (huePhase)

// ════════════════════════════════════════════════════════════════════════════════════════
//  LIVE MODULATION KNOBS — dial each audio effect's DEPTH (0 = off, 1 = full). Map these to
//  MIDI or set in the URL. Defaults below give the current look; turn any to 0 to disable it.
//    K2  = SPIN base speed       (0 = nearly still)        ← slow the spin here
//    K41 = how much BASS speeds the spin
//    K9 = MELODY → hue amount
//    K10 = SKEW → petal lean (shape shear)
//    K11 = KURTOSIS → focus/diffuse
//    K12 = SPREAD → ring spacing
//    K13 = ROLLOFF → outer reach
//    K6 = energy/band level reactivity (size/depth breathing)
//    K14 = TILT → hue sub-lean
//    K15 = TUNNEL zoom speed (feedback push — a big part of apparent SPEED)
//    K16 = TUNNEL swirl speed (feedback rotation — the OTHER fast-spin source)
// Each knob is a 0→1 depth: 0 = that effect OFF, 1 = full. The preset URL sets good starting
// values; turn any knob down live to calm that effect, up to intensify it. Direct + simple.
#define MOD_SPIN_AUDIO  (K41)
#define MOD_HUE         (K9)
#define MOD_SKEW        (K10)
#define MOD_KURT        (K11)
#define MOD_SPREAD      (K12)
#define MOD_REACH       (K13)
#define MOD_LEVEL       (K6)
#define MOD_TILT        (K14)

// LEVELS — map our smooth wavelet/spectral features onto iris's reactive envelopes.
#define bass_env     (waveletBassSpring)                  // core thickness / bass reactivity
#define mids_env     (waveletBand2Spring)                 // arms — vocal/instrument body
#define treble_env   (waveletBand5Spring)                 // tips — horn air / sibilance
#define energy_env   (energySpring)                       // overall edge glow / line weight
// entropy_env was spectralEntropyNormalized — raw & JITTERY (jumped 0.17/frame, 20x the others)
// and it drives IRIDESCENCE, so it made the shimmer SHIVER. Use smooth tonalStrength instead
// (also "tonal vs noisy", but eased) so iridescence breathes smoothly.
#define entropy_env  (clamp(1.0 - tonalStrength, 0.0, 1.0)) // low tonal = high "entropy" (noisy), smooth
#define centroid_env (waveletCentroidSpring)              // brightness
#define bass_pump    (clamp(wubDepth + waveletBassSpring * 0.5, 0.0, 1.0)) // FAST punch + wub
// drop_glow & pitch_pulse SMOOTHED (not raw z-scores) so the iris breathes, doesn't strobe:
#define drop_glow    (clamp(energySpring * 0.5 + spectralCrestSmooth * 0.4 + K7, 0.0, 1.0))
#define pitch_pulse  (clamp(spectralCrestSmooth * 0.6 + tonalStrength * 0.4, 0.0, 1.0))

// ── MANY-FEATURE MODULATION ──────────────────────────────────────────────────────────────
// Spread reactivity across the WHOLE iris: each shape/color constant is a knob BASE plus a
// gentle audio offset from a DIFFERENT smooth feature, so every aspect breathes independently
// with its own part of the music. Kept small (additive offsets) so it modulates, never strobes.
uniform float tonalStrength; // how melodic vs noisy (from wavelet-ease)
uniform float waveletBand4Spring; // high-mid
uniform float waveletBand1Spring; // low-bass
uniform float spectralCrestSmooth; // smoothed spectral crest (was jittery raw)
uniform float spectralRoughnessSmooth; // smoothed spectral roughness (was jittery raw)
uniform float spectralEntropySmooth; // smoothed spectral entropy (was jittery raw)
uniform float quietGate; // 0 in quiet → 1 loud; gates audio offsets (no quiet-noise flashing)
uniform float spinPhase; // monotonic spin accumulator (rate*dt — no iTime*rate acceleration)
uniform float morphPhase; // monotonic morph accumulator
uniform float flowPhase; // monotonic flow accumulator
uniform float huePhase; // monotonic hue accumulator
// NEW fractal-complexity dimensions — measured lively AND smooth on melodic audio (jit<0.06):
uniform float spectralSkewNormalized; // spectral tilt/asymmetry → petal lean
uniform float spectralKurtosisNormalized; // peakedness → focus vs diffuse petals
uniform float spectralSpreadNormalized; // spectral width → ring spread
uniform float spectralRolloffNormalized; // high-freq cutoff → outer reach
// waveletTilt (bass↔treble lean) + waveletBand1 (sub layer) auto-declare.

// === Knobs ===
// K1 ZOOM: 0=zoomed-out flat, 1=plunged deep into the fractal tunnel.
// Compounds detail on the way in (more ripple density + sub-layer + deeper twist).
// Every constant below = knob BASE + a gentle offset from a DISTINCT feature, so the iris
// reacts across its whole structure to many parts of the music at once (not one flashy thing).
// ENVIRONMENT-ROBUST: the audio offsets below are tuned to ~half their old amount so the
// full-range direct-in signal produces the same gentle motion the quiet mic did. The
// spring features already ride the self-calibrating Normalized variants (so they sit ~0-1
// on both mic AND direct-in), so reactivity is consistent across environments — these
// gains just set how much that 0-1 swing moves the geometry.
// ── COHERENT MAPPING: SIMILAR AUDIO FEATURES → SIMILAR FRACTAL FEATURES ──────────────────
// Three families, each driving one coherent aspect of the iris:
//   PITCH family  (melody, centroid)  → COLOR + angular position (pitch is circular = hue wheel)
//   LEVEL family  (bass/mids/treble/energy) → SIZE / DEPTH / THICKNESS (more energy = bigger/bolder)
//   TEXTURE family (flux/crest/roughness/wub) → DETAIL / SPARKLE / EDGE (sharp sound = sharp detail)
// This keeps related sounds moving related parts together, instead of one feature scattered
// across unrelated aspects.

#define ZOOM_K      (K1)
// ZOOM ← LEVEL (loudness) × RING_REACH (rolloff sets outer reach — defined just below).
#define ZOOM        ((0.35 + ZOOM_K * 2.65 + energySpring * 0.2) * RING_REACH)
#define ZOOM_DEEP   (ZOOM_K * ZOOM_K)

// PITCH FAMILY → COLOR. melody + brightness set the palette + SUB_LEAN (bass↔treble tilt);
// GATED by loudness so quiet noise can't flash the hue (offset fades to 0 when quiet).
// Like iris/7, MASTER_HUE is primarily the K20 palette rotation. Audio only GENTLY tints it
// (small coefficients) so the color stays inside iris/7's tuned Oklab journey instead of swinging
// into harsh RGB primaries (the "cheap" look). melodyFlow gives a subtle melodic drift, no more.
#define MASTER_HUE  (K20 * 6.28318 + (melodyFlow - 0.5) * 0.5 * MOD_HUE * quietGate + SUB_LEAN)

// LEVEL FAMILY → SIZE / DEPTH / THICKNESS. Band energies set how BIG/BOLD/DEEP, by region.
#define LINE_THICK  (width * (5.0 + energy_env * 5.0) * (0.4 + K26 * 1.6))            // loudness = line weight
#define size  (baseSize * SEED_SIZE * mix(0.55, 1.10, K3) * (1.0 + waveletBand2Spring * 0.18 * MOD_LEVEL))   // mid energy = facet size
#define offc  (baseOffc * SEED_SPREAD * mix(0.70, 1.45, K27) * (1.0 + waveletBand5Spring * 0.15 * MOD_LEVEL))   // treble energy = arm spread
#define DEPTH (mix(0.18, 0.50, K18) + waveletBassSpring * 0.14 * MOD_LEVEL)                       // bass energy = core depth

// TEXTURE FAMILY → DETAIL / SPARKLE / EDGE. Transients/grit set fine structure (below + IRIDESCENCE/EDGE_GLOW).
// SHAPE FAMILY (NEW): spectral SPREAD/ROLLOFF → ring spacing & outer reach (how wide the spectrum = how far the structure spreads).
#define RIPPLE_FREQ (10.0 + K4 * 16.0 + ZOOM_DEEP * 32.0 + waveletBand4Spring * 8.0 + spectralRoughnessSmooth * 6.0 + (spectralSpreadNormalized - 0.5) * 8.0 * MOD_SPREAD * quietGate) // spread = ring spacing
#define RING_REACH  (1.0 + (spectralRolloffNormalized - 0.5) * 0.18 * MOD_REACH * quietGate)  // rolloff = how far the iris reaches outward
#define SUB_LEAN    ((waveletTiltNormalized - 0.5) * 0.25 * MOD_TILT * quietGate)            // bass↔treble lean tints the hue
#define TWIST (K19 * 3.14159 + ZOOM_DEEP * 1.6)  // STATIC twist (knob only) — NO audio, so the petals never rock back. Audio drives SHAPE, not this rotation.
#define BASS_REACT (0.8 + K8 * 1.4)

// TEXTURE FAMILY → SHIMMER / SPARKLE (continued). Grit & articulation drive the fine glints.
#define IRIDESCENCE (0.7 + 0.6 * entropy_env + spectralRoughnessSmooth * 0.3) // grit adds shimmer
#define EDGE_GLOW   (0.9 + 0.4 * energy_env + spectralCrestSmooth * 0.4)       // articulation glints the edges

// PITCH FAMILY → COLOR (continued). Brightness/crest set the core & corona hues.
#define CORE_HUE   (0.6 + waveletCentroidSpring * 0.8 * quietGate)
#define CORONA_HUE (4.2 - spectralCrestSmooth * 0.6 * quietGate)

const vec3 plnormal = normalize(vec3(1, 1, -1));
const vec3 n1 = normalize(vec3(-PHI, PHI - 1.0, 1.0));
const vec3 n2 = normalize(vec3(1.0, -PHI, PHI + 1.0));
const vec3 n3 = normalize(vec3(0.0, 0.0, -1.0));

float pmin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float dodec(in vec3 z) {
    vec3 p = z;
    float t;
    z = abs(z);
    t = dot(z, n1);
    if (t > 0.0) {
        z -= 2.0 * t * n1;
    }
    t = dot(z, n2);
    if (t > 0.0) {
        z -= 2.0 * t * n2;
    }
    z = abs(z);
    t = dot(z, n1);
    if (t > 0.0) {
        z -= 2.0 * t * n1;
    }
    t = dot(z, n2);
    if (t > 0.0) {
        z -= 2.0 * t * n2;
    }
    z = abs(z);

    float dmin = dot(z - vec3(size, 0., 0.), plnormal);
    // stable ripple frequency; PHASE flows forward via flow_phase (no crawl/snap)
    dmin = abs(dmin) - LINE_THICK * (0.55 + 0.45 * sin(RIPPLE_FREQ * length(p) - 0.5 * p.y + flow_phase));
    return dmin;
}

void rot(inout vec2 p, float a) {
    float c = cos(a);
    float s = sin(a);
    p = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
}

float df(vec2 p) {
    float d = 100000.0;
    float off = DEPTH + 0.22 * sin(morph_phase) + bass_pump * BASS_REACT * 0.06; // bass blooms the core depth
    // iter51 DMT PHASE 1 — PETAL BREATH: each petal slot gets a tiny independent rotational
    // wobble so the zigzag rim "breathes" / "flowers" rather than sitting still. Reads as
    // chrysanthemum geometry slowly opening/closing — classic DMT-aesthetic move.
    // Amplitude tiny (~0.05 rad ≈ 3°), phase from morph_phase + per-petal offset (golden-ratio
    // step to avoid resonance), so each petal moves independently.
    // NEW dimensions (subtle, quietGate-protected so they don't blow up in quiet).
    // IMPORTANT: skew does NOT rotate the petals (that made them rock BACK when skew slid down).
    // Instead SKEW stretches the petal SHAPE asymmetrically — a lean you can see, but no spin-back.
    // KURTOSIS → FOCUS vs DIFFUSE: pulls petals inward (focused star) or pushes out (open flower).
    float petalFocus = 1.0 + (spectralKurtosisNormalized - 0.5) * 0.22 * MOD_KURT * quietGate;
    float skewStretch = (spectralSkewNormalized - 0.5) * 0.18 * MOD_SKEW * quietGate; // asymmetric SHAPE, not rotation
    for (int i = 0; i < rep; ++i) {
        vec2 ip = p;
        float petalI = float(i);
        float petalBreath = 0.05 * sin(morph_phase * 0.7 + petalI * 2.39996); // golden-angle phase (a slow oscillation — intentional)
        rot(ip, petalI * TAU / float(rep) + TWIST + petalBreath); // only static knob TWIST + the breath; NO audio rotation
        ip -= vec2(offc * size * petalFocus, 0.0); // KURTOSIS focuses/diffuses
        ip.y += ip.x * skewStretch; // SKEW shears the petal shape (leans, never spins back)
        vec2 cp = ip;
        rot(ip, spin_angle); // the ONLY continuous rotation — monotonic
        float dd = dodec(vec3(ip, off * size));
        float cd = length(cp - vec2(0.2 * sin(morph_phase * 0.7), 0.0)) - 0.125 * size;
        cd = abs(cd) - width * 0.5;
        d = pmin(d, dd, 0.05);
        d = pmin(d, cd, 0.025);
    }
    return d;
}

vec3 postProcess(vec3 col, vec2 q, vec2 p) {
    // iter79 PLASMA-SOFT post: gentler gamma + softer contrast curve.
    // Was pow(.75) + 60/40 smoothstep contrast — too crisp/clamped. Plasma uses
    // multiplicative emit accumulation that's naturally softer.
    col = pow(clamp(col, 0.0, 1.0), vec3(0.82)); // was 0.75, now closer to linear
    col = col * 0.75 + 0.25 * col * col * (3.0 - 2.0 * col); // contrast push reduced 60/40 → 75/25
    col = mix(col, vec3(dot(col, vec3(0.33))), -0.32); // saturation push reduced -0.4 → -0.32
    const float r = 1.5;
    float d = max(r - length(p), 0.0) / r;
    // K33 (iter47): vignette strength — user pinned at 1.0, gesture says "darken edges more".
    col *= vec3(1.0 - mix(0.05, 0.55, K33) * exp(-200.0 * d * d)); // edge vignette
    return col;
}


// ── TIGER-HEAD MARK (2D SDF, drawn here). Front-facing, angular: skull + jaw, flared cheek ruffs,
// ears, then slanted eyes, nose, forehead and cheek stripes cut out. p: y up, head ~0.9 tall.
float tgTri(vec2 p, vec2 a, vec2 b, vec2 c) {
    vec2 e0 = b - a, e1 = c - b, e2 = a - c;
    vec2 v0 = p - a, v1 = p - b, v2 = p - c;
    vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
    vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
    vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
    float s = sign(e0.x * e2.y - e0.y * e2.x);
    vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
                     vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
                     vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
    return -sqrt(d.x) * sign(d.y);
}
float tgBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float tgSmin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
vec2 tgRot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float tigerHead(vec2 p) {
    vec2 m = vec2(abs(p.x), p.y);                                  // mirror
    float skull = tgBox(p - vec2(0.0, 0.10), vec2(0.24, 0.17)) - 0.08;
    float jaw   = min(tgTri(m, vec2(0.0, 0.08), vec2(0.32, -0.02), vec2(0.0, -0.36)), tgBox(p - vec2(0.0, -0.24), vec2(0.10, 0.07)) - 0.04);
    float ruff  = tgTri(m, vec2(0.26, 0.12), vec2(0.50, -0.16), vec2(0.16, -0.28));
    float ear   = tgTri(m, vec2(0.13, 0.24), vec2(0.31, 0.40), vec2(0.33, 0.17));
    float d = tgSmin(tgSmin(skull, jaw, 0.05), min(ruff, ear), 0.03);
    // cut-outs
    vec2 ep = tgRot(m - vec2(0.13, 0.04), -0.35);             // inner corners low: the glare
    float eye = length(ep / vec2(0.095, 0.03)) - 1.0; eye *= 0.03;
    float earIn = tgTri(m, vec2(0.18, 0.25), vec2(0.29, 0.35), vec2(0.30, 0.21));
    float nose  = tgTri(m, vec2(0.0, -0.08), vec2(0.075, -0.08), vec2(0.0, -0.16));
    float brow  = tgBox(p - vec2(0.0, 0.23), vec2(0.016, 0.08));
    float slash = min(tgBox(tgRot(m - vec2(0.075, 0.22), 0.35), vec2(0.014, 0.07)), tgBox(tgRot(m - vec2(0.16, 0.19), 0.7), vec2(0.012, 0.05)));
    float cheek1 = tgBox(tgRot(m - vec2(0.31, -0.05), -0.35), vec2(0.075, 0.012));
    float cheek2 = tgBox(tgRot(m - vec2(0.29, -0.12), -0.15), vec2(0.06, 0.011));
    float mouth = min(tgBox(m - vec2(0.0, -0.21), vec2(0.008, 0.05)), tgBox(tgRot(m - vec2(0.05, -0.27), -0.5), vec2(0.055, 0.009)));
    float cuts = min(min(min(eye, earIn), min(nose, brow)), min(min(slash, cheek1), min(cheek2, mouth)));
    return max(d, -cuts);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 q = fragCoord.xy / iResolution.xy;
    // === GAZE (K24 X, K25 Y, K5 strength) ===
    // Rebound to the knobs the user is actively turning. Bipolar XY: 0.5 = centred.
    // Strength=0 → eye looks forward (identical to pre-gaze). The whole eye shifts toward
    // (gx, gy); pupil/ruff shift FURTHER (parallax) so the eye reads as a 3D ball turning.
    // Old k17/k18 swallow the displaced DEPTH and LINE_THICK so nothing is lost.
    float gx = (K24 - 0.5) * 2.0;
    float gy = (K25 - 0.5) * 2.0;
    float GAZE_STR = K5 * 0.50; // 0..0.50 max travel in normalized screen
    // MICRO-SACCADE — real eyes drift even when fixated. Tiny sinusoid via monotonic phases
    // with incommensurate freqs so the pattern never loops. Gated by GAZE_STR so it vanishes
    // when gaze is off.
    // iter53: K32 master scales saccade amplitude — user pinned at ~0.69, wants more eye life.
    vec2 saccade = vec2(
            sin(flow_phase * 0.83 + morph_phase * 0.21),
            sin(flow_phase * 0.71 + morph_phase * 0.37)
        ) * GAZE_STR * 0.08 * mix(0.4, 2.2, K32); // ~8% baseline, scaled 0.4..2.2x by k53
    vec2 gazeV = vec2(gx, gy) * GAZE_STR + saccade;
    vec2 q2 = q - gazeV * 0.25; // recentre screen-space lookup for rr
    vec2 p = 2.0 * (q - 0.5 - gazeV * 0.5); // shift fractal space (whole eye turns)
    p.x *= iResolution.x / iResolution.y;
    // KICK = ZOOM (not a color flash). The kick punches the camera IN, then it springs back.
    // Uses the smooth bass_pump (no one-frame strobe) + a touch of the sharp hit for snap.
    // SLIGHT zoom on the WAVELET BEAT. waveletBassZScore is the self-calibrating bass-spike —
    // it fires on the beat at ANY input gain (mic OR direct-in), so the pulse is consistent
    // across environments. Kept slight (max ~8% push-in) + a little raw hit/pump when present.
    float waveletBeat = clamp(max(waveletBassZScore, 0.0), 0.0, 1.0); // the beat, self-calibrating
    float kickZoom = clamp(waveletBeat * 0.07
                + bass_pump * BASS_REACT * 0.05
                + clamp(wavelet_bassHit, 0.0, 1.0) * 0.04 + bt_pounce * 0.06, 0.0, 0.16);
    p *= ZOOM * (1.0 - kickZoom); // beat pushes the camera slightly in
    float d = df(p);
    // ZOOM-DEEP SUB-LAYER — compound nested fractal: a second pass at half scale, rotated,
    // blended in by ZOOM_DEEP. As K1 climbs, more recursion levels accumulate.
    float deepW = smoothstep(0.12, 0.35, ZOOM_DEEP); // phone: the second df() pass only while diving
    if (deepW > 0.001) {
        vec2 ps = p * 0.5;
        rot(ps, 0.61 + spin_angle * 0.5); // counter-spin so sublayer doesn't lock to mainlayer
        float d2 = df(ps);
        d = mix(d, pmin(d, d2 - 0.005, 0.04 + 0.06 * ZOOM_DEEP) - ZOOM_DEEP * 0.003, deepW);
    }

    // iter79 PLASMA-SOFT EDGES: widen the edge anti-alias and modulate with roughness.
    // Plasma's signature is glowing softness, not sharp lines. Was 0.0025 (razor); now
    // 0.0065 baseline + roughness expands it further on dissonant passages.
    float fuzzy = 0.0065 + 0.012 * spectralRoughnessSmooth;
    float edges = smoothstep(fuzzy, -fuzzy, d);
    vec3 rgb = 0.5 + 0.5 * vec3(sin(TAU * vec3(50.0, 49.0, 48.0) * (d - 0.050) + flow_phase * 0.6));
    float bands = pow(clamp(dot(rgb, vec3(0.34)), 0.0, 1.0), 8.0);
    float falloff = 1.0 - tanh(0.05 + abs(8.0 * d));
    float wave = sin(TAU / 4.0 * (-length(p) - 0.5 * p.y) + morph_phase * 0.8);
    float fwave = 0.5 + 0.5 * sign(wave) * pow(abs(wave), 0.75);

    // structure: falloff drives it to 0 away from the lines -> the void is BLACK.
    float structure = (EDGE_GLOW * edges + IRIDESCENCE * bands) * falloff;
    structure *= mix(1.0, fwave, 0.22); // radial wave SHADES the structure; never lights the void

    // feature FAMILY -> fractal REGION: bass=core (pumped), mids=arms, treble=tips
    // rr uses q2 (gaze-shifted) so iris zones translate WITH the eye.
    float rr = length((q2 - 0.5) * vec2(iResolution.x / iResolution.y, 1.0));
    // PARALLAX pupil radius — pupil/ruff sample point shifts FURTHER toward gaze than iris.
    // This is the "ball turning" trick: deeper anatomy slides more, like a real eyeball.
    float pupilParallax = 0.35; // 0=flat slide, 1=fully detached pupil
    vec2 pupilQ = (q - 0.5 - gazeV * (0.5 + pupilParallax));
    pupilQ *= vec2(iResolution.x / iResolution.y, 1.0);
    float parallaxR = length(pupilQ); // radius from PARALLAXED centre
    float coreW = smoothstep(0.34, 0.0, rr);
    float tipW = smoothstep(0.22, 0.62, rr);
    float armW = clamp(1.0 - coreW - tipW, 0.0, 1.0);
    float bassDrive = clamp(bass_env + bass_pump * BASS_REACT, 0.0, 1.6);
    float regionGlow = bassDrive * coreW + mids_env * armW + treble_env * tipW;

    // EVERYTHING multiplies the structure -> void is ALWAYS 0 -> ZERO background activity.
    // drops + pitch brighten ONLY where structure already exists.
    // GENTLER global brightness response — drop_glow/pitch_pulse ride crest, which spikes on
    // each flute note; at the old 0.9/0.6 gains that flashed the whole iris. Halved so it lifts softly.
    float intensity = clamp(structure * (0.55 + 0.9 * regionGlow) * (1.0 + drop_glow * 0.4 + pitch_pulse * 0.25), 0.0, 1.0);

    // === iter19 IQ-STYLE OKLAB PALETTE (rewrite, no multiplier cascade) ===
    // All previous L *= and C *= mods were stacking past saturation -> persistent washout.
    // Now: anatomy + audio + knobs build a single SCALAR `t` (palette traversal parameter)
    // and a SHADE float (0..1, dark anatomy regions). One oklch2rgb at the end. The palette
    // function gives L+C+hue together, bounded by design — no need for post-clamps.
    float irisR = rr;
    float fiber = d * mix(10.0, 46.0, K22);

    // SHADE — anatomical darkness amount (additive 0..1, applied as L scale at the end).
    // No L cascade: gather all dark-region weights into one number, multiply L once.
    float aa = atan(p.y, p.x);
    float limbal = smoothstep(0.40, 0.56, irisR);
    float collR = 0.20 + 0.02 * sin(aa * float(rep));
    float collarette = smoothstep(0.045, 0.0, abs(irisR - collR));
    float pitAng = pow(0.5 + 0.5 * cos(aa * 12.0), 8.0);
    float pitRad = smoothstep(0.07, 0.0, abs(irisR - 0.27));
    float crypts = pitAng * pitRad;
    float furrowZone = smoothstep(0.30, 0.40, irisR) * smoothstep(0.56, 0.46, irisR);
    float furrows = 0.5 + 0.5 * sin(irisR * 150.0);
    float ruffR = 0.075 + 0.012 * sin(aa * float(rep) * 2.0);
    float ruff = smoothstep(0.028, 0.0, abs(parallaxR - ruffR));
    // THE MACHINE: the round pupil becomes a six-blade aperture that snaps shut on each kick
    float pupilRad = K23 * 0.16 * (1.0 + 0.6 * bt_machine) * (1.0 - bass_pump * BASS_REACT * 0.18 - 0.35 * bt_kick * bt_machine);
    float pang = atan(pupilQ.y, pupilQ.x) + spin_angle * 0.5;
    float hexR = parallaxR * cos(mod(pang, PI / 3.0) - PI / 6.0) / cos(PI / 6.0);
    float pupilR = mix(parallaxR, hexR, bt_machine);
    float pupil = (1.0 - smoothstep(pupilRad * 0.6, pupilRad, pupilR)) * step(0.001, pupilRad);
    float ledRing = smoothstep(0.010, 0.0, abs(pupilR - pupilRad * 1.3)) * step(0.5, fract(pang * 18.0 / TAU));

    // BRIGHT — anatomical bright amount (additive 0..1). Single L lift, no compounding.
    float petalBand = smoothstep(0.18, 0.32, irisR) * smoothstep(0.46, 0.32, irisR);
    float dropFlareBand = smoothstep(0.38, 0.50, irisR) * smoothstep(0.62, 0.50, irisR);

    // iter51 DMT PHASE 1 — CRYPT BLINK: on entropy spikes, a fraction of the dark crypt
    // pits invert into bright "winks" — DMT visuals famously have "eyes everywhere"; this
    // makes the iris's anatomical crypts read as a ring of opening eyes when entropy rises.
    // Animated via flow_phase so different crypts blink at different times.
    // cryptWink ∈ [-1, 0]: -1 means crypt fully bright (invert), 0 means crypt fully dark.
    float cryptWink = -entropy_env * smoothstep(0.4, 0.85, 0.5 + 0.5 * sin(aa * 12.0 + flow_phase * 1.7));
    // dark contributions (clamp the SUM, not multiply each)
    float darkSum =
        0.55 * limbal
            + (0.70 + cryptWink) * crypts // crypts can flip from dark→bright on entropy peaks
            + 0.60 * ruff
            + 0.85 * pupil
            - 0.50 * collarette // negative = bright lift
            - 0.30 * (furrows - 0.5) * furrowZone
            - 0.30 * clamp(energy_env * 0.35 + drop_glow, 0.0, 1.0) * dropFlareBand
            - 0.22 * mids_env * petalBand
            - 0.12 * (1.0 - clamp(centroid_env * 1.6, 0.0, 1.0)) * bass_pump * BASS_REACT;
    float shade = clamp(0.5 - 0.5 * darkSum, 0.05, 1.0); // 0=darkest, 1=brightest; bounded

    // PLASMA GATE — sub-bass-only "lurking monster" detection from plasma-event-horizon iter22.
    // iter33: thresholds relaxed for movie audio (was bass HIGH + mids LOW + centroid LOW —
    // music-tuned). Now fires more broadly so movie score swells can land.
    float monsterBass = clamp(bass_env, 0.0, 1.0)
            * smoothstep(0.75, 0.3, mids_env)
            * smoothstep(0.55, 0.1, centroid_env);
    // PLASMA TREBLE_SHIMMER gate — opposite corner from monsterBass. Fires on bright, chaotic,
    // bass-light passages. iter33: threshold relaxed for movie audio (mics see less treble
    // than tab-share music; loosen bass-low requirement too).
    float trebleShimmer = treble_env
            * smoothstep(0.5, 0.05, bass_env)
            * smoothstep(0.3, 0.7, entropy_env);
    // MOVIE_FLUX gate (iter33) — defining feature of film audio is constant timbral motion
    // (dialogue → music → silence → score → foley). spectralFluxZScore spikes on every cut/
    // line/sound effect. This gate fires brief bursts on every flux event and is independent
    // of the bass↔treble axis, so it's reactive on movies where other gates rarely fire.
    float fluxPulse = clamp(spectralFluxZScore, 0.0, 1.0);

    // t — palette traversal parameter (where in the colour journey we are).
    // Built from: SDF (fractal coordinate) + radius (anatomy) + hue_phase (slow time) + audio.
    // Audio adds to t (palette region shift) instead of multiplying L (which washes out).
    float t = 0.05 * fiber
            + 0.55 * irisR
            + 0.20 * hue_phase / TAU // monotonic palette drift
            // (removed `+ (K20 - 0.5)` — that shoved the palette zone off iris/7's tuned
            //  warm-gold↔green↔teal↔violet journey into harsh zones. K20 rotates the FINAL
            //  hue via MASTER_HUE instead, like iris/7 — keeps the refined palette intact.)
            // iter63 OF THE TREES PREP — HAUNTED SHIMMER: amplitude quadratic in entropy.
            // Calm passages (entropy_env<0.5) keep the iter19 amount; eerie/chaotic passages
            // (Ghoul-type tracks at entropy_env>0.7) get up to 2x the iris-fiber hue jitter.
            + (0.10 + 0.12 * entropy_env) * sin(TAU * fiber + flow_phase * 0.5) * entropy_env
            // iter63 OF THE TREES PREP — CENTROID-TINTED EMBER (port from dodeca iter65):
            // dark/bassy material pulls ember harder toward red-orange; bright material lets
            // it land softer (more yellow). Same total ember energy, different palette zone.
            + 0.18 * K28 * tipW * (0.4 + 0.6 * treble_env) * (1.0 - 0.45 * centroid_env)
            + 0.12 * limbal // limbal shifts hue toward blue
            - 0.06 * crypts
            + 0.08 * (melodyFlow - 0.5) // MELODY (smooth) shifts palette zone — not the kick
            // PLASMA MIX-IN (iter31): on sub-bass passages, pull t toward the orange→blue
            // gradient zone of the plasma series. CORE_HUE 0.6 rad / CORONA 4.2 rad map into
            // t-space at roughly t=0.10 (orange) ↔ t=0.67 (blue-violet). monsterBass biases
            // t toward 0.10 in the core, toward 0.67 at the limbal — same radial transition
            // the plasma event-horizon used (hot core, cool corona).
            + 0.25 * monsterBass * (irisR < 0.32 ? -0.4 : 0.5)
            // MOVIE FLUX TWINKLE (iter33): every timbral shift (dialogue, foley, cut) nudges
            // the palette zone briefly. Reads as a hue twinkle on every audio event — ideal
            // for movie soundtracks where flux is the constant signal.
            + 0.12 * fluxPulse
            // iter51 DMT PHASE 1 — JEWEL-ENCRUSTED ANGULAR SHIMMER: per-petal hue offset around
            // the iris ring so adjacent kaleido slices shimmer with slightly different colors.
            // 15-fold angular freq matches the kaleido rep count; flow_phase drift so the
            // jewels rotate slowly around the iris. Amplitude small so anatomy stays intact.
            // iter53: K40 master scales jewel amplitude 0..2.2x — 0=anatomy-clean, max=full DMT.
            + 0.06 * mix(0.0, 2.2, K40) * sin(aa * float(rep) + flow_phase * 0.35)
            // iter53 DMT PHASE 2 — ember palette extension into the outer halo, gated by K37.
            // User pinned k39 at ~0.83 — pushes a treble-modulated ember halo around the iris
            // beyond the fractal tips. Adds a glowing ember corona on bright passages.
            + 0.10 * K28 * smoothstep(0.40, 0.60, irisR) * mix(0.0, 1.6, K37) * (0.5 + 0.5 * treble_env);
    t = fract(t); // wrap into [0,1] for the palette function

    // iq palette: oklab(L, a, b) procedural. Three cosines with offsets give 3 channels.
    // L tuned by SHADE (single multiplication), a/b drive chroma+hue via Oklab geometry.
    // Coefficients chosen to give a warm-gold ↔ green ↔ teal ↔ violet journey,
    // bounded by [0,1] L without need for post-clamps.
    // iter20 brightness tune: baseL ceiling pushed 0.62→0.85, dropFloor lift adds glow on drops.
    // iter21 calm breath: inverse-gated to low energy; baseL gently breathes on quiet pads.
    float dropLift = clamp(energy_env * 0.35 + drop_glow, 0.0, 1.0);
    float calm = 1.0 - clamp(energy_env * 2.2, 0.0, 1.0);
    float breath = calm * 0.10 * sin(morph_phase * 1.5);
    // iter63 OF THE TREES PREP — SUB-THROB (port from dodeca iter72): the whole iris
    // throbs with the low end on dark+bassy passages only. centroid-gated so it's silent
    // on bright sections. Reads in L (mono-safe), small coefficient (0.10) so it doesn't
    // strobe. Perfect for Muscaria-type dark grooves (bass 0.5, centroid 0.08).
    float subThrob = (1.0 - clamp(centroid_env * 1.6, 0.0, 1.0)) * bass_pump * BASS_REACT * 0.10;
    float baseL = 0.85 * shade * (0.45 + 0.55 * intensity) * (1.0 + 0.18 * dropLift + breath + subThrob);
    baseL = min(baseL, 0.95); // hard ceiling, single point of failure
    // TIGER STRIPES: dark bands that curl round the stroma like fur, slowly drifting
    float stripeWarp = sin(irisR * 9.0 + aa * 2.0 + flow_phase * 0.12) * 1.3 + sin(aa * 5.0 - irisR * 4.0) * 0.6;
    float stripeF = sin(aa * 8.0 + stripeWarp);
    float stripeMask = smoothstep(0.35, 0.8, stripeF) * smoothstep(0.08, 0.16, irisR) * smoothstep(0.62, 0.50, irisR);
    baseL *= 1.0 - 0.72 * bt_stripe * stripeMask;
    // STORY PALETTE: swing between the act's two hues; NEON splits them into hard two-tone bands
    float swing = 0.5 + 0.5 * cos(TAU * t);
    float split = smoothstep(0.42, 0.58, fract(t * 2.0));
    float hh = mix(mix(bt_hueA, bt_hueB, swing), mix(bt_hueA, bt_hueB, split), bt_neon);
    float C0 = 0.17 * (1.0 + 0.35 * bt_neon + 0.2 * bt_fire);
    float ax = C0 * cos(hh);
    float ay = C0 * sin(hh);
    // PLASMA RADIATION WAVES (iter31, from plasma-event-horizon iter19b lesson):
    // Slow concentric outgoing waves modulating CHROMA (not L — preserves single-L discipline).
    // Phase advances on iTime ONLY (audio in amplitude not phase — prevents strobing).
    // Wave amplitude scales with bass_env baseline + drop_glow event punctuation, gated by
    // monsterBass so the radiation only appears on sub-bass-corner passages where it reads
    // as gravitational waves rippling out from a singularity. Adds a baseline floor so the
    // waves are visible even on calm passages within the gate.
    // K36 (iter47): radiation amplitude master — user pinned at 1.0, gesture says "more radiation".
    float radiationLoudness = (0.15 + 0.45 * bass_env + 0.40 * drop_glow) * mix(0.4, 1.6, K36);
    float radiation = sin(irisR * 7.0 - iTime * 0.45 * TAU); // phase: iTime only
    float radiationGate = clamp(monsterBass * 1.4, 0.0, 1.0); // visible only in plasma corner
    // PLASMA TREBLE SPARKLE (iter32): high spatial-frequency chroma shimmer, fires only on
    // bright/airy/chaotic passages (treble-shimmer gate). Phase advances on iTime + a fast
    // angular component, so the sparkle scintillates without strobing on audio (per iter19b).
    float sparkle = sin(irisR * 60.0 + aa * 8.0 + iTime * 2.3);
    // Mix in audio/knob chroma scale on a/b (NOT L) — keeps L bounded, lets chroma swing.
    // K38 (iter47): outer-halo chroma boost — user pinned at 1.0. Adds chroma swing in
    // the limbal+outer band (irisR > 0.4), independent of audio. Together with K21 (base
    // chroma) this gives users a 2D chroma control: k4 for inner, k44 for outer.
    float outerHaloBand = smoothstep(0.40, 0.60, irisR);
    // iter53 DMT PHASE 2 — MOIRÉ SWIRL: radial+angular interference for the shimmering
    // jewel-lattice quality of DMT visuals. Phase advances on flow_phase (no audio in phase
    // per iter19b lesson); amplitude scaled by K39. 0=anatomy-clean baseline, max=full
    // moiré shimmer woven through chroma. Acts on chroma only — L stays bounded.
    float moireSwirl = cos(irisR * 24.0 - aa * 7.0 + flow_phase * 0.9);
    float chromaScale = mix(0.65, 1.30, K21)
            * (1.0 + 0.45 * dropLift * dropFlareBand
                + 0.35 * radiation * radiationLoudness * radiationGate
                + 0.25 * sparkle * trebleShimmer
                + 0.55 * outerHaloBand * mix(-0.4, 1.0, K38)
                + 0.30 * moireSwirl * mix(0.0, 1.0, K39));
    ax *= chromaScale;
    ay *= chromaScale;

    // iter65 PEACH/PLASMA PALETTE MIX (port from magic-peach / plasma-event-horizon).
    // CORE_HUE 0.6 rad (orange-yellow hot inner) ↔ CORONA_HUE 4.2 rad (deep blue-violet outer)
    // is the "peach plasma" gradient from the magic-peach shader (iter8 of the plasma series).
    // Blend radially: irisR=0 pulls toward CORE, irisR>0.5 pulls toward CORONA.
    // K29 (PEACH_MIX): 0 = pure iris iq palette, 1 = full peach plasma palette.
    // K30 (PEACH_CORE_ROT): rotates the core hue so user can sweep peach→pink→coral→red.
    // CORE_HUE 0.6 + (K30-0.5)*2.5 spans roughly 0.0..1.85 rad — yellow→orange→pink→coral.
    float peachCoreHue = CORE_HUE + (K30 - 0.5) * 2.5;
    float peachHueBlend = smoothstep(0.0, 0.50, irisR); // 0 at center → 1 at limbal
    float peachHue = mix(peachCoreHue, CORONA_HUE, peachHueBlend);
    // Plasma chroma is ~0.18 baseline; scale by the iris's chromaScale so audio/knob dynamics carry over.
    float peachC = 0.18 * (0.7 + 0.6 * chromaScale * 0.5);
    float pax = peachC * cos(peachHue);
    float pay = peachC * sin(peachHue);
    float peachMix = K29; // 0..1 master ramp
    ax = mix(ax, pax, peachMix);
    ay = mix(ay, pay, peachMix);

    // Oklab -> Oklch (L, C, hue)
    float C = sqrt(ax * ax + ay * ay);
    float hue = atan(ay, ax) + SEED_HUE; // per-device hue rotation
    if (hue < 0.0) hue += TAU;
    float L = baseL;

    vec3 col = oklch2rgb(vec3(L, C, hue));

    // iter67 PHOTON-RING RIM (port from magic-peach iter14 plasma rim lighting).
    // Bright narrow gaussian bell at the limbal radius — reads as a "photon sphere" /
    // accretion-disk edge glow. Hue locked to CORONA (deep blue-violet) to give the rim
    // its plasma identity, with K30 PEACH_CORE_ROT also rotating it so the rim tracks
    // the peach palette story. Bass-drop pulsed (like magic-peach iter6 HORIZON_POWER).
    // K34 → RIM_RADIUS (where the ring sits, 0.30..0.55), K35 → RIM_INTENSITY.
    float rimR = mix(0.30, 0.55, K34);
    // iter79 PLASMA-SOFT RIM: rim is now WIDE+SOFT (was tight gauss). Width modulated
    // by centroid — dark music = wider/glowier, bright music = tighter. Magic-peach's
    // photonRing uses width=6 but in unit-r coords. We re-tune to ~3.0 baseline + a
    // big secondary halo so the rim BLOOMS not knife-edges.
    float rimWidth = 3.0 + 1.5 * (1.0 - spectralCentroidNormalized);
    float rimGauss = exp(-pow((irisR - rimR) * rimWidth, 2.0));
    // Soft outer halo bleeds into the void — adds 30% more glow with a much wider gaussian.
    float rimHalo = exp(-pow((irisR - rimR) * (rimWidth * 0.35), 2.0)) * 0.4;
    // iter79 wire more audio: roughness adds rim "fuzz", flux pulses on transients.
    float rimPulse = 0.55
            + max(bassZScore, 0.0) * 0.5
            + dropLift * 0.4
            + clamp(spectralFluxZScore, 0.0, 1.0) * 0.35
            + spectralRoughnessSmooth * 0.25;
    float rimAmp = mix(0.0, 0.55, K35) * rimPulse;
    float rimHue = mix(bt_hueB, bt_hueA + 3.14159, bt_machine) + (melodyFlow - 0.5) * 0.3; // SMOOTH melody tints rim (was raw pitchClassNormalized — flashed in quiet)
    vec3 rimColor = oklch2rgb(vec3(0.78, 0.18, rimHue));
    col += oklch2rgb(vec3(0.76, 0.2, bt_hueB + 1.0)) * ledRing * bt_machine * (0.6 + 0.9 * bt_kick); // aperture LEDs
    col += rimColor * (rimGauss + rimHalo) * rimAmp;

    col = postProcess(col, q, p);

    // === iter76 PLASMA TENDRILS — port plasma.frag's nested-sin fold field ===
    // Replaces iter75 polar-line tentacles. Plasma's signature look comes from a 3D
    // nested-sin fold `sin(q.x + sin(q.z + sin(q.y)))` raymarched with multiplicative+
    // additive emission accumulation. We evaluate that field ONLY outside the limbal
    // boundary, so the iris stays anatomical and the void fills with plasma tendrils.
    // 15 audio features still wire in — each tentacle "slot" rotates the fold field by
    // its own angle and feeds its assigned feature into FRACTAL_DENSITY/WAVE_STRENGTH
    // for that slot. Cool-bias emission `vec3(0.1, 0.3, 0.4) + vec3(5, 2.5, 3) * f`
    // copied from plasma.frag for the signature blue-tendril-with-warm-glints look.
    {
        vec2 pq = (q - 0.5) * vec2(iResolution.x / iResolution.y, 1.0) * 2.0; // [-aspect..aspect, -1..1]
        float pr = length(pq);
        if (pr > 0.64) { // start tendrils at iris limbal boundary
            // Pick which "tentacle slot" this pixel belongs to by angle (15 angular slots,
            // each slot has its own audio feature driving the plasma fold parameters)
            float pa = atan(pq.y, pq.x);
            float slotF = (pa + PI) / TAU * 15.0; // 0..15
            int slot = int(floor(mod(slotF, 15.0)));
            float audioL;
            if (slot == 0) audioL = bassNormalized;
            else if (slot == 1) audioL = trebleNormalized;
            else if (slot == 2) audioL = midsNormalized;
            else if (slot == 3) audioL = clamp(spectralFluxZScore * 0.5 + 0.5, 0.0, 1.0);
            else if (slot == 4) audioL = spectralEntropyNormalized;
            else if (slot == 5) audioL = spectralCentroidNormalized;
            else if (slot == 6) audioL = pitchClassNormalized;
            else if (slot == 7) audioL = spectralRoughnessSmooth;
            else if (slot == 8) audioL = spectralSpreadNormalized;
            else if (slot == 9) audioL = spectralKurtosisNormalized;
            else if (slot == 10) audioL = clamp(spectralSkewZScore * 0.5 + 0.5, 0.0, 1.0);
            else if (slot == 11) audioL = spectralCrestSmooth;
            else if (slot == 12) audioL = spectralRolloffNormalized;
            else if (slot == 13) audioL = clamp(energyZScore * 0.5 + 0.5, 0.0, 1.0);
            else audioL = clamp(bassZScore * 0.5 + 0.5, 0.0, 1.0);

            // Plasma fold parameters — globals modulated by audio + per-slot offset.
            // Plasma's nested-sin in 3D: we cheaply 2D-ify by evaluating at a few z offsets.
            float density = 1.5 + 1.8 * spectralCentroidNormalized; // centroid → packing
            float waveAmp = 0.4 + 0.5 * spectralEntropyNormalized; // entropy → fold amplitude
            float twistAng = flow_phase * 0.20 + float(slot) * 0.83; // each slot rotates differently
            float bassPump = 0.10 * bass_env; // bass thickens the field
            float t2 = iTime + flow_phase * 0.3;

            // 5-step plasma raymarch in 3D from a "camera" at +Z=5 looking at pixel xy.
            vec3 col3 = vec3(0.0);
            float depth = 2.5;
            for (int i = 0; i < 4; ++i) {
                vec3 pp = vec3(0.0, 0.0, 5.0) + normalize(vec3(pq, -1.0)) * depth;
                // rotate by per-slot twist
                float ca = cos(twistAng), sa = sin(twistAng);
                pp.xz = mat2(ca, -sa, sa, ca) * pp.xz;
                pp.xy = mat2(ca, -sa, sa, ca) * pp.xy;
                vec3 qq = pp * density + t2;
                // plasma's signature nested-sin fold + log envelope + bass pump
                float rz = length(pp + vec3(sin(t2 * 0.7))) * log(length(pp) + 1.4)
                        + sin(qq.x + sin(qq.z + sin(qq.y))) * waveAmp
                        - 1.0 + bassPump;
                // emissive accumulation (plasma's "*l + smoothstep(2.5,0,rz)*0.7*l" pattern)
                float f = clamp((rz - 0.05) * 0.5, -0.1, 1.0);
                vec3 emit = vec3(0.10, 0.30, 0.40) + vec3(5.0, 2.5, 3.0) * f;
                col3 = col3 * emit * 0.18 + smoothstep(2.5, 0.0, rz) * 0.12 * emit;
                depth += min(rz, 1.0);
            }

            // gate the tendrils so they only appear OUTSIDE the iris and FADE out at frame edges
            // iter79 PLASMA-SOFT tendril mask: was 0.64..0.80 (hard cutoff at limbal).
            // Now 0.52..0.95 — tendrils BLEED softly into the iris rim and fade more
            // gradually into the void. Plasma is hazy, not edged.
            float outsideMask = smoothstep(0.52, 0.95, pr);
            float voidFade = smoothstep(2.0, 0.7, pr); // 1 mid-frame, 0 at corners
            // audio modulates global brightness, then per-slot audio adds emphasis
            float emit = (0.35 + 0.55 * audioL) * outsideMask * voidFade;
            // tendril hue rides the peach palette (mostly CORONA blue-violet, peach core warming closer in)
            // — multiply col3 (which is already blue-bias) by a peach-tinted lift on transients
            // SMOOTH driver for this GLOBAL background tint (was raw spectralFluxZScore — it spiked
            // on every cymbal and flashed the whole void peach for a frame). Use smooth energy +
            // treble so it still LIFTS on bright/loud sections, but eases instead of strobing.
            // (The local rim/catchlight/feedback terms keep their raw snappy flux — reactivity stays.)
            vec3 warmLift = oklch2rgb(vec3(0.75, 0.14, bt_hueB + float(slot) * 0.08)) * clamp(energySpring * 0.4 + waveletBand5Spring * 0.3, 0.0, 1.0) * 0.3;
            vec3 tcol = mix(col3, dot(col3, vec3(0.333)) * oklch2rgb(vec3(0.75, 0.16, bt_hueA)) * 2.2, 0.75);
            col += tcol * emit + warmLift * outsideMask * voidFade;
        }
    }

    // === TUNNEL-COMING-AT-YOU feedback (K17 strength) ===
    // Sample the prior frame INWARD of current pixel (zoomF<1) -> prior content scales OUT each
    // frame = the tunnel rushes toward the viewer. ZOOM_DEEP makes the rush stronger as you push in.
    // Bass deepens it further. K17 = strength (0 = pure iris, no feedback).
    vec2 CEN = vec2(0.5);
    // Tunnel rush velocity: bass kicks shove forward, sustained drops ACCELERATE the rush
    // (iter8 swap — drop_glow drives the held-drop "we're falling into it" feel without a new layer)
    // iter79 add flux + roughness to the tunnel-rush velocity. Timbral motion and
    // dissonance deepen the tunnel — feels like the eye "reacts" to texture changes.
    // FEEDBACK TUNNEL motion — this is the dominant apparent SPEED (the prior frame zooming +
    // swirling every frame at 60fps), NOT the geometry phases. K15 = tunnel zoom speed,
    // K16 = tunnel swirl speed. Both were way too fast; scaled down + knob-controlled.
    float rush = (0.008
            + ZOOM_DEEP * 0.020
            + bass_pump * BASS_REACT * 0.012
            + drop_glow * 0.015
            + clamp(spectralFluxZScore, 0.0, 1.0) * 0.012
            + spectralRoughnessSmooth * 0.010) * K15;
    float zoomF = 1.0 - rush; // <1 = prior frame zooms outward
    float mrot = (0.004 + ZOOM_DEEP * 0.012 + drop_glow * 0.010) * K16; // tunnel swirl (was 0.015 base — far too fast)
    vec2 ruv = q - CEN;
    ruv = mat2(cos(mrot), -sin(mrot), sin(mrot), cos(mrot)) * ruv;
    ruv = ruv * zoomF + CEN;
    vec3 mirror = getLastFrameColor(ruv).rgb * 0.97; // decay (white-out safety, iter70 lesson)
    float fg = smoothstep(0.05, 0.18, dot(col, vec3(0.33))); // 1 = iris, 0 = void
    float MIRROR = K17 * (0.30 + ZOOM_DEEP * 0.35); // K17 strength; pushes harder on deep zoom
    col = mix(col + mirror * MIRROR, col, fg * (1.0 - ZOOM_DEEP * 0.5)); // on deep zoom, mirror also bleeds into iris

    // CATCHLIGHT (iter16 — moved AFTER mirror so it survives feedback wash).
    // Tiny bright specular dot positioned upper-left of pupil toward gaze. Real-eye cue.
    // Pure RGB add (not L mod), tight ~1.5% radius, gated by K31 (its own master) and by
    // pupil proximity so it never shows on the void. DECOUPLED from K5: gaze (K5) and
    // catchlight reactivity (K31) are now independent — moving the eye no longer dims the
    // glint, and the glint can stay live with the eye centered. Saccade-tracking via gazeV.
    vec2 catchCentre = q - 0.5 - gazeV * 0.30 + vec2(-0.05, 0.07);
    catchCentre *= vec2(iResolution.x / iResolution.y, 1.0);
    float catchD = length(catchCentre);
    // proximity to iris (rr) so catchlight only appears on the eye, never out in the void
    float onEye = smoothstep(0.45, 0.30, rr);
    // Bass kicks BOOST the catchlight — a wet eye reflecting stage strobes glints on each hit.
    // Reads as the eye "reacting" without anything moving. iter33: ALSO pulses on flux events
    // (dialogue / foley / cuts) so movie audio drives a visible eye reaction even when bass
    // isn't kicking. The two terms cover music + movie audio independently.
    // iter79 add spectralCrestSmooth (peakiness) — spiky audio = sharper glint.
    float catchPulse = 1.0
            + bass_pump * BASS_REACT * 0.6
            + clamp(spectralFluxZScore, 0.0, 1.0) * 0.8
            + spectralCrestSmooth * 0.45;
    // K31 = catchlight intensity master AND its on/off gate (0 = off, 1 = 1.8x). No longer
    // multiplied by K5 — the catchlight is fully independent of where the eye is looking.
    float catchlight = (1.0 - smoothstep(0.008, 0.022, catchD)) * onEye * catchPulse * K31 * 1.8;
    col += vec3(0.85, 0.88, 0.95) * catchlight; // bright cool-white specular

    // POUNCE: the limbus flares on the drop
    col += oklch2rgb(vec3(0.8, 0.2, bt_hueB)) * bt_pounce * exp(-(rr - 0.5) * (rr - 0.5) * 36.0) * 0.5;

    // VISOR: helmet scanlines and a sweep bar while it boots / hunts
    float scan = 0.5 + 0.5 * sin(fragCoord.y * 1.6);
    float bar = exp(-(fract(q.y - iTime * 0.12) - 0.5) * (fract(q.y - iTime * 0.12) - 0.5) * 324.0);
    col *= 1.0 - bt_visor * 0.35 * scan;
    col += oklch2rgb(vec3(0.7, 0.12, bt_hueB)) * bar * bt_visor * 0.18;

    col *= 1.0 - 0.65 * bt_dark;

    // EYELIDS: an almond opening over the whole frame; striped dark fur outside it, an LED lid line
    vec2 e = (q - 0.5) * vec2(iResolution.x / iResolution.y, 1.0);
    float lidY = bt_open * 0.62 * sqrt(max(0.0, 1.0 - (e.x * e.x / 0.64)));
    float inside = smoothstep(0.012, -0.012, abs(e.y) - lidY);
    float furStripe = smoothstep(0.3, 0.9, sin(e.x * 14.0 + sin(e.y * 9.0 + e.x * 3.0) * 1.8 + abs(e.y) * 6.0));
    vec3 fur = oklch2rgb(vec3(0.08 + 0.07 * furStripe, 0.04, bt_hueA));
    float lidEdge = smoothstep(0.02, 0.0, abs(abs(e.y) - lidY)) * step(0.005, lidY);
    fur += oklch2rgb(vec3(0.7, 0.15, bt_hueB)) * lidEdge * 0.6;
    float lidAmt = 1.0 - smoothstep(0.9, 1.0, bt_open);
    col = mix(col, mix(fur, col, inside), lidAmt);

    // TIGER-HEAD MASK: REVEAL (the scene only inside the head, neon edge, dark fur outside) on drops
    // and the POUNCE; CUT (the head as a dark neon-edged silhouette over the eye) through THE MACHINE.
    float logoAmt = max(bt_logo, bt_logoCut);
    if (logoAmt > 0.002) {
        vec2 lp = e / (0.82 * (1.0 + 0.05 * bt_kick + 0.03 * sin(iTime * 0.7)));
        float td = tigerHead(lp);
        float px = 1.5 / iResolution.y;
        float inHead = smoothstep(px, -px, td);
        vec3 edgeC = oklch2rgb(vec3(0.82, 0.2, bt_hueB));
        float edge = exp(-abs(td) * 90.0) + 0.35 * exp(-abs(td) * 18.0);
        // REVEAL
        vec3 outside = col * 0.06 + oklch2rgb(vec3(0.06, 0.03, bt_hueA));
        vec3 rev = mix(outside, col * (1.0 + 0.25 * bt_kick), inHead) + edgeC * edge * (0.8 + 0.8 * bt_kick);
        col = mix(col, rev, bt_logo);
        // CUT
        vec3 cut = mix(col, col * 0.08 + oklch2rgb(vec3(0.08, 0.04, bt_hueA)), inHead) + oklch2rgb(vec3(0.8, 0.2, bt_hueA + 2.0)) * edge * 0.7;
        col = mix(col, cut, bt_logoCut * (1.0 - bt_logo));
    }

    fragColor = vec4(col, 1.0);
}
