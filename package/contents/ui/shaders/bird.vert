#version 440
// A bird painted flat from above, bent into 3D: wings curve along their length, then bank, heading and view from below.
layout(location = 0) in vec4 qt_Vertex;
layout(location = 1) in vec2 qt_MultiTexCoord0;
layout(location = 0) out vec2 uv;
layout(location = 1) out float shade;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix; float qt_Opacity;
    float k; float a1; float a2; float fold; float heading; float bank; float body; float lightSide; float side;
} ub;
void main() {
    uv = qt_MultiTexCoord0;
    float f = (uv.x - 0.5) * 44.0, l = (uv.y - 0.5) * 60.0;
    float lb = clamp(l, -ub.body, ub.body), r = abs(l - lb), s = l < 0.0 ? -1.0 : 1.0;
    float lh = 0.0, z = 0.0, a = ub.a1;
    for (int i = 0; i < 10; i++) {                     // integrate the curved wing outwards
        a = mix(ub.a1, ub.a2, smoothstep(0.15, 1.0, r * (float(i) + 0.5) / 10.0 / 26.0));
        lh += cos(a) * r / 10.0; z += sin(a) * r / 10.0;
    }
    float t = r / 26.0;
    lh *= 1.0 - 0.22 * ub.fold * t;                    // the wrist folds on the upstroke
    f += ub.fold * (3.0 * sin(min(t, 1.0) * 3.14) - 7.0 * t * t);
    float cb = cos(ub.bank), sb = sin(ub.bank), ch = cos(ub.heading), sh = sin(ub.heading);
    float l2 = s * lh * cb - z * sb, u2 = s * lh * sb + z * cb;
    const float E = 0.42;
    vec2 off = vec2(f * ch - l2 * sh, (f * sh + l2 * ch) * E - u2 * 0.92);
    vec2 ax = vec2(ch, sh * E);                        // the body is round: always its full width on screen
    off += vec2(-ax.y, ax.x) / max(length(ax), 0.3) * lb;
    shade = r > 0.0 ? clamp((s * sin(a) * cb + sb) * sh * ub.lightSide + 0.35 * sin(a), -1.0, 1.0) : 0.0;
    gl_Position = ub.qt_Matrix * vec4(vec2(ub.side * 0.5) + off * ub.k, 0.0, 1.0);
}
