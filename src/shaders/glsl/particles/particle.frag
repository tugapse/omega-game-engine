#version 300 es
precision highp float;

layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};

uniform vec4 u_matColor;
uniform vec2 u_uvScale;
uniform vec2 u_uvOffset;
uniform sampler2D u_mainTex;
uniform highp sampler2D u_sceneDepth;
// 1: no image, a soft round dot. 2: no image, a ribbon with soft edges.
uniform int u_dot;
uniform float u_brightness;
// Metres over which they fade into what is behind them; 0: they are cut by it.
uniform float u_softness;
// 1: they add light, and the fog only takes from it.
uniform int u_adds;

in vec2 v_uv;
in vec2 v_uvNext;
in float v_nextFrame;
in vec4 v_color;
in vec3 v_light;
in vec3 v_fogKeeps;
in vec3 v_fogAdds;
in float v_ahead;

out vec4 fragColor;

// Distance in front of the camera (m) of a depth-buffer value.
float viewDistance(float depth) {
  float ndc = depth * 2.0 - 1.0;
  return u_projectionMatrix[3][3] < 0.5
    ? u_projectionMatrix[3][2] / (ndc + u_projectionMatrix[2][2])
    : (u_projectionMatrix[3][2] - ndc) / u_projectionMatrix[2][2];
}

void main() {
  vec4 color = texture(u_mainTex, v_uv * u_uvScale + u_uvOffset);
  if (v_nextFrame > 0.0) color = mix(color, texture(u_mainTex, v_uvNext * u_uvScale + u_uvOffset), v_nextFrame);
  color *= u_matColor * v_color;
  if (u_dot == 1) {
    float away = min(length(v_uv - 0.5) * 2.0, 1.0);
    float inside = 1.0 - away * away;
    color.a *= inside * inside;
  }
  if (u_dot == 2) {
    float side = v_uv.y * 2.0 - 1.0;
    color.a *= 1.0 - side * side;
  }
  if (u_softness > 0.0) {
    float behind = viewDistance(texelFetch(u_sceneDepth, ivec2(gl_FragCoord.xy), 0).r);
    color.a *= clamp((behind - v_ahead) / u_softness, 0.0, 1.0);
  }
  if (color.a <= 0.0) discard;
  // Colours are sRGB; the scene is drawn in linear colour, without a limit.
  vec3 linear = pow(max(color.rgb, 0.0), vec3(2.2)) * u_brightness * v_light * v_fogKeeps;
  if (u_adds == 0) linear += v_fogAdds;
  fragColor = vec4(linear, min(color.a, 1.0));
}
