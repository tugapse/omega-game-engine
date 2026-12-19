#version 300 es
precision highp float;

// A rectangle of the interface (quad-batch.ts): one instance, four corners.
layout(location = 0) in vec4 a_axes;      // where its x and y axes point
layout(location = 1) in vec4 a_place;     // its corner and its size
layout(location = 2) in vec4 a_uv;
layout(location = 3) in vec4 a_color;
layout(location = 4) in vec4 a_color2;
layout(location = 5) in vec4 a_borderColor;
layout(location = 6) in vec4 a_shape;     // radius, border, gradient, kind
layout(location = 7) in vec4 a_extra;     // radial fill, or page, outline and softness
layout(location = 8) in vec4 a_clip;

uniform mat4 u_matrix;

out vec2 v_local;
out vec2 v_uv;
out vec2 v_place;
flat out vec2 v_size;
flat out vec4 v_color;
flat out vec4 v_color2;
flat out vec4 v_borderColor;
flat out vec4 v_shape;
flat out vec4 v_extra;
flat out vec4 v_clip;
#ifdef WORLD
uniform mat4 u_model;
out vec3 v_world;
out float v_fogOffset;
#endif

void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  v_local = corner * a_place.zw;
  v_place = a_place.xy + a_axes.xy * v_local.x + a_axes.zw * v_local.y;
  v_uv = mix(a_uv.xy, a_uv.zw, corner);
  v_size = a_place.zw;
  v_color = a_color;
  v_color2 = a_color2;
  v_borderColor = a_borderColor;
  v_shape = a_shape;
  v_extra = a_extra;
  v_clip = a_clip;
  gl_Position = u_matrix * vec4(v_place, 0.0, 1.0);
#ifdef WORLD
  v_world = (u_model * vec4(v_place, 0.0, 1.0)).xyz;
  v_fogOffset = 0.0;
#endif
}
