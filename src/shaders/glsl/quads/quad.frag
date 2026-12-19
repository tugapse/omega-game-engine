#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;

// Boxes, images and characters of the interface (quad-batch.ts). Every edge is
// softened over one pixel, whatever the size.
#define ATLAS_SIZE 1024.0
#define SPREAD 8.0

in vec2 v_local;
in vec2 v_uv;
in vec2 v_place;
flat in vec2 v_size;
flat in vec4 v_color;
flat in vec4 v_color2;
flat in vec4 v_borderColor;
flat in vec4 v_shape;
flat in vec4 v_extra;
flat in vec4 v_clip;

uniform sampler2DArray u_atlas;
uniform sampler2D u_image;
out vec4 fragColor;

#ifdef WORLD
in vec3 v_world;
uniform vec3 u_eye;
uniform bool u_fog;
@INCLUDE_FOG_FUNC
#endif

// Distance to a box with round corners; negative inside.
float roundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// What is under, then what is over it (neither has its alpha multiplied in).
vec4 over(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  return a > 0.0 ? vec4((top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / a, a) : vec4(0.0);
}

vec4 character() {
  vec2 texel = fwidth(v_uv) * ATLAS_SIZE;
  // Screen pixels in a pixel of the atlas.
  float scale = 1.0 / max(0.5 * (texel.x + texel.y), 1e-4);
  float d = (texture(u_atlas, vec3(v_uv, v_extra.x)).r - 0.5) * 2.0 * SPREAD;
  float soft = max(v_extra.z, 1.0 / scale);
  float body = clamp(d / soft + 0.5, 0.0, 1.0);
  if (v_extra.y <= 0.0) return vec4(v_color.rgb, v_color.a * body);
  float around = clamp((d + v_extra.y) / soft + 0.5, 0.0, 1.0);
  return over(vec4(v_color.rgb, v_color.a * body), vec4(v_color2.rgb, v_color2.a * around));
}

// How much of the pixel a radial fill covers: from the top, clockwise.
float radial(vec2 p) {
  float turn = fract(atan(p.x, -p.y) / 6.28318530718 - v_extra.x);
  float amount = abs(v_extra.y);
  return (v_extra.y < 0.0 ? 1.0 - turn : turn) <= amount ? 1.0 : 0.0;
}

vec4 box() {
  vec2 p = v_local - v_size * 0.5;
  float radius = min(v_shape.x, min(v_size.x, v_size.y) * 0.5);
  float d = roundedBox(p, v_size * 0.5, radius);
  float pixel = max(length(vec2(dFdx(d), dFdy(d))), 1e-6);
  vec4 color = v_color;
  if (v_shape.z > 1.5) color = mix(v_color, v_color2, clamp(v_local.x / v_size.x, 0.0, 1.0));
  else if (v_shape.z > 0.5) color = mix(v_color, v_color2, clamp(v_local.y / v_size.y, 0.0, 1.0));
  if (v_shape.w > 0.5) color *= texture(u_image, v_uv);
  if (v_shape.y > 0.0) {
    float inside = clamp(0.5 - (d + v_shape.y) / pixel, 0.0, 1.0);
    color = over(vec4(v_borderColor.rgb, v_borderColor.a * (1.0 - inside)), color);
  }
  if (abs(v_extra.y) < 1.0) color.a *= radial(p);
  color.a *= clamp(0.5 - d / pixel, 0.0, 1.0);
  return color;
}

void main() {
  // Both are worked out before anything is left out: they use derivatives.
  vec4 color = v_shape.w > 1.5 ? character() : box();
  if (any(lessThan(v_place, v_clip.xy)) || any(greaterThan(v_place, v_clip.zw)) || color.a <= 0.0) discard;
#ifdef WORLD
  // The scene is in linear colour; these were picked as they are seen.
  color.rgb = pow(max(color.rgb, 0.0), vec3(2.2));
  if (u_fog) color.rgb = applyFog(color.rgb, v_fogOffset, v_world, u_eye, 0, vec3(0.0), vec3(0.0));
#endif
  fragColor = color;
}
