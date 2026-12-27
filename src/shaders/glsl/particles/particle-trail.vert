#version 300 es
precision highp float;

// A piece of the ribbon behind a particle, turned to the camera. Drawn with
// particle.frag, once for each two points that follow one another (TRAIL_PIECES).

layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};

uniform mat4 u_worldMatrix;
uniform int u_fogEnabled;
uniform vec3 u_eye;

in vec3 a_position;

// Both points: place and width (below 0 in the first of a ribbon); its way and how far along it is (0 at the particle); colour.
in vec4 a_fromA;
in vec4 a_fromB;
in vec4 a_fromC;
in vec4 a_toA;
in vec4 a_toB;
in vec4 a_toC;

out vec2 v_uv;
out vec2 v_uvNext;
out float v_nextFrame;
out vec4 v_color;
out vec3 v_light;
out vec3 v_fogKeeps;
out vec3 v_fogAdds;
out float v_ahead;

@INCLUDE_FOG_FUNC

void main() {
  bool far = a_position.x > 0.0;
  vec4 a = far ? a_toA : a_fromA, b = far ? a_toB : a_fromB;
  vec3 middle = (u_worldMatrix * vec4(a.xyz, 1.0)).xyz, way = mat3(u_worldMatrix) * b.xyz;
  mat3 view = transpose(mat3(u_viewMatrix));
  vec3 toEye = u_projectionMatrix[3][3] < 0.5 ? normalize(u_eye - middle) : view[2];
  vec3 side = cross(way, toEye);
  float wide = length(side);
  side = wide > 1e-7 ? side / wide : vec3(0.0);
  vec3 place = middle + side * a_position.y * abs(a.w) * length(u_worldMatrix[0].xyz);
  vec4 seen = u_viewMatrix * vec4(place, 1.0);
  gl_Position = u_projectionMatrix * seen;
  // The last point of a ribbon and the first of the next one: nothing between them.
  if (a_toA.w < 0.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  v_ahead = -seen.z;
  v_uv = v_uvNext = vec2(b.w, a_position.y + 0.5);
  v_nextFrame = 0.0;
  v_color = far ? a_toC : a_fromC;
  v_light = vec3(1.0);
  v_fogKeeps = vec3(1.0);
  v_fogAdds = vec3(0.0);
  if (u_fogEnabled == 1) {
    v_fogAdds = applyFog(vec3(0.0), 0.0, place, u_eye, 0, vec3(0.0), vec3(0.0));
    v_fogKeeps = applyFog(vec3(1.0), 0.0, place, u_eye, 0, vec3(0.0), vec3(0.0)) - v_fogAdds;
  }
}
