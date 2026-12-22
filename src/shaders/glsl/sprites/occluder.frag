#version 300 es
precision highp float;

// How much a 2D shadow caster blocks the light here: the alpha of its picture
// (sprites and tiles, placed by the frame's uv scale and offset), or all of it
// (sprite shapes). Masks are blended with MAX.
uniform sampler2D u_mainTex;
uniform vec2 u_uvScale;
uniform vec2 u_uvOffset;
uniform int u_textured;

in vec2 v_uv;
out vec4 fragColor;

void main() {
    float a = u_textured == 1 ? texture(u_mainTex, v_uv * u_uvScale + u_uvOffset).a : 1.0;
    if (a < 0.05) discard;
    fragColor = vec4(a);
}
