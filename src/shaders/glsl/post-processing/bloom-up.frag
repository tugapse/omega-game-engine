#version 300 es
precision highp float;

// Doubles a picture, smoothed by a 3 x 3 tent, to be mixed over the next size.
in vec2 v_uv;
uniform sampler2D u_screenTexture;
uniform vec2 u_texel;
uniform float u_scatter;    // how much of it shows over the sharper one
out vec4 fragColor;

vec3 at(float x, float y) {
    return texture(u_screenTexture, v_uv + vec2(x, y) * u_texel).rgb;
}

void main() {
    vec3 color = at(0.0, 0.0) * 4.0
               + (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 2.0
               + at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
    fragColor = vec4(color / 16.0, u_scatter);
}
