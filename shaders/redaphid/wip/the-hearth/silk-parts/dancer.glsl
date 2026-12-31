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
    vec4 r = mix(hs_skirt[who * ROWS + i], hs_skirt[who * ROWS + i + 1], s - float(i));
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
