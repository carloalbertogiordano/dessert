#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix; float qt_Opacity;
    float fa; float fb; float fmix; float glow; float open; float pour; float t; float front;
    vec3 sand; vec3 lit; vec3 dark; vec3 tooth;
} ub;
layout(binding = 1) uniform sampler2D src;
// The Cave of Wonders. The atlas holds seven positions of the jaw, six grey maps each: light, ambient, fire, cover, near side, teeth.
// front 0 = the whole head, 1 = only what stands in front of whoever walks in
const vec2 ATLAS = vec2(2280.0, 1960.0), HEAD = vec2(760.0, 350.0), JAW = vec2(260.0, 210.0), AT = vec2(140.0, 140.0);
float tile(float i, float m, vec2 p) {
    vec2 q = p - AT, o = vec2(mod(m, 3.0) * HEAD.x, floor(m / 3.0) * HEAD.y);
    if (i < 5.5 && all(greaterThan(q, vec2(0.0))) && all(lessThan(q, JAW))) return textureLod(src, (vec2(m * JAW.x, 700.0 + i * JAW.y) + clamp(q, vec2(0.5), JAW - 0.5)) / ATLAS, 0.0).r;
    return textureLod(src, (o + clamp(p, vec2(0.5), HEAD - 0.5)) / ATLAS, 0.0).r;
}
float map(float m, vec2 p) { return mix(tile(ub.fa, m, p), tile(ub.fb, m, p), ub.fmix); }
float halo(vec2 p, vec2 c, float r) { return max(0.0, 1.0 - length(p - c) / r); }
void main() {
    vec2 p = qt_TexCoord0 * HEAD; float low = HEAD.y - p.y, u = p.x - 330.0;
    float cov = map(3.0, p) * clamp((750.0 - p.x) / 130.0, 0.0, 1.0), l = pow(min(1.0, map(0.0, p) * 1.25), 0.8), a = 0.35 + 0.65 * map(1.0, p);
    float fire = map(2.0, p), near = map(4.0, p), tt = map(5.0, p), fe = min(1.0, fire * 2.2);
    cov *= max(clamp(low / 12.0, 0.0, 1.0), max(tt, fe));      // the foot melts into the dune
    vec3 c = mix(ub.dark, ub.lit, l) * a; c = mix(ub.sand, c, min(1.0, low / 34.0));
    c = mix(c, ub.tooth * (0.35 + 0.65 * l) * (0.5 + 0.5 * a), tt);
    // sand running off the skull while it moves
    float id = floor(u / 4.6), h = fract(sin(id * 12.99) * 43758.5), crown = 312.0 - pow(abs(id * 4.6 + 10.0) / 165.0, 3.0) * 130.0, y = crown * (1.0 - fract(ub.t * (0.8 + 0.6 * h) + h * 7.0));
    float run = step(abs(u + 5.0), 135.0) * step(y - 10.0 - 16.0 * h, low) * step(low, y) * step(fract(u / 4.6), 0.3);
    c = mix(c, mix(ub.sand, vec3(1.0, 0.94, 0.82), 0.45), 0.36 * ub.pour * run);
    if (ub.front > 0.5) {
        float g = 0.4 * ub.glow * halo(p, vec2(330.0, 117.0), 70.0), al = cov * near * (1.0 - fe);
        fragColor = vec4(mix(c, vec3(1.0, 0.28, 0.11), g) * al, al) * ub.qt_Opacity; return;
    }
    vec3 f = fire < 0.6 ? mix(vec3(0.35, 0.03, 0.04), vec3(0.965, 0.306, 0.10), fire / 0.6) : mix(vec3(0.965, 0.306, 0.10), vec3(1.0, 0.84, 0.47), (fire - 0.6) / 0.4);
    c = mix(c, mix(vec3(0.10, 0.03, 0.04), f, min(1.0, ub.glow)), fe);
    float g = ub.glow * max(max(0.5 * halo(p, vec2(330.0, 117.0), 70.0), 0.45 * halo(p, vec2(206.0, 110.0), 44.0)), 0.34 * ub.open * halo(p, vec2(270.0, 280.0), 170.0)) * (1.0 - 0.7 * fe);
    vec4 o = vec4(c * cov, cov); fragColor = vec4(vec3(1.0, 0.28, 0.11) * g + o.rgb * (1.0 - g), g + o.a * (1.0 - g)) * ub.qt_Opacity;
}
