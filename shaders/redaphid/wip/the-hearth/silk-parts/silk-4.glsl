// @fullscreen: true
// @mobile: true
// @tags: hearth, mosaic, fire, silk, garden
// @name: hearth silk 4
// The garden from above: three dancers whirl around the great fire, their ribbons looping behind them.
#define SILKS 3
#define COLUMNS 40
#define SLACK_SCALE 0.25
//= common night silk above

uniform vec4 hs_above[3];  // each dancer: x, y, turn, arm's reach

vec3 garden(vec2 p, float light) {
    float r = length(p), a = atan(p.y, p.x);
    // Field of eight-point stars.
    vec2 g = fract(p / 0.16 + 0.5) - 0.5;
    vec2 id = floor(p / 0.16 + 0.5);
    float s = star8(g, 0.30), k = star8(fract(p / 0.16) - 0.5, 0.13);
    vec3 col = mix(vec3(0.030, 0.050, 0.125), vec3(0.035, 0.150, 0.185) * (0.8 + 0.5 * hash(id)), inside(s * 0.16));
    col = mix(col, vec3(0.060, 0.080, 0.24), inside(star8(g, 0.16) * 0.16));
    float lines = smoothstep(0.035, 0.012, abs(s)) + smoothstep(0.03, 0.01, abs(k));
    col = mix(col, vec3(0.24, 0.20, 0.08) * (0.6 + light), 0.75 * min(lines, 1.0));

    // Four channels of water, the old garden plan.
    float ch = min(abs(p.x), abs(p.y));
    float bank = ch - 0.047;
    float along = abs(p.x) < abs(p.y) ? p.y : p.x;
    vec3 water = vec3(0.012, 0.10, 0.17) + vec3(0.10, 0.26, 0.32) * pow(noise(vec2(ch * 40.0, along * 14.0 - hs_time * 0.6)), 3.0);
    water += GOLD * light * 0.8 * pow(noise(vec2(ch * 60.0 + 9.0, abs(along) * 26.0 - hs_time * 1.1)), 4.0);
    col = mix(col, water, inside(bank));
    col = mix(col, vec3(0.42, 0.36, 0.28) * (0.35 + light), smoothstep(0.009, 0.006, abs(bank - 0.006)));

    // The medallion around the fire: rings of petals.
    float R = 0.315;
    if (r < R + 0.02) {
        float p16 = abs(fract(a / 6.28318 * 16.0) - 0.5) * 2.0;
        float p8 = abs(fract(a / 6.28318 * 8.0 + 0.5) - 0.5) * 2.0;
        vec3 med = vec3(0.045, 0.055, 0.17);
        float petal = r - mix(0.215, 0.292, sqrt(1.0 - p16 * p16));
        med = mix(med, vec3(0.022, 0.115, 0.20), inside(petal));
        med = mix(med, vec3(0.62, 0.40, 0.10), smoothstep(0.006, 0.002, abs(petal)));
        float inner = r - mix(0.130, 0.205, sqrt(1.0 - p8 * p8));
        med = mix(med, vec3(0.030, 0.045, 0.16), inside(inner));
        med = mix(med, vec3(0.62, 0.40, 0.10), smoothstep(0.006, 0.002, abs(inner)));
        med = mix(med, vec3(0.62, 0.40, 0.10), smoothstep(0.007, 0.004, abs(r - R + 0.008)));
        col = mix(col, med, inside(r - R));
    }
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float t = hs_time, warmth = 0.85 + 0.35 * hs_swell;
    float r = length(p);
    float light = exp(-r * 1.75) * (0.98 + 0.05 * sin(t * 1.3));
    vec3 col = snowfield(garden(p, light), p, mix(0.62, 0.90, smoothstep(0.7, 1.5, hs_half)), vec3(0.88, 0.70, 0.66));
    vec3 lamp = vec3(0.52, 0.86, 1.15) + vec3(2.3, 1.25, 0.42) * light * warmth;

    // Long shadows run away from the fire.
    float shade = 1.0;
    for (int i = 0; i < 3; i++) {
        vec4 who = hs_above[i];
        float far = length(who.xy);
        vec2 out_ = who.xy / max(far, 1e-3);
        float along = dot(p, out_) - far, across = abs(dot(p, vec2(-out_.y, out_.x)));
        float wide = who.w * 0.92 * (1.0 + max(along, 0.0) / far * 0.9);
        shade *= 1.0 - 0.72 * smoothstep(wide, wide * 0.72, across) * smoothstep(-0.03, 0.04, along) * exp(-max(along, 0.0) * 2.2);
    }
    col *= lamp * shade;

    // Ribbons.
    for (int i = 0; i < 3; i++) {
        vec3 face = i == 0 ? vec3(1.0, 0.47, 0.10) : i == 1 ? vec3(0.06, 0.60, 0.60) : vec3(0.98, 0.72, 0.26);
        vec3 lining = i == 0 ? vec3(0.06, 0.52, 0.54) : i == 1 ? vec3(0.98, 0.68, 0.24) : vec3(0.90, 0.24, 0.06);
        Silk silk = silkAt(p, i, face, lining);
        col = col * silk.backPass + silk.backGlow * (0.72 + 0.8 * light);
    }

    // Skirts and dancers.
    for (int i = 0; i < 3; i++) {
        vec4 who = hs_above[i];
        vec2 q = rot(who.z) * (p - who.xy) / who.w;
        vec2 toFire = rot(who.z) * (-who.xy);
        float rr = length(q);
        if (rr > 1.7) continue;
        float a = atan(q.y, q.x);
        float hem = 0.94 + 0.045 * sin(a * 3.0 + t * 0.6) + 0.024 * sin(a * 5.0 - t * 0.5);
        float u = rr / hem;
        float swirl = a + 1.15 * u;
        float pleat = sin(swirl * 10.0 + 0.8 * sin(swirl * 3.0));
        vec2 tangent = vec2(-sin(swirl), cos(swirl));
        float shine = 0.55 + 0.30 * pleat * dot(tangent, normalize(toFire));
        vec3 base = i == 0 ? vec3(0.07, 0.15, 0.46) : i == 1 ? vec3(0.42, 0.085, 0.03) : vec3(0.03, 0.24, 0.27);
        vec3 cloth = base * (0.55 + 0.85 * shine);
        float petals = abs(fract(swirl / 6.28318 * 8.0) - 0.5) * 2.0;
        float trim = 0.8 * smoothstep(0.030, 0.012, abs(u - mix(0.70, 0.82, sqrt(1.0 - petals * petals))));
        trim = max(trim, smoothstep(0.028, 0.016, abs(u - 0.955)) + 0.7 * smoothstep(0.014, 0.007, abs(u - 0.52)));
        cloth = mix(cloth, vec3(1.0, 0.70, 0.20) * 0.85, min(trim, 1.0));
        float side = 0.5 + 0.5 * dot(q / max(rr, 1e-3), normalize(toFire));
        cloth *= (vec3(0.46, 0.52, 0.56) + vec3(1.35, 0.88, 0.42) * (0.25 + side * 0.75) * (0.35 + 1.1 * light) * warmth);
        cloth *= 0.45 + 0.55 * smoothstep(0.10, 0.55, rr);
        col = mix(col, cloth, clamp(0.5 - (rr - hem) * who.w / px, 0.0, 1.0));
        vec4 her = aboveDancer(q, toFire, who.w);
        col = mix(col, her.rgb * (0.85 + 0.5 * light + 0.15 * hs_swell), her.a);
    }

    // The fire, straight down: tongues turning around a white-gold heart.
    float a = atan(p.y, p.x);
    vec2 d = p / max(r, 1e-3);
    float tongue = fbm(vec2(d * 1.6 + 3.0) + vec2(0.0, 0.0) + vec2(r * 9.0 - t * 1.4, t * 0.35)) * 0.6 + fbm(p * 13.0 + vec2(t * 0.5, -t * 0.7)) * 0.4;
    float fire = clamp((0.175 + 0.02 * hs_swell - r) * 6.0 + (tongue - 0.48) * 2.2, 0.0, 1.0) * smoothstep(0.29, 0.17, r);
    col = col * (1.0 - 0.9 * smoothstep(0.05, 0.6, fire)) + fireColor(fire) * 1.1 * warmth;
    col += vec3(0.8, 0.30, 0.06) * exp(-r * 6.0) * 0.55 * warmth;
    col += (EMBER + GOLD) * embers(p) * smoothstep(0.8, 0.1, r) * (0.5 + 0.6 * hs_spark);
    col += vec3(0.80, 0.88, 0.96) * snow(p + 5.3, 0.4) * 0.42 * smoothstep(0.15, 0.6, r);
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
