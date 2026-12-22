#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix; float qt_Opacity;
    float y0; float span; float s; float front; float drift; float cover; float veil; float shadow; float rip; float rake;
    vec2 size; vec3 crest; vec3 lit; vec3 dark; vec4 av0; vec4 av1; vec4 av2;
} ub;
layout(binding = 1) uniform sampler2D src;
// The living skin of the dunes, laid over them: cloud shadows, creeping ripples, sand avalanches.
// map: r = depth layer (40 per layer + 20), g = 1 on faces turned to the right, a = coverage
float lh21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float lnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(lh21(i), lh21(i + vec2(1, 0)), f.x), mix(lh21(i + vec2(0, 1)), lh21(i + vec2(1, 1)), f.x), f.y);
}
vec4 over(vec4 dst, vec3 c, float a) { a = clamp(a, 0.0, 1.0); return vec4(c * a + dst.rgb * (1.0 - a), a + dst.a * (1.0 - a)); }
vec4 slide(vec4 acc, vec2 px, vec4 av, vec3 lit, vec3 dark) {
    if (av.z < 0.0) return acc;
    vec2 p = px - av.xy;                                   // px from the start of the slide
    float q = p.y, side = p.x - 0.34 * q, age = av.z;
    float head = 250.0 * (1.0 - exp(-age * 0.2)) * (0.7 + 0.5 * lh21(vec2(av.w, 3.0)));
    side += 7.0 * (lnoise(vec2(q / 45.0, av.w)) - 0.5);      // it wanders a little on its way down
    float w = 2.5 + 0.05 * q + 6.0 * smoothstep(head - 70.0, head - 12.0, q) + 5.0 * (lnoise(vec2(q / 21.0, av.w + 9.0)) - 0.5);
    w = max(w, 2.0);
    float front = head - 0.09 * side * side + 9.0 * (lnoise(vec2(side / 6.0, av.w)) - 0.5);      // rounded, lobed toe
    float m = smoothstep(w, w - 2.5, abs(side)) * smoothstep(front + 2.0, front - 3.0, q) * smoothstep(-1.0, 4.0, q);
    float fresh = smoothstep(0.0, 0.8, age) * exp(-age / 22.0);
    float moving = exp(-age * 0.2);
    float grain = lnoise(vec2(side / 1.7, q / 22.0 - age * 9.0 * moving));
    acc = over(acc, dark, 0.5 * fresh * m * smoothstep(w - 4.5, w - 1.0, abs(side)));      // the levees at the edges
    return over(acc, lit, fresh * m * smoothstep(w, w - 4.0, abs(side)) * (0.22 + 0.45 * grain));
}
vec4 living(vec2 uv, vec4 m, vec2 size, float s, float front, float drift, float cover, float veil, float shadow, float rip, float rake,
            vec3 crest, vec3 lit, vec3 dark, vec4 av0, vec4 av1, vec4 av2) {
    if (m.a < 0.02) return vec4(0.0);
    float layer = (m.r / m.a * 255.0 - 20.0) / 40.0, face = m.g / m.a;
    vec4 c = vec4(0.0);
    vec2 px = uv * size / s;                               // 1080p pixels
    if (front > 0.5) {
        // ripples on the windward face: parallel to the crest, wider apart towards the viewer
        float u = clamp(uv.x / crest.x, 0.0, 1.0);
        float yc = mix(crest.z, crest.y, u * u * (1.6 - 0.6 * u));
        float d = max(0.0, (uv.y - yc) * size.y / s + 40.0);
        float ph = 15.0 * log(1.0 + d / 75.0) + 1.5 * lnoise(px / vec2(120.0, 40.0)) + 0.35 * lnoise(px / vec2(26.0, 9.0)) + px.x / 520.0;
        float r = fract(ph + rip);
        float patchy = 0.25 + 0.9 * smoothstep(0.25, 0.75, lnoise(px / vec2(260.0, 90.0) + 7.0));
        float k = rake * patchy * (1.0 - face) * smoothstep(20.0, 75.0, d);
        c = over(c, dark, k * 0.30 * smoothstep(0.55, 0.8, r) * smoothstep(1.0, 0.86, r));    // steep little lee side
        c = over(c, lit * 1.12, k * 0.26 * smoothstep(0.1, 0.45, r) * smoothstep(0.62, 0.5, r));
        if (face > 0.5) { c = slide(c, px, av0, lit, dark); c = slide(c, px, av1, lit, dark); c = slide(c, px, av2, lit, dark); }
    }
    // cloud shadows on the ground plane: long low shapes, squashed by the grazing view, slower far away, bent by the faces
    if (shadow > 0.0) {
        float z = mix(4.2, 1.0, pow(clamp(layer / 4.0, 0.0, 1.0), 0.75));
        vec2 g = vec2((uv.x - 0.5) * z * 1.25 - drift + 0.10 * face, layer * 0.9 + (uv.y - 0.55) * z * 5.5);
        g += 0.22 * vec2(lnoise(g * vec2(2.3, 1.6) + 3.0), lnoise(g * vec2(2.9, 1.4) + 17.0)) + 0.05 * vec2(lnoise(g * 9.0), lnoise(g * 9.0 + 31.0));
        float n = 0.72 * lnoise(g * vec2(1.25, 0.62)) + 0.28 * lnoise(g * vec2(3.1, 1.5) + 11.0);
        float th = mix(0.72, 0.40, cover);
        float sh = smoothstep(th - 0.02, th + 0.10, n) * (0.75 + 0.25 * smoothstep(th, th + 0.3, n));      // soft edge, denser core
        // shade is sand without sun, not violet paint: keep some of its own colour
        c = over(c, mix(dark, lit * 0.62, 0.45), shadow * sh * (1.0 - veil));
        // overcast: no edges any more; both faces sink towards one dull tone, with thicker cloud drifting over
        c = over(c, mix(dark, lit * 0.70, 0.55), veil * shadow * (0.72 + 0.5 * smoothstep(0.3, 0.8, n)));
    }
    return c * m.a;
}

vec4 skin(vec2 uv, vec4 m) {
    return living(uv, m, ub.size, ub.s, ub.front, ub.drift, ub.cover, ub.veil, ub.shadow, ub.rip, ub.rake,
                  ub.crest, ub.lit, ub.dark, ub.av0, ub.av1, ub.av2);
}
void main() {
    vec2 uv = vec2(qt_TexCoord0.x, ub.y0 + qt_TexCoord0.y * ub.span);
    vec4 m = texture(src, uv);
    if (ub.front < 0.5) {
        vec2 e = vec2(0.0, 1.5 / ub.size.y);
        vec4 a = texture(src, uv - e), b = texture(src, uv + e);      // what lies above and below this pixel
        float ra = a.r / max(a.a, 0.01), rb = b.r / max(b.a, 0.01), d = rb - ra;
        if (a.a > 0.98 && b.a > 0.98 && abs(d) > 0.06) {
            fragColor = mix(skin(uv, a), skin(uv, b), clamp((m.r - ra) / d, 0.0, 1.0)) * ub.qt_Opacity;
            return;
        }
        if (b.a > 0.98 && m.a < 0.98) m = b * m.a;                    // crest against the sky
    }
    fragColor = skin(uv, m) * ub.qt_Opacity;
}
