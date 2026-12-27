#version 300 es
precision highp float;

// The most blurred thing before the focus in each square of the picture: how
// far around it something out of focus can spread.
uniform sampler2D u_small;
uniform int u_side;    // of a square (pixels)
out vec4 fragColor;

void main() {
    ivec2 corner = ivec2(gl_FragCoord.xy) * u_side, last = textureSize(u_small, 0) - 1;
    float most = 0.0;
    for (int y = 0; y < u_side; y += 2)
        for (int x = 0; x < u_side; x += 2) most = max(most, -texelFetch(u_small, min(corner + ivec2(x, y), last), 0).a);
    fragColor = vec4(most, 0.0, 0.0, 1.0);
}
