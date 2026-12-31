// @fullscreen: true
// @mobile: true
// @tags: hearth, mosaic, silk, palace
// @name: hearth silk 2
// Dancers in palace arches, one per phone, moving in canon while one silk weaves along every row.
#define DANCERS 3
//= common night dancer

uniform vec4 hs_grid;   // pitch of the arches in x and y, then columns and rows
uniform float hs_size;
uniform float hs_lift;  // how far the arches sit off the middle; not zero only for the wide arcade

// Interlaced eight-point stars, the wall between the arches.
vec3 tilework(vec2 p, float size) {
    vec2 g = p / size;
    vec2 q = fract(g) - 0.5;
    float star = star8(q, 0.30);
    vec2 k = fract(g + 0.5) - 0.5;
    float cross_ = star8(k, 0.13);
    vec3 col = mix(vec3(0.018, 0.045, 0.15), vec3(0.03, 0.17, 0.22), smoothstep(0.01, -0.01, star));
    col = mix(col, vec3(0.05, 0.085, 0.27), smoothstep(0.01, -0.01, star8(q, 0.17)));
    float lines = smoothstep(0.030, 0.012, abs(star)) + smoothstep(0.024, 0.010, abs(cross_)) + 0.6 * smoothstep(0.018, 0.008, abs(star8(q, 0.17)));
    return col + GOLD * 0.42 * min(lines, 1.0);
}

// The silk of one row: a band around a slow wave, narrowing where it turns over.
vec4 weave(vec2 p, float row) {
    float way = mod(row, 2.0) * 2.0 - 1.0;
    float x = p.x * way / hs_grid.x;
    float t = hs_time;
    float mid = 0.13 * sin(x * 3.1 - t * 0.55 + row * 1.7) + 0.05 * sin(x * 7.3 - t * 0.9 + row);
    float slope = 0.13 * 3.1 * cos(x * 3.1 - t * 0.55 + row * 1.7) + 0.05 * 7.3 * cos(x * 7.3 - t * 0.9 + row);
    float turn = cos(x * 1.35 - t * 0.37 + row * 2.1);
    float wide = (0.105 * abs(turn) + 0.014) * sqrt(1.0 + slope * slope * 0.35);
    float y = p.y / hs_grid.y;
    float across = (y - mid) / wide;
    if (abs(across) > 1.0) return vec4(0);
    vec3 dye = turn > 0.0 ? vec3(1.0, 0.47, 0.10) : vec3(0.05, 0.52, 0.54);
    float fold = sin(across * 7.0 + 1.5 * sin(x * 2.3 + t * 0.4)) * 0.65 + sin(across * 17.0 - x * 2.0) * 0.35;
    float lit = 0.5 + 0.5 * fold;
    float edge = smoothstep(0.86, 0.94, abs(across));
    vec3 col = mix(dye * dye * 0.55, dye * 1.2, 0.16 + 0.84 * lit * lit) * (0.86 + 0.3 * hs_swell);
    col += mix(dye, vec3(1.0, 0.85, 0.55), 0.55) * (0.4 * edge + pow(lit, 9.0) * (0.3 + 0.4 * hs_spark));
    return vec4(col, smoothstep(1.0, 1.0 - px / (wide * hs_grid.y) * 1.5, abs(across)) * (0.80 + 0.15 * edge));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 whole = picturePosition(fragCoord);
    vec2 p = whole - vec2(0.0, hs_lift);
    bool arcade = hs_lift != 0.0;
    float warmth = 0.85 + 0.35 * hs_swell;
    vec2 cell = floor(p / hs_grid.xy + hs_grid.zw * 0.5);
    if (arcade) cell.y = 0.0;
    vec2 q = p - (cell + 0.5 - hs_grid.zw * 0.5) * hs_grid.xy;
    float voice = mod(cell.x - cell.y + 60.0, 3.0);
    float H = hs_grid.y, W = hs_grid.x;

    // Wall of tiles, lit from the fire below the picture's middle.
    float fromFire = length(p - vec2(0.0, -0.5));
    vec3 col = tilework(p, H * 0.082) * (0.55 + 0.75 * exp(-fromFire * 0.9)) * warmth;

    vec2 a = q - vec2(0.0, -0.40 * H);
    float open = ogee(a, W * 0.415, H * 0.475);
    float frame = abs(open - H * 0.016);
    col = mix(col, vec3(0.30, 0.13, 0.04) + GOLD * 0.35 * smoothstep(0.0, H * 0.7, a.y), inside(open - H * 0.030));
    col += GOLD * 0.55 * smoothstep(H * 0.005, H * 0.002, frame);
    // Snow lying on the shoulders of the arch.
    float shoulder = ogee(a - vec2(0.0, H * (0.020 + 0.010 * noise(vec2(p.x / H * 24.0, 3.0)))), W * 0.415, H * 0.475) - H * 0.030;
    col = mix(col, vec3(0.70, 0.80, 0.92), inside(max(shoulder, H * 0.030 - open)) * step(0.0, a.y));

    if (open < px) {
        // Lamplight inside, a different colour for each voice of the canon.
        vec3 low = voice < 0.5 ? vec3(1.0, 0.45, 0.10) : voice < 1.5 ? vec3(0.98, 0.62, 0.20) : vec3(0.16, 0.62, 0.62);
        vec3 high = voice < 0.5 ? vec3(0.32, 0.07, 0.05) : voice < 1.5 ? vec3(0.34, 0.12, 0.03) : vec3(0.02, 0.10, 0.22);
        float breathe = 0.92 + 0.08 * sin(hs_time * 0.8 + voice * 2.1);
        vec2 l = (q - vec2(0.0, 0.02 * H)) / H;
        vec3 room = mix(high, low, exp(-dot(l, l) * 9.0) * breathe) * warmth;
        // Pierced screen: small stars of light in the back wall.
        vec2 s = fract(vec2(q.x, q.y) / (H * 0.050)) - 0.5;
        float holes = smoothstep(0.03, -0.03, star8(s, 0.27));
        room *= 0.74 + 0.42 * holes * smoothstep(-0.30 * H, -0.05 * H, q.y);
        // Hanging lamp.
        vec2 lamp = q - vec2(sin(hs_time * 0.6 + voice * 2.0) * 0.006, 0.315) * H * vec2(1.0, 1.0);
        room += vec3(1.0, 0.75, 0.40) * (0.30 * exp(-length(lamp) / H * 26.0) + smoothstep(0.016, 0.010, length(lamp * vec2(1.3, 0.8)) / H));
        room *= 1.0 - 0.8 * step(0.0, lamp.y) * smoothstep(0.003, 0.0015, abs(lamp.x) / H);
        // Floor of the arch.
        float ground = -0.375 * H;
        if (q.y < ground) {
            room = low * 0.34 * warmth * (0.8 + 0.4 * smoothstep(0.02, 0.0, abs(fract(q.x / (H * 0.07) * (H * 0.09 / (H * 0.09 + ground - q.y))) - 0.5) - 0.44));
            room *= 1.0 - 0.7 * exp(-pow(q.x / (0.12 * H), 2.0) - pow((q.y - ground) / (0.018 * H), 2.0));
        }
        room *= 0.45 + 0.55 * smoothstep(0.0, -0.05 * H, open);
        col = mix(col, room, inside(open));
    }

    if (arcade) {
        float roof = 0.70, x = p.x;
        // Night over the roof, with the moon rising behind it.
        vec3 night = mix(vec3(0.05, 0.13, 0.30), LAPIS * 0.35, smoothstep(0.65, 1.15, p.y)) + 0.8 * stars(p);
        vec2 m = p - vec2(-0.36, 0.80);
        night += vec3(0.16, 0.24, 0.36) * exp(-length(m) * 2.6);
        night = mix(night, MOON * (0.82 + 0.20 * fbm(m * 7.0 + 4.0)), inside(length(m) - 0.235));
        night += vec3(0.75, 0.84, 0.95) * snow(p, 0.0) * 0.5;
        col = mix(col, night, inside(roof - p.y));
        float drift = 0.030 + 0.022 * noise(vec2(x * 7.0, 1.0));
        col = mix(col, vec3(0.72, 0.82, 0.93), inside(max(p.y - roof - 0.016 * noise(vec2(x * 4.0, 9.0)), roof - drift - p.y)));
        // Paved court in front.
        float court = -0.755;
        if (p.y < court) {
            float z = 0.16 / (0.02 + court - p.y);
            vec2 s = fract(vec2(p.x * z, z) * 2.2) - 0.5;
            vec3 stone = vec3(0.030, 0.050, 0.095) + vec3(0.03, 0.05, 0.08) * smoothstep(0.06, 0.02, 0.5 - max(abs(s.x), abs(s.y)));
            col = (stone + vec3(0.34, 0.15, 0.04) * exp(-(court - p.y) * 9.0) * (0.55 + 0.45 * cos(q.x / W * 6.2832))) * warmth;
        }
    }

    // One silk per row: behind the dancer, in front of the arch.
    vec4 silk = weave(q + vec2((cell.x + 0.5 - hs_grid.z * 0.5) * W, 0.10 * H), cell.y);
    col = mix(col, silk.rgb, silk.a);

    float mirror = mod(arcade ? cell.x : cell.y, 2.0) < 0.5 ? 1.0 : -1.0;
    Dress dress = Dress(vec3(0.030, 0.022, 0.045), vec3(0.030, 0.085, 0.21), vec3(0.045, 0.115, 0.27), vec3(0.016, 0.026, 0.085), vec3(0.03, 0.07, 0.14), vec3(0.80, 0.30, 0.07),
        vec3(0.42, 0.17, 0.04), GOLD * 0.7, GOLD * 0.7, 0.0, 1.0);
    vec4 her = dancer(vec2(q.x * mirror, q.y), int(voice), hs_size, dress);
    col = mix(col, her.rgb, her.a);

    // A second pass of the silk crosses low in front of her.
    vec4 veil = weave(vec2(-(q.x + (cell.x + 0.5 - hs_grid.z * 0.5) * W) + 0.31, q.y * 1.15 + 0.31 * H), cell.y + 1.0);
    col = mix(col, veil.rgb, veil.a * 0.9);

    col += (EMBER + GOLD) * embers(p) * 0.5 * (0.6 + 0.6 * hs_spark) * (arcade ? smoothstep(0.55, 0.1, p.y) : 1.0);
    col += vec3(0.80, 0.88, 0.96) * snow(whole + 5.3, 0.6) * 0.40;
    col = mix(col, vec3(0.62, 0.79, 0.93), 0.55 * frost(whole, hs_half));
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
