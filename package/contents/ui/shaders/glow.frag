#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf { mat4 qt_Matrix; float qt_Opacity; float on; float k; vec2 lamp; vec4 box; vec4 map; vec3 hue; } ub;
layout(binding = 1) uniform sampler2D src;
// What a lamp in the air lights up. on: 0 = the air around it, 1 = the back chains, 2 = the front dune (their maps: see living.frag)
// box: this item in px (x, y, w, h); map: the picture of the dunes in px; lamp in px; k: how strong. Light is added to what is there
float grain(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
void main() {
    vec2 px = ub.box.xy + qt_TexCoord0 * ub.box.zw, d = (px - ub.lamp) / (0.5 * ub.box.z);
    float a;
    if (ub.on < 0.5) { float r = length(d); a = 0.34 * pow(max(0.0, 1.0 - r), 2.6) + 0.16 * pow(max(0.0, 1.0 - 2.6 * r), 2.0); }
    else {
        vec4 m = texture(src, (px - ub.map.xy) / ub.map.zw);
        if (m.a < 0.02) { fragColor = vec4(0.0); return; }
        float right = ub.on > 1.5 ? step(0.5, m.b) : m.g / m.a, layer = ub.on > 1.5 ? 4.0 : floor((m.r / m.a * 255.0 - 20.0) / 40.0 + 0.5);
        float turned = mix(smoothstep(-0.3, 0.3, d.x) , smoothstep(0.3, -0.3, d.x), right);      // a face sees the lamp only when it looks that way
        a = 0.5 * exp(-5.0 * dot(d, d)) * max(0.0, 1.0 - dot(d, d)) * (0.28 + 0.72 * turned) * (ub.on > 1.5 ? 0.55 : 0.55 + 0.15 * layer) * m.a;
    }
    a = max(0.0, a * ub.k + (grain(px) - 0.5) / 255.0 * step(0.004, a * ub.k));
    fragColor = vec4(ub.hue * a, 0.0) * ub.qt_Opacity;
}
