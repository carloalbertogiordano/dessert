#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// What never changes in the ripples of the front dune, worked out once: r = phase, g = 0.8 of the strength, b = 1 on the face turned to the right, a = coverage
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float y0; float span; float s; vec2 size; vec3 crest; } ub;
layout(binding = 1) uniform sampler2D src;
void main() {
    vec4 m = texture(src, qt_TexCoord0); if (m.a < 0.02) { fragColor = vec4(0.0); return; }
    vec2 uv = vec2(qt_TexCoord0.x, ub.y0 + qt_TexCoord0.y * ub.span), px = uv * ub.size / ub.s;      // 1080p pixels
    float face = m.g / m.a;
    // parallel to the crest, wider apart towards the viewer
    float u = clamp(uv.x / ub.crest.x, 0.0, 1.0), yc = mix(ub.crest.z, ub.crest.y, u * u * (1.6 - 0.6 * u)), d = max(0.0, (uv.y - yc) * ub.size.y / ub.s + 40.0);
    float ph = 15.0 * log(1.0 + d / 75.0) + 1.5 * vnoise(px / vec2(120.0, 40.0)) + 0.35 * vnoise(px / vec2(26.0, 9.0)) + px.x / 520.0;
    float patchy = 0.25 + 0.9 * smoothstep(0.25, 0.75, vnoise(px / vec2(260.0, 90.0) + 7.0));
    fragColor = vec4(fract(ph), 0.8 * patchy * (1.0 - face) * smoothstep(20.0, 75.0, d), face, m.a);
}
