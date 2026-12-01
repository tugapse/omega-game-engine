#version 300 es
precision highp float;

// The entity's index as a 24-bit number in red (low byte), green and blue:
// scenes with terrains have far more than 255 drawn objects.
uniform float u_entity_id;
out vec4 fragColor;

void main() {
  float id = floor(u_entity_id + 0.5);
  float r = mod(id, 256.0);
  float g = mod(floor(id / 256.0), 256.0);
  float b = floor(id / 65536.0);
  fragColor = vec4(r, g, b, 255.0) / 255.0;
}
