#version 300 es
precision highp float;

// The rays of the sun over the picture (SunRaysEffect).
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_screenTexture;
uniform sampler2D u_sunRays;
uniform highp sampler2D u_depth;
uniform vec3 u_sunLight;
uniform vec2 u_range;                  // the camera's near and far planes

void main() {
    vec4 color = texture(u_screenTexture, v_uv);
    // What is near has little lit air before it.
    float depth = texture(u_depth, v_uv).r;
    float far = u_range.x * u_range.y / (u_range.y - depth * (u_range.y - u_range.x));
    float air = 0.3 + 0.7 * (1.0 - exp(-far / 120.0));
    fragColor = vec4(color.rgb + u_sunLight * texture(u_sunRays, v_uv).r * air, color.a);
}
