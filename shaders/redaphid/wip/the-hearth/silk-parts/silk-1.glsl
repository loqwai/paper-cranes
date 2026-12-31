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

// The wide picture ends in two lamplit pavilions; warm rooms against the cold night.
vec4 pavilion(vec2 p, float warmth) {
    float side = abs(p.x) - 1.42;
    if (abs(side) > 0.42 || p.y < FLOOR) return vec4(0);
    float top = 0.40;
    float wall = max(abs(side) - 0.40, p.y - top);
    if (wall > px) return vec4(0);
    vec2 q = vec2(side, p.y - FLOOR);
    vec2 g = fract(q / 0.12 + 0.5) - 0.5;
    float s = star8(g, 0.29);
    vec3 col = mix(vec3(0.022, 0.050, 0.16), vec3(0.03, 0.16, 0.21), inside(s * 0.12));
    col = mix(col, vec3(0.30, 0.20, 0.07), smoothstep(0.035, 0.015, abs(s)));
    float open = ogee(q, 0.265, 0.62);
    col = mix(col, GOLD * 0.75, inside(open - 0.028));
    col = mix(col, vec3(0.20, 0.08, 0.03), inside(open - 0.012));
    vec2 lamp = q - vec2(0.008 * sin(hs_time * 0.5), 0.72);
    vec3 room = mix(vec3(0.34, 0.09, 0.03), vec3(1.0, 0.56, 0.18), exp(-length(lamp * vec2(1.0, 0.75)) * 2.6));
    room *= 0.78 + 0.34 * smoothstep(0.03, -0.03, star8(fract(q / 0.075) - 0.5, 0.26)) * smoothstep(0.10, 0.35, q.y);
    room += vec3(1.0, 0.78, 0.42) * (smoothstep(0.034, 0.026, length(lamp * vec2(1.25, 0.8))) + 0.35 * exp(-length(lamp) * 11.0));
    room *= 1.0 - 0.8 * step(0.03, lamp.y) * smoothstep(0.004, 0.002, abs(lamp.x));
    col = mix(col, room * warmth, inside(open));
    col = mix(col, vec3(0.78, 0.87, 0.95), inside(top - 0.022 - 0.022 * noise(vec2(p.x * 16.0, 1.0)) - p.y));
    return vec4(col, inside(wall));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = picturePosition(fragCoord);
    float warmth = 0.85 + 0.35 * hs_swell;

    // Night, moon and the far palace.
    vec3 col = mix(vec3(0.05, 0.17, 0.30), vec3(0.012, 0.022, 0.105), smoothstep(-0.2, 1.0, p.y));
    col += MOON * stars(p) * smoothstep(0.0, 0.5, p.y) * 0.8;
    vec2 m = p - vec2(0.0, 0.30);
    float big = mix(0.40, 0.56, smoothstep(0.7, 1.5, hs_half));
    float r = length(m) * 0.40 / big;
    float disc = inside((r - 0.40) * big / 0.40);
    float seas = fbm(m * 2.0 / big + 4.0);
    col = mix(col, mix(vec3(1.0, 0.72, 0.36), vec3(0.93, 0.94, 0.86), smoothstep(-0.40, 0.10, m.y)) * (mix(0.90, 0.80, h_scene.y) + 0.36 * (seas - 0.3)) * (1.0 - 0.18 * smoothstep(0.25, 0.4, r)), disc);
    col += vec3(0.10, 0.26, 0.38) * exp(-max(r - 0.40, 0.0) * 5.5) * (1.0 - disc);

    float roof = (p.y + 0.47) - skyline(p.x * 1.0);
    float wall = inside(roof * 0.7);
    vec3 stone = mix(vec3(0.30, 0.13, 0.045), vec3(0.020, 0.045, 0.12), smoothstep(-0.55, -0.12, p.y));
    float bay = 0.145;
    vec2 a = vec2(mod(p.x + bay * 0.5, bay) - bay * 0.5, p.y + 0.62);
    float arch = max(abs(a.x) - 0.045, a.y - 0.13 + abs(a.x) * abs(a.x) * 30.0);
    stone = mix(stone, vec3(0.75, 0.33, 0.08) * (0.55 + 0.3 * noise(vec2(floor((p.x + bay * 0.5) / bay) * 7.0, hs_time * 0.5))), inside(arch) * step(-0.62, p.y));
    col = mix(col, stone * warmth, wall);
    col = mix(col, vec3(0.62, 0.74, 0.88), wall * smoothstep(0.030, 0.012, -roof + 0.012 * noise(vec2(p.x * 30.0, 2.0))) * step(-0.36, p.y));
    col += vec3(0.75, 0.84, 0.95) * snow(p, 0.0) * 0.55;
    vec4 rooms = pavilion(p, warmth);
    col = mix(col, rooms.rgb, rooms.a);

    // The great fire stands behind her.
    vec2 f = p - vec2(0.0, FLOOR + 0.02);
    float fire = flame(f, mix(0.58, 0.80, smoothstep(0.7, 1.5, hs_half)), 1.02 + 0.10 * hs_swell);
    col += vec3(0.75, 0.27, 0.05) * exp(-length(f * vec2(1.0, 0.8) - vec2(0.0, 0.16)) * 3.1) * 0.85 * warmth;
    col = col * (1.0 - 0.85 * smoothstep(0.05, 0.6, fire)) + fireColor(fire) * warmth * 1.1;

    // Tiled floor, lit from the fire.
    if (p.y < FLOOR) {
        float depth = 0.16 / (FLOOR + 0.16 - p.y);
        vec2 g = vec2(p.x * depth * 7.0, depth * 9.0);
        vec2 c = abs(fract(g) - 0.5);
        float line = smoothstep(0.42, 0.48, max(c.x, c.y)) + smoothstep(0.05, 0.0, abs(c.x + c.y - 0.36));
        float glowHere = exp(-length(vec2(p.x * mix(1.6, 1.0, smoothstep(0.7, 1.5, hs_half)), (FLOOR - p.y) * 1.9)) * 2.2);
        col = mix(vec3(0.02, 0.06, 0.13), vec3(0.03, 0.15, 0.19), noise(floor(g) * 3.7));
        col += vec3(0.95, 0.42, 0.10) * glowHere * (0.55 + 0.25 * line) * warmth;
        col += vec3(0.10, 0.09, 0.05) * line * depth;
        float shade = exp(-pow(p.x / 0.23, 2.0) - pow((p.y - FLOOR + 0.03) / 0.045, 2.0));
        col *= 1.0 - 0.75 * shade;
    }
    col += (EMBER + GOLD) * embers(p) * smoothstep(0.75, 0.0, length(p - vec2(0.0, -0.25))) * (0.7 + 0.6 * hs_spark);

    Silk silk = silkAt(p, 0, vec3(1.0, 0.47, 0.10), vec3(0.05, 0.50, 0.52));
    col = col * silk.backPass + silk.backGlow;

    Dress dress = Dress(vec3(0.030, 0.026, 0.050), vec3(0.040, 0.115, 0.27), vec3(0.055, 0.150, 0.34), vec3(0.022, 0.045, 0.14), vec3(0.03, 0.13, 0.22),
        vec3(0.85, 0.32, 0.07), vec3(0.62, 0.17, 0.04), GOLD, MOON * 0.7, -0.25, 0.25);
    vec4 her = dancer(p, 0, 0.74, dress);
    col = mix(col, her.rgb, her.a);

    col = col * silk.frontPass + silk.frontGlow;
    col += vec3(0.80, 0.88, 0.96) * snow(p + 5.3, 1.0) * 0.45;
    col = mix(col, vec3(0.62, 0.79, 0.93), 0.62 * frost(p, hs_half));
    fragColor = vec4(finish(col, fragCoord), 1.0);
}
