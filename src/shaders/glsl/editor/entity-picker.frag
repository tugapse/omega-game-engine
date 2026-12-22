#version 300 es
precision highp float;

// The entity's index as a 24-bit number in red (low byte), green and blue:
// scenes with terrains have far more than 255 drawn objects.
uniform float u_entity_id;
// With u_alphaTest (sprites, tiles), the clear pixels of the picture let the
// click through to what is behind; u_uvScale and u_uvOffset place the frame.
uniform int u_alphaTest;
uniform sampler2D u_mainTex;
uniform vec2 u_uvScale;
uniform vec2 u_uvOffset;

in vec2 v_uv;
out vec4 fragColor;

void main() {
  if (u_alphaTest == 1 && texture(u_mainTex, v_uv * u_uvScale + u_uvOffset).a < 0.1) discard;
  float id = floor(u_entity_id + 0.5);
  float r = mod(id, 256.0);
  float g = mod(floor(id / 256.0), 256.0);
  float b = floor(id / 65536.0);
  fragColor = vec4(r, g, b, 255.0) / 255.0;
}
