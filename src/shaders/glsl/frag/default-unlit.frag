#version 300 es

precision mediump float;
uniform vec4 u_matColor;
uniform vec2 u_uvScale;
uniform vec2 u_uvOffset;
uniform sampler2D u_mainTex;
uniform float u_id;
#ifdef ALPHA_CUT
// Texels with less alpha are not drawn; the rest are opaque.
uniform float u_alphaCutoff;
#endif

in vec2 v_uv;
in vec3 v_position;
#ifdef INSTANCED_FULL
in vec4 v_instanceColor;
#endif

out vec4 fragColor;


void main() {
  vec2 uv = v_uv * u_uvScale + u_uvOffset;
  vec4 texel = texture(u_mainTex, uv);
#ifdef ALPHA_CUT
  if (texel.a < u_alphaCutoff) discard;
  texel.a = 1.0;
#endif
  vec4 color = texel * u_matColor;
#ifdef INSTANCED_FULL
  color *= v_instanceColor;
#endif
  // Textures and colours are sRGB; the scene is drawn in linear colour and the
  // pipeline's final copy gamma-encodes it.
  fragColor = vec4(pow(color.rgb, vec3(2.2)), color.a);
}
