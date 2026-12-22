#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// camp fire: glow, smoke, flames and sparks. Units: 100 = a camel's height, origin at the fire, y up
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float t; float wind; vec2 box; } ub;
void main() {
    vec2 p = (qt_TexCoord0 - 0.5) * ub.box; p.y = -p.y;
    float t = ub.t, fl = 0.72 + 0.4 * vnoise(vec2(t * 5.0, 1.0));
    float r = length((p - vec2(0, 14)) * vec2(1.0, 1.1));
    vec3 col = vec3(1.0, 0.55, 0.22) * fl * (0.42 * exp(-r / 42.0) + 0.17 * exp(-r / 110.0)) * smoothstep(345.0, 200.0, r);
    float a = 0.35 * max(col.r, 0.0);
    // smoke: a noisy plume bent by the wind
    float u = clamp((p.y - 26.0) / 290.0, 0.0, 1.0);
    float xc = ub.wind * 6.5 * u * u * 3.0 + 9.0 * sin(u * 6.0 - t * 0.7) * u, wd = 5.0 + 34.0 * u;
    float d = exp(-pow((p.x - xc) / wd, 2.0)) * step(26.0, p.y) * (1.0 - u) * smoothstep(0.0, 0.1, u);
    d *= 0.35 + 0.9 * vnoise(vec2((p.x - xc) / 15.0, p.y / 24.0 - t * 1.1));
    d = clamp(d * 0.2, 0.0, 1.0);
    col = mix(col, vec3(0.72, 0.62, 0.58), d); a = mix(a, 1.0, d);
    // flames
    float y = p.y / (36.0 * (0.8 + 0.35 * vnoise(vec2(t * 3.0, 7.0))));
    if (y > -0.02 && y < 1.2) {
        float x = p.x - ub.wind * 0.35 * y * y * 3.0 - (vnoise(vec2(y * 2.6 - t * 3.2, 3.0)) - 0.5) * 13.0 * y;
        float w = 12.0 * sqrt(clamp(y * 5.0 + 0.45, 0.0, 1.0)) * pow(clamp(1.0 - y, 0.0, 1.0), 0.75);
        float q = 1.0 - abs(x) / max(w, 0.01);
        float m = smoothstep(0.0, 0.18, q) * step(0.0, p.y);
        vec3 f = mix(vec3(0.82, 0.33, 0.13), vec3(0.97, 0.64, 0.28), smoothstep(0.25, 0.5, q * (1.15 - y)));
        f = mix(f, vec3(1.0, 0.91, 0.68), smoothstep(0.5, 0.72, q * (1.1 - y)));
        col = mix(col, f, m); a = mix(a, 1.0, m);
    }
    for (int i = 0; i < 7; i++) {                      // sparks
        float fi = float(i), v = fract(t * (0.35 + 0.05 * fi) + fi * 0.173);
        vec2 c = vec2(ub.wind * v * v * 3.0 + 16.0 * sin(fi * 5.0 + v * 6.0) * v, 18.0 + 115.0 * v);
        float m = smoothstep(2.0, 0.8, length(p - c)) * (1.0 - v);
        col += vec3(1.0, 0.7, 0.36) * m; a = max(a, m);
    }
    fragColor = vec4(min(col, vec3(1.0)), clamp(a, 0.0, 1.0)) * ub.qt_Opacity;
}
