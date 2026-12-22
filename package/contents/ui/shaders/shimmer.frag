#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

// heat shimmer: the back dunes sampled again with a small rising wave, strongest in the middle of the band
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float t; float amp; float y0; float span; } ub;
layout(binding = 1) uniform sampler2D src;
void main() {
    float y = qt_TexCoord0.y, e = sin(3.14159 * y);
    float w = sin(y * 26.0 + ub.t * 5.0) + 0.6 * sin(y * 47.0 + ub.t * 7.3 + qt_TexCoord0.x * 30.0);
    vec4 c = texture(src, vec2(qt_TexCoord0.x + ub.amp * e * w, ub.y0 + y * ub.span));
    fragColor = c * ub.qt_Opacity;
}
