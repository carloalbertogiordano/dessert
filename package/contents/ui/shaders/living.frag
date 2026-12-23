#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix; float qt_Opacity;
    float y0; float span; float s; float front; float slip; float spare; float cover; float veil; float shadow; float rip; float rake;
    vec4 high; vec4 low; vec2 near; vec2 size; vec3 lit; vec3 dark; vec4 av0; vec4 av1; vec4 av2;
} ub;
layout(binding = 1) uniform sampler2D src;
layout(binding = 2) uniform sampler2D clouds;
// The living skin of the dunes, laid over them: cloud shadows, creeping ripples, sand avalanches. All the noise is worked out once, in clouds.frag and ripples.frag.
// src of the back chains: r = depth layer (40 per layer + 20), g = 1 on faces turned to the right, a = coverage; of the front dune: see ripples.frag
float lh21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float lnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(lh21(i), lh21(i + vec2(1, 0)), f.x), mix(lh21(i + vec2(0, 1)), lh21(i + vec2(1, 1)), f.x), f.y);
}
vec4 over(vec4 dst, vec3 c, float a) { a = clamp(a, 0.0, 1.0); return vec4(c * a + dst.rgb * (1.0 - a), a + dst.a * (1.0 - a)); }
// a slide: a small bite under the crest, a thin sheet that spreads as it runs, and a lobed toe where it stops. Barely another tone of the same sand
vec4 slide(vec4 acc, vec2 px, vec4 av, vec3 lit, vec3 dark) {
    if (av.z < 0.0) return acc;
    vec2 p = px - av.xy;
    float q = p.y, side = p.x - 0.34 * q, age = av.z, big = 0.55 + 0.75 * lh21(vec2(av.w, 3.0));
    if (q < -3.0 || q > 300.0 || abs(side) > 60.0) return acc;
    float run = 1.0 - exp(-age * 0.32), head = 190.0 * big * run;
    side += 9.0 * (lnoise(vec2(q / 60.0, av.w)) - 0.5);
    float w = big * (5.0 + 0.10 * q + 5.0 * (lnoise(vec2(q / 26.0, av.w + 9.0)) - 0.5)), u = side / max(w, 1.0);
    float toe = head * (1.0 - 0.22 * u * u) - 16.0 * lnoise(vec2(side / 7.0, av.w + 5.0));      // fingers, some further than others
    float m = smoothstep(1.0, 0.45, abs(u)) * smoothstep(toe + 3.0, toe - 10.0, q) * smoothstep(-1.0, 5.0, q);
    float fresh = smoothstep(0.0, 1.0, age) * exp(-age / 30.0), moving = exp(-age * 0.32);
    float grain = lnoise(vec2(side / 1.3, q / 16.0 - age * 11.0 * moving));
    float bite = smoothstep(9.0 * big, 2.0, length(vec2(side * 0.7, q - 3.0))) * smoothstep(-2.0, 1.0, q);      // what is missing at the top
    float rim = m * smoothstep(toe - 16.0, toe - 3.0, q);
    acc = over(acc, lit, fresh * m * (0.10 + 0.20 * grain + 0.22 * grain * moving));
    acc = over(acc, dark, fresh * 0.16 * rim);
    return over(acc, dark, fresh * 0.34 * bite);
}
// cloud shadows on the ground plane: slower far away, bent by the faces
vec4 shade(vec4 c, vec2 uv, float layer, float face) {
    if (ub.shadow <= 0.0) return c;
    float z = mix(4.2, 1.0, pow(clamp(layer / 4.0, 0.0, 1.0), 0.75));
    vec4 is = max(1.0 - abs(vec4(0.0, 1.0, 2.0, 3.0) - layer), 0.0); vec2 r = vec2(dot(is, ub.high), dot(is, ub.low)) + ub.near * step(3.5, layer);
    float v = clamp((uv.y - r.x) / max(r.y - r.x, 0.001), 0.0, 1.0);
    float n = texture(clouds, vec2((1.25 * z * uv.x + 0.10 * face + ub.slip) / (1.25 * z + 0.1 + ub.spare), (layer + (0.5 + 159.0 * v) / 160.0) / 5.0)).r;
    float th = mix(0.72, 0.40, ub.cover);
    float sh = smoothstep(th - 0.02, th + 0.10, n) * (0.75 + 0.25 * smoothstep(th, th + 0.3, n));      // soft edge, denser core
    // shade is sand without sun, not violet paint: keep some of its own colour
    c = over(c, mix(ub.dark, ub.lit * 0.62, 0.45), ub.shadow * sh * (1.0 - ub.veil));
    // overcast: no edges any more; both faces sink towards one dull tone, with thicker cloud drifting over
    return over(c, mix(ub.dark, ub.lit * 0.70, 0.55), ub.veil * ub.shadow * (0.72 + 0.5 * smoothstep(0.3, 0.8, n)));
}
vec4 back(vec2 uv, vec4 m) { return m.a < 0.02 ? vec4(0.0) : shade(vec4(0.0), uv, floor((m.r / m.a * 255.0 - 20.0) / 40.0 + 0.5), m.g / m.a) * m.a; }
void main() {
    vec2 at = qt_TexCoord0, uv = vec2(at.x, ub.y0 + at.y * ub.span);
    vec4 m = texture(src, at);
    if (ub.front > 0.5) {
        if (m.a < 0.02) { fragColor = vec4(0.0); return; }
        float r = fract(m.r + ub.rip), k = 1.25 * ub.rake * m.g; vec4 c = vec4(0.0);
        c = over(c, ub.dark, k * 0.30 * smoothstep(0.55, 0.8, r) * smoothstep(1.0, 0.86, r));      // steep little lee side
        c = over(c, ub.lit * 1.12, k * 0.26 * smoothstep(0.1, 0.45, r) * smoothstep(0.62, 0.5, r));
        if (m.b > 0.5) { vec2 px = uv * ub.size / ub.s; c = slide(c, px, ub.av0, ub.lit, ub.dark); c = slide(c, px, ub.av1, ub.lit, ub.dark); c = slide(c, px, ub.av2, ub.lit, ub.dark); }
        fragColor = shade(c, uv, 4.0, m.b) * m.a * ub.qt_Opacity; return;
    }
    vec2 e = vec2(0.0, 1.5 / (ub.size.y * ub.span));
    vec4 a = texture(src, at - e), b = texture(src, at + e);      // what lies above and below this pixel
    float ra = a.r / max(a.a, 0.01), rb = b.r / max(b.a, 0.01), d = rb - ra;
    if (a.a > 0.98 && b.a > 0.98 && abs(d) > 0.06) { fragColor = mix(back(uv, a), back(uv, b), clamp((m.r - ra) / d, 0.0, 1.0)) * ub.qt_Opacity; return; }
    if (b.a > 0.98 && m.a < 0.98) m = b * m.a;                    // crest against the sky
    fragColor = back(uv, m) * ub.qt_Opacity;
}
