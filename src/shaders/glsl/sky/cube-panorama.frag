#version 300 es
precision highp float;

// The six sides of a cubemap as one picture of the whole sky, laid out as
// panorama.glsl reads it: its middle towards -Z, its first row up.
uniform samplerCube u_cube;
uniform vec2 u_size;
out vec4 fragColor;

void main() {
    vec2 at = gl_FragCoord.xy / u_size;
    float turn = (at.x - 0.5) * 6.2831853, down = at.y * 3.14159265;
    vec3 color = textureLod(u_cube, vec3(sin(turn) * sin(down), cos(down), -cos(turn) * sin(down)), 0.0).rgb;
    // To linear: the picture is written as sRGB again.
    fragColor = vec4(mix(color / 12.92, pow((color + 0.055) / 1.055, vec3(2.4)), step(0.04045, color)), 1.0);
}
