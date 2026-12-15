#version 300 es
precision highp float;

#ifdef ALPHA_CUT
// Leaf cards: texels with less alpha than the cutoff cast no shadow.
uniform sampler2D u_mainTex;
uniform float u_alphaCutoff;
in vec2 v_uv;
#endif

void main() {
    // Only the depth is written (to the depth texture): no colour output.
#ifdef ALPHA_CUT
    if (texture(u_mainTex, v_uv).a < u_alphaCutoff) discard;
#endif
}
