#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// Where the clouds are over the sand: one strip for each of the five chains, wider than the screen. The wind only slides along it (living.frag)
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float from; float back; float spare; vec4 high; vec4 low; vec2 near; } ub;
void main() {
    float y = qt_TexCoord0.y * 5.0, layer = min(floor(y), 4.0), rows = 160.0;
    float v = clamp(((y - layer) * rows - 0.5) / (rows - 1.0), 0.0, 1.0), z = mix(4.2, 1.0, pow(layer / 4.0, 0.75));
    vec4 is = max(1.0 - abs(vec4(0.0, 1.0, 2.0, 3.0) - layer), 0.0); vec2 r = vec2(dot(is, ub.high), dot(is, ub.low)) + ub.near * step(3.5, layer);
    vec2 g = vec2(-0.625 * z - ub.from - ub.back + qt_TexCoord0.x * (1.25 * z + 0.1 + ub.spare), layer * 0.9 + (mix(r.x, r.y, v) - 0.55) * z * 5.5);
    // long low shapes, squashed by the grazing view
    g += 0.22 * vec2(vnoise(g * vec2(2.3, 1.6) + 3.0), vnoise(g * vec2(2.9, 1.4) + 17.0)) + 0.05 * vec2(vnoise(g * 9.0), vnoise(g * 9.0 + 31.0));
    fragColor = vec4(0.72 * vnoise(g * vec2(1.25, 0.62)) + 0.28 * vnoise(g * vec2(3.1, 1.5) + 11.0), 0.0, 0.0, 1.0);
}
