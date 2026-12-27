#version 300 es
precision highp float;

// A quarter of a picture each way. The first time it goes from its colours to
// how bright they are, in stops: a mean of those is what the eye goes by.
in vec2 v_uv;
uniform sampler2D u_screenTexture;
uniform vec2 u_step;     // from a sample to the next: 4 by 4 of them fill a pixel
uniform bool u_first;
out vec4 fragColor;

void main() {
    float sum = 0.0;
    for (int i = 0; i < 16; i++) {
        vec3 color = textureLod(u_screenTexture, v_uv + (vec2(i & 3, i >> 2) - 1.5) * u_step, 0.0).rgb;
        sum += u_first ? log2(clamp(dot(color, vec3(0.2126, 0.7152, 0.0722)), 0.0005, 1000.0)) : color.r;
    }
    fragColor = vec4(sum / 16.0, 0.0, 0.0, 1.0);
}
