#version 300 es

layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};

uniform mat4 u_worldMatrix;

in vec3 a_position;
in vec2 a_uv;

// Per particle (FULL_INSTANCES): its place, its angle, its size and its colour.
in vec4 a_instanceA;
in vec4 a_instanceB;
in vec4 a_instanceC;
in vec4 a_instanceD;

out vec2 v_uv;
out vec4 v_color;

void main() {
  vec4 middle = u_viewMatrix * (u_worldMatrix * vec4(a_instanceA.xyz, 1.0));
  float c = cos(a_instanceB.x), s = sin(a_instanceB.x);
  vec2 corner = a_position.xy * a_instanceC.xy * length(u_worldMatrix[0].xyz);
  middle.xy += vec2(corner.x * c - corner.y * s, corner.x * s + corner.y * c);
  gl_Position = u_projectionMatrix * middle;
  v_uv = a_uv;
  v_color = a_instanceD;
}
