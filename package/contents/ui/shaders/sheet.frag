#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// saltation: a thin sheet of grains running just inside the crest of the front dune (found from its alpha)
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float t; float dir; float power; float y0; float span; vec2 size; float s; vec4 sand; } ub;
layout(binding = 1) uniform sampler2D src;
void main() {
    vec2 uv = vec2(qt_TexCoord0.x, ub.y0 + qt_TexCoord0.y * ub.span);
    float px = ub.span / ub.size.y * ub.s, in0 = texture(src, uv).a;
    float band = 0.0;
    for (int i = 1; i <= 4; i++) band += (in0 - texture(src, uv - vec2(0.0, px * 5.0 * float(i))).a) * 0.25;
    vec2 q = qt_TexCoord0 * ub.size / ub.s;
    float x = q.x * ub.dir - ub.t * 240.0;
    float n = vnoise(vec2(x / 34.0, q.y / 1.6)) * (0.4 + 0.9 * vnoise(vec2(x / 210.0, 5.0)));
    float a = max(band, 0.0) * ub.power * smoothstep(0.42, 0.8, n) * 0.55;
    fragColor = vec4(ub.sand.rgb, 1.0) * a * ub.qt_Opacity;
}
