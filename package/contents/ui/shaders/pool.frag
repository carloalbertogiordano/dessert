#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
// A pool and what grows beside it. src holds four bands painted once (lib/caravans.js, paintPond): palms, grass, bed, and where there is water.
// Here the wind moves the leaves, and the water mirrors them and whoever stands on the far shore
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix; float qt_Opacity;
    float k; float t; float wind; float axis; float shown; float deep;
    vec2 size; vec4 rows; vec4 tall; vec4 water; vec4 glint;
} ub;
layout(binding = 1) uniform sampler2D src;
layout(binding = 2) uniform sampler2D walkers;
// rows = where each band starts in src, tall = where it starts in this picture (px); the last one of size.y is the ground line
vec4 band(float row, float from, float to, vec2 p) { return p.y < from || p.y > to ? vec4(0.0) : texture(src, vec2(p.x / ub.size.x, (row + p.y - from) / ub.deep)); }
vec4 plants(vec2 p) {
    float h = (ub.tall.w - p.y) / ub.k, u = p.x / ub.k, A = 1.0 + 0.14 * ub.wind, w = smoothstep(30.0, 150.0, h);      // the crowns sway, the trunks hardly
    vec4 c = band(0.0, 0.0, ub.rows.y - 1.0, p + ub.k * A * w * vec2(0.35 * sin(ub.t * 1.7 + h * 0.03 + 1.0), sin(ub.t * 1.7 + u * 0.05)));
    float g = max(h, 0.0) / 34.0; p.x += ub.k * (1.0 + 0.09 * ub.wind) * g * g * sin(ub.t * 2.4 + u * 0.13);
    vec4 f = band(ub.rows.y, ub.tall.x, ub.tall.y - 1.0, p); return f + c * (1.0 - f.a);
}
void main() {
    vec2 p = qt_TexCoord0 * ub.size; vec4 c = vec4(0.0);
    if (p.y > ub.tall.z) {
        c = band(ub.rows.z, ub.tall.z, ub.size.y, p); float m = band(ub.rows.w, ub.tall.z, ub.size.y, p).r;
        if (m > 0.0) {
            vec2 q = vec2(p.x, 2.0 * ub.axis - p.y); vec4 r = plants(q);
            if (ub.shown > 0.0) { vec4 w = texture(walkers, vec2(p.x / ub.size.x, 1.0 - (ub.axis - q.y) / ub.shown)); r = w + r * (1.0 - w.a); }
            c.rgb = c.rgb * (1.0 - 0.5 * m * r.a) + 0.5 * m * r.rgb;
            // light lying on the ripples. water = middle, far shore, half width, depth
            float l = 0.0, thick = max(0.35, 0.65 * ub.k);
            for (int i = 0; i < 26; i++) {
                float n = float(i), f = fract(n * 0.618), v = 0.12 + 0.8 * fract(n * 0.37), dy = p.y - ub.water.y - v * ub.water.w; if (abs(dy) > thick + 1.0) continue;
                float s = sin(ub.t * (0.6 + 0.5 * f) + n * 2.4); if (s <= 0.0) continue;
                float dx = max(0.0, abs(p.x - ub.water.x - (f - 0.5) * 1.9 * ub.water.z - 5.0 * ub.k * sin(ub.t * 0.4 + n)) - (8.0 + 26.0 * v) * ub.k * s);
                l = max(l, clamp(thick + 0.5 - length(vec2(dx, dy)), 0.0, 1.0));
            }
            l *= m * ub.glint.a; c.rgb = c.rgb * (1.0 - l) + ub.glint.rgb * l;
        }
    }
    vec4 g = plants(p); fragColor = (g + c * (1.0 - g.a)) * ub.qt_Opacity;
}
