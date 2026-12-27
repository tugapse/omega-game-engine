#version 300 es
precision highp float;

// Smooths the noise of the shade along one axis, never across an edge: only
// points about as far from the camera count.
uniform highp sampler2D u_shade;   // how open, and how far
uniform ivec2 u_axis;
out vec4 fragColor;

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy), last = textureSize(u_shade, 0) - 1;
    vec2 centre = texelFetch(u_shade, pixel, 0).rg;
    float sum = 0.0, all = 0.0;
    for (int i = -3; i <= 3; i++) {
        vec2 there = texelFetch(u_shade, clamp(pixel + u_axis * i, ivec2(0), last), 0).rg;
        float weight = (4.0 - abs(float(i))) * max(1.0 - abs(there.g - centre.g) / (0.03 * centre.g + 0.02), 0.0);
        sum += there.r * weight;
        all += weight;
    }
    fragColor = vec4(sum / all, centre.g, 0.0, 1.0);
}
