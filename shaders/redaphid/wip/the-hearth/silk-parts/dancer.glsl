const int NODES = 46;
const int ROWS = 9;
uniform vec4 hs_node[NODES * DANCERS];   // x, y, radius, 1 = joined to the node before it
uniform vec4 hs_skirt[ROWS * DANCERS];   // x, y, half width, turn
uniform vec4 hs_box[DANCERS];            // centre and half size of everything the dancer covers

float bodyDist(vec2 p, int who, float size) {
    float d = 1e3;
    vec4 a = vec4(0);
    for (int i = 0; i < NODES; i++) {
        vec4 b = hs_node[who * NODES + i];
        if (b.w > 0.5) {
            vec2 pa = p - a.xy, ba = b.xy - a.xy;
            float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0.0, 1.0);
            float r = mix(a.z, b.z, h);
            d = smin(d, length(pa - ba * h) - r, min(0.022 * size, r * 0.7));
        }
        a = b;
    }
    return d;
}

// Distance, position across (-1..1), position down (0 waist .. 1 hem), turn of the cloth there.
vec4 skirtAt(vec2 p, int who, float size) {
    vec4 top = hs_skirt[who * ROWS], hem = hs_skirt[who * ROWS + ROWS - 1];
    float v = (top.y - p.y) / (top.y - hem.y);
    float s = clamp(v, 0.0, 1.0) * float(ROWS - 1);
    int i = min(int(s), ROWS - 2);
    int o = who * ROWS;
    vec4 r0 = hs_skirt[o + max(i - 1, 0)], r1 = hs_skirt[o + i], r2 = hs_skirt[o + i + 1], r3 = hs_skirt[o + min(i + 2, ROWS - 1)];
    float f = s - float(i);
    vec4 r = 0.5 * (2.0 * r1 + (r2 - r0) * f + (2.0 * r0 - 5.0 * r1 + 4.0 * r2 - r3) * f * f + (3.0 * r1 - r0 - 3.0 * r2 + r3) * f * f * f);
    float u = (p.x - r.x) / r.z;
    float around = asin(clamp(u, -1.0, 1.0));
    float wave = sin((around + r.w) * 6.0) * 0.022 + sin((around + r.w) * 3.0 + 1.0) * 0.014;
    float bottom = hem.y - (0.055 * sqrt(max(0.0, 1.0 - u * u)) + wave) * size;
    float d = max((abs(p.x - r.x) - r.z * (1.0 + 0.02 * sin(v * 9.0 + r.w))) * 0.9, max(p.y - top.y, bottom - p.y));
    return vec4(d, u, v, r.w);
}

// Gold rings on wrists and upper arms.
float bangles(vec2 p, int who, float size) {
    float g = 0.0;
    for (int k = 0; k < 4; k++) {
        int i = who * NODES + 22 + (k / 2) * 8 + (k % 2 == 0 ? 1 : 4);
        vec4 a = hs_node[i], b = hs_node[i - 1];
        vec2 dir = normalize(a.xy - b.xy + 1e-5);
        vec2 q = p - a.xy;
        float along = abs(dot(q, dir)) / size;
        if (length(q) < 0.055 * size) g += smoothstep(0.008, 0.005, abs(along - 0.004)) + 0.7 * smoothstep(0.005, 0.003, abs(along - 0.018));
    }
    return min(g, 1.0);
}

struct Dress { vec3 ink; vec3 cloth; vec3 pleat; vec3 lit; vec3 scarf; vec3 rimLow; vec3 rimHigh; float rimFrom; float rimTo; };

// One dancer against the light: colour and coverage.
vec4 dancer(vec2 p, int who, float S, Dress dress) {
    vec4 box = hs_box[who];
    if (abs(p.x - box.x) > box.z || abs(p.y - box.y) > box.w) return vec4(0);
    float body = bodyDist(p, who, S);
    vec4 cloth = skirtAt(p, who, S);
    float figure = smin(body, cloth.x, 0.02 * S);
    float around = asin(clamp(cloth.y, -1.0, 1.0)) + cloth.w;
    float pleat = pow(0.5 + 0.5 * sin(around * 11.0 + sin(cloth.z * 3.0 + cloth.w) * 0.9), 2.0);
    float sheer = smoothstep(0.35, 1.0, cloth.z);
    vec3 skirt = mix(dress.cloth + dress.pleat * pleat * (0.35 + 0.65 * cloth.z), dress.lit, sheer * (0.12 + 0.55 * pleat) * (1.0 - 0.45 * abs(cloth.y)));
    skirt += GOLD * smoothstep(0.022, 0.012, abs(cloth.z - 0.955)) * 0.75;
    skirt += GOLD * smoothstep(0.010, 0.004, abs(cloth.z - 0.90)) * 0.45;
    vec3 her = mix(dress.ink, GOLD * (0.75 + 0.4 * hs_spark), bangles(p, who, S));
    her = mix(her, skirt, inside(cloth.x) * smoothstep(0.02, 0.10, cloth.z));
    float scarf = inside(cloth.x) * smoothstep(0.12, 0.13, cloth.z) * smoothstep(0.205, 0.195, cloth.z + 0.018 * cos(around * 14.0));
    float coin = smoothstep(0.35, 0.15, length(vec2(fract(around * 5.0) - 0.5, (cloth.z - 0.175) * 14.0)));
    her = mix(her, dress.scarf + GOLD * coin * (0.55 + 0.5 * hs_spark), scarf);
    her += mix(dress.rimLow, dress.rimHigh, smoothstep(dress.rimFrom, dress.rimTo, p.y)) * smoothstep(-0.0085 * S, -0.001, figure);
    return vec4(her, inside(figure));
}
