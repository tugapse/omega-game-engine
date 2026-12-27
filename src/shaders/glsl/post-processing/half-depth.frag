#version 300 es
precision highp float;

// One pixel in four of a depth, always the same one of them.
uniform highp sampler2D u_depth;
out vec4 fragColor;

void main() {
    fragColor = vec4(0.0);
    gl_FragDepth = texelFetch(u_depth, ivec2(gl_FragCoord.xy) * 2, 0).r;
}
