#version 300 es
precision highp float;

// Shrinks a photograph (its empty texels are transparent black, so its colours
// are premultiplied) and spreads the colours past the outline: the smaller mip
// levels would mix in black there.
uniform sampler2D u_photo;
// The mip level of the photograph as big as the impostor's cell.
uniform float u_level;
uniform float u_lastLevel;

in vec2 v_uv;
out vec4 o_color;

void main() {
  vec4 texel = textureLod(u_photo, v_uv, u_level);
  float alpha = texel.a;
  for (float level = u_level + 1.0; level <= u_lastLevel && texel.a < 0.02; level += 1.0) texel = textureLod(u_photo, v_uv, level);
  o_color = vec4(texel.rgb / max(texel.a, 0.004), alpha);
}
