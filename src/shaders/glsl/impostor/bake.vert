#version 300 es
// Photographs a baked prop for its impostor (impostor-baker.ts).
uniform mat4 u_view;

in vec3 a_position;
in vec3 a_normal;
in vec2 a_uv;
// Tint (0.5 = as is), wind level, wind phase and AO.
in vec4 a_extra;

out vec3 v_normal;
out vec2 v_uv;
out float v_shade;

void main() {
  v_normal = a_normal;
  v_uv = a_uv;
  v_shade = a_extra.x * 2.0 * a_extra.w;
  gl_Position = u_view * vec4(a_position, 1.0);
}
