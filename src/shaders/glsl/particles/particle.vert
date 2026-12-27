#version 300 es
precision highp float;

layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};

uniform mat4 u_worldMatrix;
// Which way they face (ParticleFacing): 0 the camera, 1 along their way, 2 up from the ground, 3 the camera but upright.
uniform int u_facing;
// How long (m) they grow for each metre a second.
uniform float u_stretch;
// Columns and rows of the image, and whether a frame turns into the next.
uniform vec3 u_sheet;
uniform int u_fogEnabled;
uniform vec3 u_eye;

in vec3 a_position;
in vec2 a_uv;

// Per particle (FULL_INSTANCES): its place and its frame; its angle and how it moves; its size; its colour.
in vec4 a_instanceA;
in vec4 a_instanceB;
in vec4 a_instanceC;
in vec4 a_instanceD;

out vec2 v_uv;
out vec2 v_uvNext;
out float v_nextFrame;
out vec4 v_color;
// The light on it, and what the fog leaves of its colour and adds to it.
out vec3 v_light;
out vec3 v_fogKeeps;
out vec3 v_fogAdds;
// How far (m) in front of the camera it is.
out float v_ahead;

@INCLUDE_FOG_FUNC
#ifdef PARTICLE_LIT
@INCLUDE_PARTICLE_LIGHT_FUNC
#endif

// The corner of the image (uv, from its top left) in one frame of the sheet, a little inside its edges.
vec2 frameUv(float frame) {
  float count = u_sheet.x * u_sheet.y;
  frame = mod(frame, count);
  float row = floor((frame + 0.5) / u_sheet.x), column = frame - row * u_sheet.x;
  float inset = count > 1.0 ? 0.001 : 0.0;
  return (vec2(column, row) + mix(vec2(inset), vec2(1.0 - inset), a_uv)) / u_sheet.xy;
}

void main() {
  vec3 middle = (u_worldMatrix * vec4(a_instanceA.xyz, 1.0)).xyz;
  float whole = length(u_worldMatrix[0].xyz);
  float c = cos(a_instanceB.x), s = sin(a_instanceB.x);
  vec2 corner = a_position.xy * a_instanceC.xy * whole;

  // The camera's own axes, in the world.
  mat3 view = transpose(mat3(u_viewMatrix));
  vec3 right = view[0], up = view[1];
  vec3 toEye = u_projectionMatrix[3][3] < 0.5 ? normalize(u_eye - middle) : view[2];
  if (u_facing == 1) {
    vec3 way = mat3(u_worldMatrix) * a_instanceB.yzw;
    float speed = length(way);
    vec3 side = cross(way, toEye);
    float wide = length(side);
    // Coming straight at the camera, or still, it is a dot like the others.
    if (wide > 1e-4 * max(speed, 1.0)) {
      right = side / wide;
      up = way / speed;
      float longer = speed * u_stretch;
      // It grows backwards: the front stays where the particle is.
      corner.y += (a_position.y - 0.5) * longer;
    }
  } else if (u_facing == 2) {
    right = vec3(1.0, 0.0, 0.0);
    up = vec3(0.0, 0.0, -1.0);
  } else if (u_facing == 3) {
    vec3 side = cross(vec3(0.0, 1.0, 0.0), toEye);
    if (length(side) > 1e-4) right = normalize(side);
    up = vec3(0.0, 1.0, 0.0);
  }
  if (u_facing != 1) corner = vec2(corner.x * c - corner.y * s, corner.x * s + corner.y * c);
  vec3 place = middle + right * corner.x + up * corner.y;
  vec4 seen = u_viewMatrix * vec4(place, 1.0);
  gl_Position = u_projectionMatrix * seen;
  v_ahead = -seen.z;

  float frame = floor(a_instanceA.w);
  v_uv = frameUv(frame);
  v_uvNext = frameUv(frame + 1.0);
  v_nextFrame = u_sheet.z > 0.5 ? a_instanceA.w - frame : 0.0;
  v_color = a_instanceD;

  v_light = vec3(1.0);
#ifdef PARTICLE_LIT
  // As round as a ball: each side has the light that comes from there.
  vec3 out3 = right * a_position.x + up * a_position.y;
  v_light = particleLight(middle, normalize(toEye * 0.6 + out3));
#endif
  v_fogKeeps = vec3(1.0);
  v_fogAdds = vec3(0.0);
  if (u_fogEnabled == 1) {
    v_fogAdds = applyFog(vec3(0.0), 0.0, place, u_eye, 0, vec3(0.0), vec3(0.0));
    v_fogKeeps = applyFog(vec3(1.0), 0.0, place, u_eye, 0, vec3(0.0), vec3(0.0)) - v_fogAdds;
  }
}
