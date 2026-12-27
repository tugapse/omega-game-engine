#version 300 es
precision highp float;

uniform vec4 u_matColor;
uniform vec2 u_uvScale;
uniform vec2 u_uvOffset;
uniform sampler2D u_mainTex;
// 1: no image, a soft round dot.
uniform int u_dot;
uniform float u_brightness;

in vec2 v_uv;
in vec4 v_color;

out vec4 fragColor;

void main() {
  vec4 color = texture(u_mainTex, v_uv * u_uvScale + u_uvOffset) * u_matColor * v_color;
  if (u_dot == 1) {
    float away = min(length(v_uv - 0.5) * 2.0, 1.0);
    float inside = 1.0 - away * away;
    color.a *= inside * inside;
  }
  if (color.a <= 0.0) discard;
  // Colours are sRGB; the scene is drawn in linear colour, without a limit.
  fragColor = vec4(pow(max(color.rgb, 0.0), vec3(2.2)) * u_brightness, min(color.a, 1.0));
}
