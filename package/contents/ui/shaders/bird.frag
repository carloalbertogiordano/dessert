#version 440
layout(location = 0) in vec2 uv;
layout(location = 1) in float shade;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix; float qt_Opacity;
    float k; float a1; float a2; float fold; float heading; float bank; float body; float lightSide; float side;
} ub;
layout(binding = 1) uniform sampler2D src;
void main() {
    vec4 c = texture(src, uv);
    c.rgb = clamp(c.rgb * (1.0 + 0.45 * shade), 0.0, c.a);
    fragColor = c * ub.qt_Opacity;
}
