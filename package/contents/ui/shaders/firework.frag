#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float t; float seed; float kind; float px; vec3 hue; vec3 core; } ub;
// One firework, t seconds after it opened. The item is a square from -1.25 to 1.25, 1 = how far the sparks go; px = one pixel in that measure.
// No sparks are counted: each pixel looks at the ray it lies on. kind: 0 = a ball, 1 = a willow whose sparks hang and fall, 2 = a ring. Light is added to what is there
float h(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
void main() {
    vec2 p = (qt_TexCoord0 - 0.5) * 2.5; float t = ub.t; bool willow = ub.kind > 0.5 && ub.kind < 1.5, ring = ub.kind > 1.5;
    float life = willow ? 3.6 : 2.3, open = 1.0 - exp(-(willow ? 1.9 : 2.8) * t), fall = (willow ? 0.075 : 0.05) * t * t, light = 0.0, white = 0.0;
    if (ring) p.y *= 1.9;
    for (int j = 0; j < 3; j++) {
        if (ring && j > 0) break;
        float f = j == 0 ? 1.0 : j == 1 ? 0.7 : 0.4, n = j == 0 ? 26.0 : j == 1 ? 19.0 : 11.0;
        float far = max(length(p), 1e-3); vec2 q = p - vec2(0.0, fall * min(1.0, far / max(f * open, 0.05)));      // the tips have fallen most
        float a = atan(q.y, q.x) / 6.28318 * n + h(vec2(ub.seed, float(j))), id = floor(a), r = length(q);
        float e = h(vec2(id < 0.0 ? id + n : id, ub.seed + float(j) * 7.0)), reach = f * open * (0.86 + 0.14 * e), side = (a - id - 0.5 - 0.3 * (e - 0.5)) / n * 6.28318 * r;
        float tail = (willow ? 0.75 : 0.3) * reach, w = max(0.0095, 1.2 * ub.px), along = smoothstep(reach - tail, reach, r) * step(r, reach);
        float glitter = mix(1.0, step(0.45, h(vec2(id, floor(t * 11.0) + e))), smoothstep(life * 0.45, life * 0.8, t));
        float line = exp(-side * side / (w * w)) * along * along * 0.9, head = exp(-(side * side + (r - reach) * (r - reach)) / (5.0 * w * w));
        light += (line + 1.7 * head) * glitter; white += head * glitter;
    }
    float fade = exp(-(willow ? 0.55 : 0.8) * t) * (1.0 - smoothstep(life * 0.6, life, t)), flash = exp(-dot(p, p) * 26.0) * exp(-7.0 * t), air = 0.2 * exp(-dot(p, p) * 3.2) * exp(-2.0 * t) * smoothstep(1.25, 0.9, length(p));
    vec3 c = mix(ub.hue, ub.core, clamp(0.35 * white + exp(-3.0 * t), 0.0, 0.85));
    fragColor = vec4(c * light * fade + vec3(1.0, 0.95, 0.85) * flash + ub.hue * air, 0.0) * ub.qt_Opacity;
}
