#version 300 es
precision highp float;

// One pixel: how many stops brighter (or darker, below 0) the view has to be,
// a little nearer each frame to what its light asks for.
uniform sampler2D u_light;    // 4 by 4 pixels: how bright, in stops
uniform sampler2D u_before;
uniform vec2 u_most;          // the most it darkens, and brightens (stops)
uniform float u_part;         // of the way there it goes now
out vec4 fragColor;

const float MID_GREY = -2.474;  // 0.18, in stops

void main() {
    float light = 0.0;
    for (int i = 0; i < 16; i++) light += texelFetch(u_light, ivec2(i & 3, i >> 2), 0).r / 16.0;
    float wanted = clamp(MID_GREY - light, -u_most.x, u_most.y);
    fragColor = vec4(u_part >= 1.0 ? wanted : mix(texelFetch(u_before, ivec2(0), 0).r, wanted, u_part), 0.0, 0.0, 1.0);
}
