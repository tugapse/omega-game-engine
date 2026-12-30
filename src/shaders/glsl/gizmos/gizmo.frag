#version 300 es
precision highp float;

flat in vec4 v_color;
uniform float u_opacity;
out vec4 fragColor;
#ifdef SOLID
in vec3 v_world;
#endif

void main() {
  vec3 color = v_color.rgb;
#ifdef SOLID
  // Faces lit from above, so that the shape can be told.
  vec3 normal = normalize(cross(dFdx(v_world), dFdy(v_world)));
  color *= 0.75 + 0.25 * normal.y;
#endif
  fragColor = vec4(color, v_color.a * u_opacity);
}
