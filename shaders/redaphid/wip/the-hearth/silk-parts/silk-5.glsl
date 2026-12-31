// @fullscreen: true
// @mobile: true
// @tags: hearth, mosaic, fire, silk, mandala
// @name: hearth silk 5
// The whirling skirt: seen from above, a dancer's skirt opens until it is a mandala the size of the wall.
//= common night above

uniform float hs_her;   // her own turn, twice as fast as the cloth
uniform vec4 hs_whirl;  // turn of the cloth, hem radius, how far open, arm's reach

float petalRing(float u, float a, float n, float at, float tall) {
    float f = abs(fract(a / 6.28318 * n) - 0.5) * 2.0;
    return u - at - tall * pow(max(0.0, 1.0 - f), 0.62) ;
}

// One tier of cloth. u: 0 waist .. 1 hem. Gives colour; ridges run along the pleats and curl with the turn.
vec3 tier(float u, float a, float upright, float n, vec3 dye, vec3 light, vec3 trim, float glow) {
    float pleat = sin(a * n + 0.7 * sin(a * 8.0));
    float fine = sin(a * n * 3.0 + u * 5.0);
    float lit = 0.5 + 0.36 * pleat + 0.04 * fine;
    vec3 col = mix(dye * 0.42, mix(dye, light, 0.45), lit * lit) * (0.75 + 0.5 * glow);

    float d = petalRing(u, a, 16.0, 0.56, 0.20);
    col = mix(col, light * (0.35 + 0.5 * lit), smoothstep(0.004, -0.004, d) * smoothstep(0.50, 0.56, u) * 0.75);
    col = mix(col, trim, 0.8 * smoothstep(0.012, 0.005, abs(d)) * smoothstep(0.52, 0.56, u));
    float e = petalRing(u, a + 0.19635, 16.0, 0.60, 0.07);
    col = mix(col, dye * 0.5, smoothstep(0.004, -0.004, e) * smoothstep(0.555, 0.565, u) * 0.8);

    // A row of stars, a row of drops, then the hem.
    vec2 g = vec2(fract(upright / 6.28318 * 32.0) - 0.5, (u - 0.845) * 5.6);
    float s = star8(g, 0.27);
    col = mix(col, trim * 0.95, smoothstep(0.03, -0.03, s));
    col = mix(col, dye * 0.6, smoothstep(0.03, -0.03, star8(g, 0.12)));
    col = mix(col, trim, 0.9 * (smoothstep(0.007, 0.003, abs(u - 0.785)) + smoothstep(0.007, 0.003, abs(u - 0.905))));
    col = mix(col, trim * (0.7 + 0.4 * lit), smoothstep(0.952, 0.960, u) * smoothstep(1.0, 0.99, u));
    float drops = length(vec2(fract(upright / 6.28318 * 64.0) - 0.5, (u - 0.930) * 26.0));
    col += trim * (0.6 + 0.4 * hs_spark) * smoothstep(0.36, 0.22, drops);
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float t = hs_time, warmth = 0.85 + 0.35 * hs_swell;
    float r = length(p), a = atan(p.y, p.x);
    float R = hs_whirl.y, open = hs_whirl.z, turn = hs_whirl.x;

    // Courtyard floor in firelight, seen until the skirt covers it.
    vec2 g = fract(p / 0.19 + 0.5) - 0.5;
    float st = star8(g, 0.30);
    float ring = exp(-abs(r - R) * 3.0);
    vec3 col = mix(vec3(0.012, 0.045, 0.085), vec3(0.018, 0.115, 0.135), inside(st * 0.19));
    col += GOLD * 0.22 * smoothstep(0.04, 0.015, abs(st));
    col = snowfield(col * (0.55 + 1.1 * ring), p, mix(0.50, 0.95, smoothstep(0.7, 1.5, hs_half)), vec3(0.42, 0.55, 0.72) + vec3(0.40, 0.18, 0.04) * ring);
    col += vec3(0.42, 0.22, 0.03) * ring * ring * 0.5 * warmth;
    float flick = fbm(vec2(a * 2.546, r * 3.0 - t * 0.5) + 3.0);
    col *= smoothstep(-0.02, 0.16, r - R * 1.02) * 0.6 + 0.4;

    // Three tiers, the lowest and widest first; each trails the one above it.
    for (int k = 0; k < 3; k++) {
        float f = float(k);
        float size = R * (1.0 - 0.32 * f);
        float wave = 1.0 + (0.020 * sin(a * 8.0 - turn * 8.0 + t * 0.9 + f) + 0.026 * sin(a * 5.0 - turn * 5.0 - t * 0.6) + 0.012 * sin(a * 13.0 - turn * 13.0 + t * 1.1)) * (1.0 - 0.45 * open);
        float u = r / (size * wave);
        if (u > 1.0 + px / size) continue;
        float held = a - turn + f * 0.19635 + (2.0 - f) * 0.12, pull = 0.95 - 0.45 * open, sway = 0.10 * sin(t * 0.5 + f * 1.3);
        float b = held + pull * u * u + sway * u;
        float upright = held + pull * 0.714 + sway * 0.845;
        vec3 dye = k == 0 ? vec3(0.78, 0.20, 0.035) : k == 1 ? vec3(0.03, 0.34, 0.37) : vec3(0.06, 0.12, 0.46);
        vec3 light = k == 0 ? vec3(1.0, 0.56, 0.16) : k == 1 ? vec3(0.28, 0.78, 0.72) : vec3(0.30, 0.50, 0.92);
        float glow = 0.5 + 0.5 * sin(a - 0.9 + 0.35 * sin(t * 0.2));
        vec3 cloth = tier(u, b, upright, 32.0, dye, light, GOLD * 0.95, glow) * warmth;
        // The tier above lies on this one and shades it.
        float above_ = k < 2 ? R * (1.0 - 0.32 * (f + 1.0)) : 0.0;
        cloth *= 1.0 - 0.62 * smoothstep(0.10 * R, 0.0, r - above_) * step(0.001, above_);
        cloth *= 0.70 + 0.30 * smoothstep(0.0, 0.5, u);
        col = mix(col, cloth, clamp(0.5 - (u - 1.0) * size / px, 0.0, 1.0));
    }

    // Waist sash, then her.
    float reach = hs_whirl.w;
    vec2 q = rot(hs_her) * p / reach;
    float waist = length(q) - 0.36;
    col = mix(col, col * 0.35, smoothstep(0.35, 0.0, waist) * 0.7);
    col = mix(col, GOLD * (0.55 + 0.25 * sin((a - hs_her) * 24.0)), clamp(0.5 - waist * reach / px, 0.0, 1.0));
    vec4 her = aboveDancer(q, rot(hs_her) * vec2(0.6, 0.8), reach);
    col = mix(col, her.rgb, her.a);

    // The hearth: a small fire in a brass bowl, carried on her head at the still centre of the turn.
    float bowl = 0.38 * reach;
    col += vec3(0.85, 0.36, 0.08) * exp(-r / reach * 1.9) * 0.55 * warmth;
    col *= 1.0 - 0.5 * smoothstep(bowl * 1.25, bowl, r) * step(bowl, r);
    float wave_ = 0.5 + 0.5 * cos((a - hs_her) * 12.0);
    vec3 brass = GOLD * (0.42 + 0.34 * smoothstep(bowl * 0.70, bowl, r) + 0.10 * wave_);
    brass = mix(brass, vec3(0.05, 0.02, 0.015), smoothstep(bowl * 0.80, bowl * 0.74, r));
    col = mix(col, brass, inside(r - bowl));
    vec2 way = p / max(r, 1e-3);
    float tongue = fbm(way * 1.5 + vec2(r / bowl * 1.6 - t * 1.1, t * 0.3)) * 0.6 + fbm(p / bowl * 2.2 + vec2(t * 0.4, -t * 0.5)) * 0.4;
    float fire = clamp((0.62 + 0.10 * hs_swell - r / bowl) * 1.6 + (tongue - 0.45) * 1.7, 0.0, 1.0) * smoothstep(1.05, 0.70, r / bowl);
    col = col * (1.0 - 0.9 * smoothstep(0.05, 0.5, fire)) + fireColor(fire) * 1.1 * warmth;

    col += (EMBER + GOLD) * embers(p) * 0.4 * (0.6 + 0.8 * hs_spark);
    col += vec3(0.80, 0.88, 0.96) * snow(p + 5.3, 0.4) * 0.32 * smoothstep(0.15, 0.6, r);
    col *= 1.0 - 0.28 * smoothstep(0.5, 1.2, r);
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
