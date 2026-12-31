const int NODES = 42;
const int ROWS = 9;
uniform vec4 hs_pleatBlur; // per dancer: 1 when turning too fast to see a pleat
uniform vec4 hs_node[NODES * DANCERS];   // x, y, radius, joint: 0 start, 1 skin or hair, 2 sleeve, 3 sleeve end, 4 coat
uniform vec4 hs_skirt[ROWS * DANCERS];   // x, y, half width, turn
uniform vec4 hs_box[DANCERS];            // centre and half size of everything the dancer covers

float cuffAt; // how far inside the open end of a sleeve, in dancer units

// Distances to skin and hair, to the sleeves and to the coat.
vec3 bodyParts(vec2 p, int who, float size) {
    vec3 d = vec3(1e3);
    vec4 a = vec4(0);
    cuffAt = 1.0;
    for (int i = 0; i < NODES; i++) {
        vec4 b = hs_node[who * NODES + i];
        if (b.w > 0.5) {
            vec2 pa = p - a.xy, ba = b.xy - a.xy;
            float l2 = max(dot(ba, ba), 1e-7);
            float h = clamp(dot(pa, ba) / l2, 0.0, 1.0);
            float r = mix(a.z, b.z, h);
            float e = length(pa - ba * h) - r;
            float k = min(0.022 * size, r * 0.7);
            if (b.w > 3.5) d.z = smin(d.z, e, k);
            else if (b.w > 1.5) {
                if (b.w > 2.5) {
                    float past = dot(pa - ba, ba) / sqrt(l2);
                    if (e < 0.0 && past < 0.0) cuffAt = min(cuffAt, -past / size);
                    e = max(e, past);
                }
                d.y = smin(d.y, e, k);
            } else d.x = smin(d.x, e, k);
        }
        a = b;
    }
    return d;
}
float bodyDist(vec2 p, int who, float size) {
    vec3 d = bodyParts(p, who, size);
    return smin(d.x, smin(d.y, d.z, 0.02 * size), 0.006 * size);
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

struct Dress { vec3 ink; vec3 coat; vec3 sleeve; vec3 cloth; vec3 pleat; vec3 lit; vec3 sash; vec3 rimLow; vec3 rimHigh; float rimFrom; float rimTo; };

const vec3 FUR = vec3(0.80, 0.88, 0.94);

// One dancer against the light: colour and coverage.
vec4 dancer(vec2 p, int who, float S, Dress dress) {
    vec4 box = hs_box[who];
    if (abs(p.x - box.x) > box.z || abs(p.y - box.y) > box.w) return vec4(0);
    vec3 parts = bodyParts(p, who, S);
    float cuff = cuffAt;
    vec4 cloth = skirtAt(p, who, S);
    float body = smin(parts.x, smin(parts.y, parts.z, 0.02 * S), 0.006 * S);
    float figure = smin(body, cloth.x, 0.02 * S);

    // The coat: collar, a line of gold down the front, folds towards the waist.
    int o = who * NODES;
    vec2 neck = hs_node[o + 12].xy, waist = 0.5 * (hs_node[o + 2].xy + hs_node[o + 6].xy);
    vec2 down = waist - neck;
    float tall = max(length(down), 1e-4);
    down /= tall;
    vec2 q = vec2(dot(p - neck, vec2(-down.y, down.x)), dot(p - neck, down)) / S;
    float v = q.y * S / tall;
    float round_ = clamp(-parts.z / (0.075 * S), 0.0, 1.0);
    vec3 coat = dress.coat * (0.55 + 0.75 * sqrt(round_)) * (0.86 + 0.22 * sin(q.x * 95.0 * (1.2 - 0.5 * v)));
    float collar = abs(length(q * vec2(1.0, 1.25) - vec2(0.0, -0.045)) - 0.088);
    float gold = smoothstep(0.0085, 0.0055, collar);
    gold = max(gold, smoothstep(0.0055, 0.0035, abs(abs(q.x) - 0.013)) * step(0.055, q.y));
    gold = max(gold, 0.9 * smoothstep(0.0085, 0.006, abs(q.x) + abs(mod(q.y, 0.034) - 0.017)) * step(0.075, q.y));
    coat = mix(coat, GOLD * 0.8, gold);

    vec3 sleeve = dress.sleeve * (0.50 + 0.80 * sqrt(clamp(-parts.y / (0.045 * S), 0.0, 1.0)));
    sleeve = mix(sleeve, GOLD * 0.8, smoothstep(0.006, 0.004, abs(cuff - 0.040)));
    sleeve = mix(sleeve, FUR * (0.72 + 0.2 * noise(p / S * 160.0)), smoothstep(0.027, 0.023, cuff));

    vec3 her = dress.ink;
    vec2 skull = hs_node[o + 15].xy, up = normalize(skull - hs_node[o + 16].xy + 1e-5);
    float brow = dot(p - skull, up) / S - 0.030;
    her = mix(her, GOLD * (0.75 + 0.35 * hs_spark), smoothstep(0.0065, 0.0045, abs(brow)) * smoothstep(0.115, 0.105, length(p - skull) / S));
    her = mix(her, coat, inside(max(parts.z, -0.0)));
    her = mix(her, sleeve, inside(parts.y));

    float around = asin(clamp(cloth.y, -1.0, 1.0)) + cloth.w;
    float pleat = pow(0.5 + 0.5 * sin(around * 11.0 + sin(cloth.z * 3.0 + cloth.w) * 0.9), 2.0);
    pleat = mix(pleat, 0.375, hs_pleatBlur[who]);
    float sheer = smoothstep(0.35, 1.0, cloth.z);
    vec3 skirt = mix(dress.cloth + dress.pleat * pleat * (0.35 + 0.65 * cloth.z), dress.lit, sheer * (0.12 + 0.55 * pleat) * (1.0 - 0.45 * abs(cloth.y)));
    float star = abs(sin(around * 9.0)) * 0.030 + abs(cloth.z - 0.845);
    skirt = mix(skirt, GOLD * 0.8, max(0.8 * smoothstep(0.030, 0.024, star), smoothstep(0.009, 0.005, abs(abs(cloth.z - 0.845) - 0.045))));
    skirt = mix(skirt, FUR * (0.80 + 0.12 * noise(vec2(around * 26.0, cloth.z * 60.0))) * (0.75 + 0.25 * pleat), smoothstep(0.950, 0.962, cloth.z));
    her = mix(her, skirt, inside(cloth.x) * smoothstep(0.02, 0.05, cloth.z));
    float sash = inside(cloth.x) * smoothstep(0.045, 0.052, cloth.z) * smoothstep(0.150, 0.143, cloth.z);
    vec3 band = dress.sash * (0.8 + 0.3 * sin(cloth.z * 150.0 + around * 2.0));
    band = mix(band, GOLD * 0.85, smoothstep(0.010, 0.006, abs(abs(cloth.z - 0.0975) - 0.043)));
    her = mix(her, band, sash);
    her += mix(dress.rimLow, dress.rimHigh, smoothstep(dress.rimFrom, dress.rimTo, p.y)) * smoothstep(-0.0085 * S, -0.001, figure) * 0.8;
    return vec4(her, inside(figure));
}
