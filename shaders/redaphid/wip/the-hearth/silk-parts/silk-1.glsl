// @fullscreen: true
// @mobile: true
// @tags: hearth, mosaic, fire, silk
// @name: hearth silk 1
// The veil dancer: one backlit dancer, one sheet of silk that crosses the whole picture.
#define DANCERS 1
#define SILKS 1
#define COLUMNS 96
//= common night dancer silk

const float FLOOR = -0.74;

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float warmth = 0.85 + 0.35 * hs_swell;

    // Night, moon and the far palace.
    vec3 col = mix(vec3(0.05, 0.17, 0.30), vec3(0.012, 0.022, 0.105), smoothstep(-0.2, 1.0, p.y));
    col += MOON * stars(p) * smoothstep(0.0, 0.5, p.y) * 0.8;
    vec2 m = p - vec2(0.0, 0.30);
    float r = length(m);
    float disc = inside(r - 0.40);
    float seas = fbm(m * 5.0 + 4.0);
    col = mix(col, mix(vec3(1.0, 0.72, 0.36), vec3(0.93, 0.94, 0.86), smoothstep(-0.40, 0.10, m.y)) * (0.80 + 0.36 * (seas - 0.3)) * (1.0 - 0.18 * smoothstep(0.25, 0.4, r)), disc);
    col += vec3(0.10, 0.26, 0.38) * exp(-max(r - 0.40, 0.0) * 5.5) * (1.0 - disc);

    float roof = (p.y + 0.47) - skyline(p.x * 1.0);
    float wall = inside(roof * 0.7);
    vec3 stone = mix(vec3(0.30, 0.13, 0.045), vec3(0.020, 0.045, 0.12), smoothstep(-0.55, -0.12, p.y));
    float bay = 0.145;
    vec2 a = vec2(mod(p.x + bay * 0.5, bay) - bay * 0.5, p.y + 0.62);
    float arch = max(abs(a.x) - 0.045, a.y - 0.13 + abs(a.x) * abs(a.x) * 30.0);
    stone = mix(stone, vec3(0.75, 0.33, 0.08) * (0.55 + 0.3 * noise(vec2(floor((p.x + bay * 0.5) / bay) * 7.0, hs_time * 0.5))), inside(arch) * step(-0.62, p.y));
    col = mix(col, stone * warmth, wall);

    // The great fire stands behind her.
    vec2 f = p - vec2(0.0, FLOOR + 0.02);
    float fire = flame(f, 0.58, 1.02);
    col += vec3(0.75, 0.27, 0.05) * exp(-length(f * vec2(1.0, 0.8) - vec2(0.0, 0.16)) * 3.1) * 0.85 * warmth;
    col = col * (1.0 - 0.85 * smoothstep(0.05, 0.6, fire)) + fireColor(fire) * warmth * 1.1;

    // Tiled floor, lit from the fire.
    if (p.y < FLOOR) {
        float depth = 0.16 / (FLOOR + 0.16 - p.y);
        vec2 g = vec2(p.x * depth * 7.0, depth * 9.0);
        vec2 c = abs(fract(g) - 0.5);
        float line = smoothstep(0.42, 0.48, max(c.x, c.y)) + smoothstep(0.05, 0.0, abs(c.x + c.y - 0.36));
        float glowHere = exp(-length(vec2(p.x * 1.6, (FLOOR - p.y) * 1.9)) * 2.2);
        col = mix(vec3(0.02, 0.06, 0.13), vec3(0.03, 0.15, 0.19), noise(floor(g) * 3.7));
        col += vec3(0.95, 0.42, 0.10) * glowHere * (0.55 + 0.25 * line) * warmth;
        col += vec3(0.10, 0.09, 0.05) * line * depth;
        float shade = exp(-pow(p.x / 0.23, 2.0) - pow((p.y - FLOOR + 0.03) / 0.045, 2.0));
        col *= 1.0 - 0.75 * shade;
    }
    col += (EMBER + GOLD) * embers(p) * smoothstep(0.75, 0.0, length(p - vec2(0.0, -0.25))) * (0.7 + 0.6 * hs_spark);

    Silk silk = silkAt(p, 0, vec3(1.0, 0.47, 0.10), vec3(0.05, 0.50, 0.52));
    col = col * silk.backPass + silk.backGlow;

    // Her.
    vec4 box = hs_box[0];
    if (abs(p.x - box.x) < box.z && abs(p.y - box.y) < box.w) {
        const float S = 0.74;
        float body = bodyDist(p, 0, S);
        vec4 cloth = skirtAt(p, 0, S);
        float figure = smin(body, cloth.x, 0.02 * S);

        float around = asin(clamp(cloth.y, -1.0, 1.0)) + cloth.w;
        float pleat = pow(0.5 + 0.5 * sin(around * 11.0 + sin(cloth.z * 3.0 + cloth.w) * 0.9), 2.0);
        float sheer = smoothstep(0.35, 1.0, cloth.z);
        vec3 skirt = mix(vec3(0.018, 0.035, 0.11) + vec3(0.02, 0.10, 0.17) * pleat * (0.35 + 0.65 * cloth.z), vec3(0.85, 0.30, 0.06), sheer * (0.12 + 0.55 * pleat) * (1.0 - 0.45 * abs(cloth.y)));
        skirt += GOLD * smoothstep(0.022, 0.012, abs(cloth.z - 0.955)) * 0.75;
        skirt += GOLD * smoothstep(0.010, 0.004, abs(cloth.z - 0.90)) * 0.45;
        vec3 inkCol = vec3(0.022, 0.030, 0.075);
        vec3 her = mix(inkCol, GOLD * (0.75 + 0.4 * hs_spark), bangles(p, 0, S));
        her = mix(her, skirt, inside(cloth.x) * smoothstep(0.02, 0.10, cloth.z));

        // Hip scarf with coins, and the rim of firelight and moonlight.
        float scarf = inside(cloth.x) * smoothstep(0.12, 0.13, cloth.z) * smoothstep(0.205, 0.195, cloth.z + 0.018 * cos(around * 14.0));
        float coin = smoothstep(0.35, 0.15, length(vec2(fract(around * 5.0) - 0.5, (cloth.z - 0.175) * 14.0)));
        her = mix(her, vec3(0.42, 0.17, 0.04) + GOLD * coin * (0.55 + 0.5 * hs_spark), scarf);
        float rim = smoothstep(-0.0085 * S, -0.001, figure);
        vec3 rimLight = mix(GOLD * 1.0, MOON * 0.75, smoothstep(-0.25, 0.25, p.y));
        her += rimLight * rim * 0.8;
        col = mix(col, her, inside(figure));
    }

    col = col * silk.frontPass + silk.frontGlow;
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
