#version 300 es
precision highp float;

uniform sampler2D u_mainTex;
// 0 when the prop has no texture.
uniform float u_textured;
uniform float u_alphaCutoff;

in vec3 v_normal;
in vec2 v_uv;
in float v_shade;

layout(location = 0) out vec4 o_color;
layout(location = 1) out vec4 o_normal;

void main() {
  vec4 texel = mix(vec4(1.0), texture(u_mainTex, v_uv), u_textured);
  if (texel.a < u_alphaCutoff) discard;
  // Shaded in linear space, as default-lit.frag does, and stored as the atlas is.
  o_color = vec4(pow(pow(texel.rgb, vec3(2.2)) * v_shade, vec3(1.0 / 2.2)), 1.0);
  o_normal = vec4(normalize(v_normal) * 0.5 + 0.5, 1.0);
}
