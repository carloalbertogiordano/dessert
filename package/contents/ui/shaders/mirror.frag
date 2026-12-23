#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
// somebody upside down in a pool: only where its picture (pool.frag) says there is water. over = this quad on that picture, wet = where the band of the water starts
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float wet; vec4 cell; vec4 over; } ub;
layout(binding = 1) uniform sampler2D src;
layout(binding = 2) uniform sampler2D pool;
void main() {
    vec2 p = ub.over.xy + qt_TexCoord0 * ub.over.zw;
    float m = p.y < ub.wet || p.y > 1.0 || p.x < 0.0 || p.x > 1.0 ? 0.0 : texture(pool, p).r;
    fragColor = texture(src, ub.cell.xy + vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y) * ub.cell.zw) * (0.5 * m * ub.qt_Opacity);
}
