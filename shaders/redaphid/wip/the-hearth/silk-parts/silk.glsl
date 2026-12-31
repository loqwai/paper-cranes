uniform float hs_foldBlur;                  // 1 when the hands move too fast to see a fold
uniform vec4 hs_silk[COLUMNS * SILKS];     // the two edges of the cloth at each column
uniform vec4 hs_cloth[COLUMNS / 2 * SILKS]; // two columns each: distance along, slack width (negative: in front of the dancer)
uniform vec4 hs_silkBox[COLUMNS / 8 * SILKS];

// Transmitted light in back and front layers, plus what the cloth itself glows.
struct Silk { vec3 backGlow; vec3 backPass; vec3 frontGlow; vec3 frontPass; };

#ifndef SLACK_SCALE
#define SLACK_SCALE 1.0
#endif
const float slackScale = SLACK_SCALE;

float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }

vec2 clothAt(int i) { vec4 c = hs_cloth[i / 2]; return i % 2 == 0 ? c.xy : c.zw; }

vec3 bary(vec2 p, vec2 a, vec2 b, vec2 c) {
    float area = cross2(b - a, c - a);
    if (abs(area) < 1e-9) return vec3(-1);
    float u = cross2(b - p, c - p) / area, v = cross2(c - p, a - p) / area;
    return vec3(u, v, 1.0 - u - v);
}

void layer(inout Silk silk, float along, float across, float slack, bool front, float width, float facing, vec3 face, vec3 lining) {
    float gather = 1.0 - smoothstep(0.02 * slackScale, 0.35 * slackScale, slack);
    float drift = sin(along * 2.6 - hs_time * 0.55) * 0.9 + sin(along * 1.1 + hs_time * 0.31) * 1.3;
    float a = across * 15.0 + drift, b = across * 37.0 - drift * 1.6 + along * 1.7;
    // The long free ends trail slowly and keep their folds. Narrow cloth packs its folds so close that a swing across the moon would flash.
    float narrow = 1.0 - smoothstep(0.10 * slackScale, 0.30 * slackScale, slack);
    float blur = max(hs_foldBlur * (1.0 - smoothstep(0.8, 1.5, abs(along))), 0.85 * narrow);
    float fold = sin(a + 0.8 * sin(across * 7.0 + along * 1.9)) * 0.68 * (1.0 - 0.80 * blur) + sin(b) * 0.32 * (1.0 - blur);
    float lit = 0.5 + 0.5 * fold;
    float crease = lit * lit * lit;
    float edgeOn = clamp(slack / max(width, 0.004), 1.0, 5.0);
    float rimAt = min(across, 1.0 - across);
    float hem = smoothstep(0.045, 0.028, rimAt) * (1.0 - gather);
    float soft = smoothstep(0.0, px * 1.5, rimAt * width);
    vec3 dye = facing > 0.0 ? face : lining;
    vec3 deep = dye * dye * 0.55;
    vec3 glow = mix(deep, dye * 1.25, 0.16 + 0.84 * lit * lit) * (0.86 + 0.3 * hs_swell);
    glow += dye * (edgeOn - 1.0) * 0.07 + mix(dye, vec3(1.0, 0.85, 0.55), 0.55) * (hem * 0.45 + crease * crease * crease * (0.30 + 0.45 * hs_spark));
    float density = (0.95 + 0.75 * (1.0 - lit) + 0.5 * gather + 0.8 * hem) * mix(1.0, edgeOn, 0.35);
    float cover = (1.0 - exp(-density)) * soft;
    vec3 pass = 1.0 - cover * (1.0 - dye * 0.35);
    if (front) { silk.frontGlow = silk.frontGlow * pass + glow * cover; silk.frontPass *= pass; }
    else { silk.backGlow = silk.backGlow * pass + glow * cover; silk.backPass *= pass; }
}

// Position inside a cloth cell: x along (0 e .. 1 f), y across. Straight triangles kink the folds; this does not.
vec2 settle(vec2 p, vec2 q, vec4 e, vec4 f) {
    vec2 across0 = e.zw - e.xy, across1 = f.zw - f.xy;
    for (int i = 0; i < 2; i++) {
        vec2 a = mix(e.xy, f.xy, q.x), w = mix(across0, across1, q.x);
        vec2 miss = p - a - w * q.y;
        vec2 dx = f.xy - e.xy + (across1 - across0) * q.y;
        float det = cross2(dx, w);
        if (abs(det) < 1e-7) break;
        q = clamp(q + vec2(cross2(miss, w), cross2(dx, miss)) / det, 0.0, 1.0);
    }
    return q;
}

Silk silkAt(vec2 p, int which, vec3 face, vec3 lining) {
    Silk silk = Silk(vec3(0), vec3(1), vec3(0), vec3(1));
    int first = which * COLUMNS;
    for (int g = 0; g < COLUMNS / 8; g++) {
        vec4 box = hs_silkBox[which * (COLUMNS / 8) + g];
        if (abs(p.x - box.x) > box.z || abs(p.y - box.y) > box.w) continue;
        for (int k = 0; k < 8; k++) {
            int i = first + g * 8 + k;
            if (i + 1 >= first + COLUMNS) break;
            vec4 e = hs_silk[i], f = hs_silk[i + 1];
            vec2 lo = min(min(e.xy, e.zw), min(f.xy, f.zw)), hi = max(max(e.xy, e.zw), max(f.xy, f.zw));
            if (p.x < lo.x || p.y < lo.y || p.x > hi.x || p.y > hi.y) continue;
            vec3 q = bary(p, e.xy, e.zw, f.xy);
            vec3 q2 = bary(p, f.zw, f.xy, e.zw);
            for (int half_ = 0; half_ < 2; half_++) {
                bool hit = half_ == 0 ? min(q.x, min(q.y, q.z)) >= 0.0 : min(q2.x, min(q2.y, q2.z)) > 0.0;
                if (!hit) continue;
                vec2 at = half_ == 0 ? vec2(q.z, q.y) : vec2(1.0 - q2.z, 1.0 - q2.y);
                float facing = half_ == 0 ? cross2(e.zw - e.xy, f.xy - e.xy) : cross2(f.xy - f.zw, e.zw - f.zw);
                at = settle(p, at, e, f);
                vec2 c0 = clothAt(i), c1 = clothAt(i + 1);
                layer(silk, mix(c0.x, c1.x, at.x), at.y, mix(abs(c0.y), abs(c1.y), at.x), c0.y < 0.0, mix(length(e.xy - e.zw), length(f.xy - f.zw), at.x), facing, face, lining);
            }
        }
    }
    return silk;
}
