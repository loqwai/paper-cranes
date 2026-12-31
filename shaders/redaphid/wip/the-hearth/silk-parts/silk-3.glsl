// @fullscreen: true
// @mobile: true
// @tags: hearth, mosaic, fire, silk, shadow
// @name: hearth silk 3
// Shadow dancers: two dancers by the fire and their giant shadows, saffron and lapis, on a palace wall.
#define DANCERS 2
#define SILKS 1
#define COLUMNS 48
#define SLACK_SCALE 0.4
//= common night dancer silk

const float FLOOR = -0.78;
uniform vec4 hs_set;    // size of the dancers, how far out each lamp stands, 1 on a lone wide screen
#define S hs_set.x


// How much of a lamp a dancer hides at this point of the wall; edges soften with height, as real ones do.
float shadowOf(vec2 p, int who, float grow, float soft) {
    vec4 box = hs_box[who];
    if (abs(p.x - box.x) > box.z + soft || abs(p.y - box.y) > box.w + soft) return 0.0;
    float d = min(bodyDist(p, who, S), skirtAt(p, who, S).x);
    return smoothstep(soft, -soft * 0.6, d);
}

// A tall window between the two shadows: winter outside, the fire's warmth inside. Wide screens only.
vec4 window(vec2 p, float light) {
    vec2 q = p - vec2(0.0, -0.20);
    float open = ogee(q, 0.30, 0.99);
    if (open > 0.06) return vec4(0);
    vec2 m = p - vec2(0.045, 0.40);
    vec3 col = mix(vec3(0.07, 0.17, 0.36), LAPIS * 0.4, smoothstep(-0.1, 0.8, p.y)) + 0.6 * stars(p);
    col += vec3(0.16, 0.24, 0.36) * exp(-length(m) * 4.0);
    col = mix(col, MOON * (0.84 + 0.18 * fbm(m * 7.0 + 4.0)), inside(length(m) - 0.135));
    float far = -0.02 + 0.030 * sin(p.x * 9.0 + 1.0) + max(dome(abs(p.x + 0.07) - 0.0, 0.085, 0.14), 0.0);
    col = mix(col, vec3(0.045, 0.075, 0.17), inside(p.y - far));
    col = mix(col, vec3(0.62, 0.74, 0.90), inside(max(p.y - far, far - 0.016 - p.y)));
    col += vec3(0.80, 0.88, 0.96) * (0.7 * snow(p, 0.0) + 0.5 * snow(p * 1.3 + 3.1, 0.5));
    float rim = smoothstep(-0.13, 0.0, open);
    col = mix(col, vec3(0.62, 0.79, 0.93), 0.55 * rim * rim * (0.35 + 0.65 * noise(p * 34.0)));
    float bars = min(abs(p.x), abs(p.y - 0.10));
    col = mix(vec3(0.10, 0.045, 0.03), col, smoothstep(0.008, 0.008 + px * 1.5, bars));
    vec3 frame = mix(vec3(0.16, 0.06, 0.03), GOLD * 0.75, smoothstep(0.012, 0.006, abs(open - 0.030))) * (0.55 + 0.9 * light);
    col = mix(col, frame, inside(-open));
    return vec4(col, inside(open - 0.045));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float t = hs_time;
    float warmth = 0.85 + 0.35 * hs_swell;

    // The wall: plaster, a carved star lattice and a tiled frieze, all lit from the fire at its foot.
    vec2 toFire = p - vec2(0.0, -0.62);
    float reach = length(toFire * vec2(mix(0.95, 0.60, hs_set.w), 0.62));
    float light = exp(-reach * 1.05) * (0.97 + 0.05 * sin(t * 1.3) + 0.03 * sin(t * 2.1 + 1.0));
    vec3 wall = mix(vec3(0.20, 0.035, 0.02), vec3(1.0, 0.60, 0.22), sqrt(light)) * (0.42 + 1.0 * light);
    vec2 k = fract(p / 0.155 + vec2(0.5, 0.0)) - 0.5;
    float star = star8(k, 0.27);
    float groove = smoothstep(0.035, 0.0, abs(star)) + 0.6 * smoothstep(0.03, 0.0, abs(star8(k, 0.12)));
    float shine = smoothstep(0.035, 0.0, abs(star8(k - vec2(0.0, 0.022), 0.27)));
    wall *= 1.0 - 0.20 * groove + 0.13 * shine;
    wall *= (0.90 + 0.22 * fbm(p * 7.0)) * mix(1.0, 1.45, hs_set.w);

    // The shadows: each dancer has a lamp of her own, so the two colours cross.
    vec2 sway = vec2(0.010 * sin(t * 0.9), 0.006 * sin(t * 1.2));
    vec2 lampA = vec2(-hs_set.y, -0.90) + sway, lampB = vec2(hs_set.z, -0.90) - sway;
    float A = mix(2.55, 2.15, hs_set.w), B = mix(2.10, 1.95, hs_set.w);
    float high = smoothstep(-0.8, 0.8, p.y);
    vec2 a = lampA + (p - lampA) / A, b = lampB + (p - lampB) / B;
    vec2 sh = vec2(0.0);
    for (int i = 0; i < 2; i++) sh[i] = shadowOf(i == 0 ? a : b, i, i == 0 ? A : B, i == 0 ? mix(0.0015, 0.0075, high) : mix(0.002, 0.012, high));
    float shA = sh.x, shB = sh.y;
    Silk thrown = silkAt(a, 0, vec3(1.0, 0.45, 0.12), vec3(0.10, 0.55, 0.60));
    wall *= mix(vec3(1.0), thrown.frontPass * 0.65 + thrown.frontGlow * 0.45, 0.95);
    wall *= mix(vec3(1.0), vec3(0.34, 0.10, 0.07), shB * 0.92);
    wall = mix(wall, wall * vec3(0.07, 0.15, 0.40) + vec3(0.008, 0.034, 0.105), shA * 0.95);
    vec3 col = wall * warmth;

    // Frieze.
    float fr = abs(p.y - 0.90);
    if (fr < 0.055) {
        vec2 g = fract(vec2(p.x, p.y - 0.90) / 0.11 + 0.5) - 0.5;
        float s8 = star8(g, 0.27);
        vec3 tile = mix(vec3(0.03, 0.07, 0.22), vec3(0.04, 0.25, 0.28), inside(s8 * 0.11)) * (0.5 + light);
        tile += GOLD * 0.5 * smoothstep(0.05, 0.02, abs(s8));
        col = mix(col, tile * (1.0 - 0.6 * shA) * thrown.frontPass, 0.92);
    }
    col = mix(col, GOLD * 0.55, smoothstep(0.006, 0.003, abs(fr - 0.057)));

    if (hs_set.w > 0.5) {
        vec4 pane = window(p, light);
        col = mix(col, pane.rgb * mix(vec3(1.0), warmth * vec3(1.0), 0.4), pane.a);
    }

    // Floor and the fire.
    if (p.y < FLOOR) {
        float depth = 0.14 / (FLOOR + 0.14 - p.y);
        vec2 g = vec2(p.x * depth * 6.0, depth * 8.0);
        vec2 c = abs(fract(g) - 0.5);
        float line = smoothstep(0.43, 0.48, max(c.x, c.y));
        float near = exp(-length(vec2(p.x * 1.4, (FLOOR - p.y) * 2.5)) * 2.4);
        col = (vec3(0.05, 0.03, 0.05) + vec3(0.95, 0.40, 0.10) * near * (0.75 - 0.35 * line)) * warmth;
    }
    vec2 f = p - vec2(0.0, FLOOR - 0.045);
    float fire = flame(f, mix(0.155, 0.20, hs_set.w), mix(0.42, 0.50, hs_set.w));
    col += vec3(0.80, 0.30, 0.06) * exp(-length(f - vec2(0.0, 0.10)) * 7.0) * 0.8 * warmth;
    col = col * (1.0 - 0.9 * smoothstep(0.05, 0.5, fire)) + fireColor(fire) * 1.15 * warmth;
    float bowl = max(length(f * vec2(1.0, 1.9) - vec2(0.0, 0.0)) - 0.105, f.y);
    col = mix(col, vec3(0.05, 0.025, 0.03) + GOLD * 0.7 * smoothstep(-0.008, 0.0, bowl), inside(bowl));

    // The dancers themselves.
    Dress dress = Dress(vec3(0.030, 0.020, 0.040), vec3(0.035, 0.10, 0.24), vec3(0.05, 0.13, 0.30), vec3(0.020, 0.030, 0.095), vec3(0.03, 0.09, 0.16), vec3(0.85, 0.32, 0.07),
        vec3(0.45, 0.18, 0.04), GOLD, GOLD, 0.0, 1.0);
    for (int i = 0; i < 2; i++) {
        if (i == 1) {
            dress.cloth = vec3(0.10, 0.025, 0.02);
            dress.pleat = vec3(0.18, 0.05, 0.02);
        }
        vec4 her = dancer(p, i, S, dress);
        col = mix(col, her.rgb, her.a);
    }
    Silk silk = silkAt(p, 0, vec3(1.0, 0.50, 0.12), vec3(0.05, 0.52, 0.54));
    col = col * silk.frontPass + silk.frontGlow;

    col += (EMBER + GOLD) * embers(p) * smoothstep(0.9, 0.1, length(toFire)) * (0.6 + 0.6 * hs_spark);
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
