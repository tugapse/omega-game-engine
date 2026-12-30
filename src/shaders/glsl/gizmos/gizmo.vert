#version 300 es
precision highp float;

// Gizmos (gizmo-renderer.ts): lines as wide as asked, whatever the graphics
// card allows, or with SOLID triangles.
uniform mat4 u_viewProjection;
flat out vec4 v_color;

#ifdef SOLID
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec4 a_color;
out vec3 v_world;

void main() {
  v_color = a_color;
  v_world = a_position;
  gl_Position = u_viewProjection * vec4(a_position, 1.0);
}
#else
layout(location = 0) in vec3 a_from;      // one instance a line, four corners
layout(location = 1) in vec3 a_to;
layout(location = 2) in vec4 a_color;
uniform vec2 u_viewport;                  // pixels
uniform float u_width;                    // pixels

// Brings an end that is behind the near plane to it, along the line.
vec4 clipNear(vec4 end, vec4 other) {
  float d = end.z + end.w, e = other.z + other.w;
  return d < 0.0 && e > 0.0 ? mix(end, other, (d / (d - e)) * 1.0001) : end;
}

void main() {
  v_color = a_color;
  vec4 a = u_viewProjection * vec4(a_from, 1.0);
  vec4 b = u_viewProjection * vec4(a_to, 1.0);
  if (a.z < -a.w && b.z < -b.w) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec4 from = clipNear(a, b), to = clipNear(b, a);
  vec2 along = (to.xy / to.w - from.xy / from.w) * u_viewport;
  float size = length(along);
  along = size > 1e-4 ? along / size : vec2(1.0, 0.0);
  float side = float(gl_VertexID & 1) * 2.0 - 1.0, end = float(gl_VertexID >> 1);
  vec4 place = mix(from, to, end);
  // Half a width further at each end, so that joined lines have no gap.
  vec2 offset = vec2(-along.y, along.x) * side + along * (end * 2.0 - 1.0);
  place.xy += offset * u_width / u_viewport * place.w;
  // A little nearer: a wire over its own surface is not cut by it.
  place.z -= 1e-4 * place.w;
  gl_Position = place;
}
#endif
