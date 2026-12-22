#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// sand streaming off a brink: streaks advected downwind inside a plume that lifts, then falls into the lee
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float t; float dir; float power; float seed; vec2 size; float s; vec4 sand; } ub;
void main() {
    float x = ub.dir > 0.0 ? qt_TexCoord0.x : 1.0 - qt_TexCoord0.x;
    float yh = (qt_TexCoord0.y - 0.45) * 1.4;                                  // in dune heights
    float dy = yh - (-0.16 * x + 0.5 * x * x), th = 0.035 + 0.2 * x;
    float env = smoothstep(0.0, 0.03, x) * pow(1.0 - x, 1.4) * exp(-dy * dy / (th * th));
    vec2 q = vec2(x * ub.size.x, qt_TexCoord0.y * ub.size.y) / ub.s + ub.seed * 57.0;
    float tt = ub.t * 150.0;
    float n = vnoise(vec2((q.x - tt) / 46.0, q.y / 2.2)) * 0.6 + vnoise(vec2((q.x - tt * 1.35) / 24.0, q.y / 1.5 + 40.0)) * 0.4;
    float puff = 0.45 + 0.9 * vnoise(vec2((q.x - tt * 0.8) / 130.0, ub.t * 0.5));  // sand leaves in bursts
    float a = env * ub.power * (0.16 + 0.75 * smoothstep(0.42, 0.78, n)) * puff;
    fragColor = vec4(ub.sand.rgb, 1.0) * clamp(a, 0.0, 0.75) * ub.qt_Opacity;
}
