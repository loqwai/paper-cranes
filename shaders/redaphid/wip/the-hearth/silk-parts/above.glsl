// A dancer seen from above. q: her own frame, turned with her, 1 = arm's reach.
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
}

// Colour and coverage; toLight points at the fire in her frame, s is picture units per arm's reach.
vec4 aboveDancer(vec2 q, vec2 toLight, float s) {
    if (dot(q, q) > 1.7) return vec4(0);
    float pix = px / s;
    float curl = 0.10 * sin(hs_time * 0.9);
    // Right arm sweeps forward, left arm back: the line a turning dancer makes.
    vec2 rs = vec2(0.30, 0.02), re = vec2(0.63, 0.16 + curl), rw = vec2(0.93, 0.08 + curl), rh = vec2(1.10, -0.03 + curl);
    vec2 ls = vec2(-0.30, 0.02), le = vec2(-0.62, -0.13 + curl), lw = vec2(-0.92, -0.08 + curl), lh = vec2(-1.10, 0.04 + curl);
    float arms = min(seg(q, rs, re, 0.120, 0.085), seg(q, ls, le, 0.120, 0.085));
    arms = smin(arms, min(seg(q, re, rw, 0.086, 0.052), seg(q, le, lw, 0.086, 0.052)), 0.05);
    arms = smin(arms, min(seg(q, rw, rh, 0.056, 0.018), seg(q, lw, lh, 0.056, 0.018)), 0.03);
    float shoulders = length(q * vec2(0.62, 1.30) - vec2(0.0, 0.0)) - 0.205;
    float torso = smin(shoulders, arms, 0.10);
    float hair = smin(length((q - vec2(0.0, 0.015)) * vec2(1.08, 0.95)) - 0.150, length(q - vec2(0.0, -0.155)) - 0.075, 0.05);
    float braid = 1e3;
    vec2 a = vec2(0.0, -0.20);
    for (int i = 1; i < 6; i++) {
        float f = float(i);
        vec2 b = vec2(0.055 * f * f * 0.30, -0.20 - 0.075 * f + 0.010 * f * f);
        braid = smin(braid, seg(q, a, b, 0.050 - 0.006 * f, 0.045 - 0.006 * f), 0.02);
        a = b;
    }
    float d = min(torso, min(hair, braid));
    if (d > pix) return vec4(0);
    vec2 n = normalize(toLight + 1e-4);
    float facing = 0.5 + 0.5 * dot(normalize(q + 1e-4), n);
    // Rounded limbs: bright along the top, darker to the edge away from the fire.
    float up = clamp(-torso / 0.085, 0.0, 1.0);
    float form = (0.40 + 0.60 * sqrt(up)) * (0.72 + 0.40 * facing);
    vec3 skin = vec3(0.66, 0.36, 0.19) * form;
    vec3 blouse = vec3(0.90, 0.74, 0.50) * form;
    vec3 bodice = mix(blouse, skin, smoothstep(0.900, 0.915, abs(q.x)));
    bodice *= 1.0 - 0.35 * smoothstep(0.04, 0.0, abs(q.x) - 0.0) * step(q.y, 0.0);
    float neck = abs(length(q * vec2(0.85, 1.0) - vec2(0.0, 0.02)) - 0.205);
    bodice = mix(bodice, GOLD * 0.85, smoothstep(0.020, 0.010, neck));
    float ring = min(min(abs(q.x - 0.86), abs(q.x + 0.86)), min(abs(abs(q.x) - 0.47), abs(abs(q.x) - 0.81)));
    bodice = mix(bodice, GOLD * (0.9 + 0.4 * hs_spark), smoothstep(0.020, 0.012, ring) * step(arms, 0.0));
    bodice = mix(bodice, vec3(0.85, 0.90, 0.95) * form, smoothstep(0.045, 0.035, abs(abs(q.x) - 0.90)) * step(arms, 0.0));
    vec3 col = bodice;
    vec3 dark = vec3(0.030, 0.018, 0.022) + vec3(0.42, 0.20, 0.08) * smoothstep(-0.02, -0.07, min(hair, braid)) * (0.25 + 0.35 * facing);
    col = mix(col, dark, clamp(0.5 - min(hair, braid) / pix, 0.0, 1.0));
    float band = abs(length((q - vec2(0.0, 0.015)) * vec2(1.08, 0.95)) - 0.112);
    col = mix(col, GOLD * (0.95 + 0.3 * hs_spark), smoothstep(0.014, 0.007, band) * step(hair, 0.0));
    col *= 1.0 - 0.55 * smoothstep(-0.022, -0.004, d);
    return vec4(col, clamp(0.5 - d / pix, 0.0, 1.0));
}
