#version 300 es
precision highp float;

// The shade at the size of the picture, to multiply it by: of the four smaller pixels around each
// one, those as far from the camera as it is.
@INCLUDE_VIEW_DEPTH_FUNC
uniform highp sampler2D u_shade;
out vec4 fragColor;

void main() {
    float away = -viewAt(ivec2(gl_FragCoord.xy)).z;
    ivec2 last = textureSize(u_shade, 0) - 1;
    vec2 at = (gl_FragCoord.xy - 0.5) * 0.5, part = fract(at);
    ivec2 corner = ivec2(floor(at));
    float sum = 0.0, all = 0.0;
    for (int i = 0; i < 4; i++) {
        ivec2 step = ivec2(i & 1, i >> 1);
        vec2 there = texelFetch(u_shade, clamp(corner + step, ivec2(0), last), 0).rg;
        vec2 share = mix(1.0 - part, part, vec2(step));
        float weight = (share.x * share.y + 1e-3) / (abs(there.g - away) / away + 0.005);
        sum += there.r * weight;
        all += weight;
    }
    fragColor = vec4(vec3(sum / all), 1.0);
}
