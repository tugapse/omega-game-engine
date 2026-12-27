#version 300 es
precision highp float;

// Halves a picture with 13 samples in five overlapping squares, so that small
// bright things do not flicker as they move. The first time it also keeps
// only what is bright.
in vec2 v_uv;
uniform sampler2D u_screenTexture;
uniform vec2 u_texel;
uniform vec2 u_threshold;   // how bright, and how gently it starts
uniform bool u_first;
out vec4 fragColor;

vec3 at(float x, float y) {
    // Infinite light would spread to the whole picture.
    return clamp(texture(u_screenTexture, v_uv + vec2(x, y) * u_texel).rgb, 0.0, 60000.0);
}

// A square's share: less for a very bright one the first time, or one pixel would be a blob.
vec4 square(vec3 a, vec3 b, vec3 c, vec3 d, float share) {
    vec3 color = (a + b + c + d) * 0.25;
    float weight = u_first ? share / (1.0 + max(color.r, max(color.g, color.b))) : share;
    return vec4(color * weight, weight);
}

void main() {
    vec3 a = at(-2.0, 2.0), b = at(0.0, 2.0), c = at(2.0, 2.0);
    vec3 d = at(-2.0, 0.0), e = at(0.0, 0.0), f = at(2.0, 0.0);
    vec3 g = at(-2.0, -2.0), h = at(0.0, -2.0), i = at(2.0, -2.0);
    vec3 j = at(-1.0, 1.0), k = at(1.0, 1.0), l = at(-1.0, -1.0), m = at(1.0, -1.0);
    vec4 sum = square(j, k, l, m, 0.5) + square(a, b, d, e, 0.125) + square(b, c, e, f, 0.125)
             + square(d, e, g, h, 0.125) + square(e, f, h, i, 0.125);
    vec3 color = sum.rgb / sum.a;
    if (u_first) {
        float light = max(color.r, max(color.g, color.b)), knee = u_threshold.y;
        float gentle = clamp(light - u_threshold.x + knee, 0.0, 2.0 * knee);
        color *= max(light - u_threshold.x, gentle * gentle / (4.0 * knee)) / max(light, 1e-4);
    }
    fragColor = vec4(color, 1.0);
}
