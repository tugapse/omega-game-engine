#version 300 es
precision highp float;

// Half the picture, with how blurred each pixel is (focus.glsl) in its alpha.
in vec2 v_uv;
@INCLUDE_FOCUS_FUNC
uniform sampler2D u_screenTexture;
out vec4 fragColor;

void main() {
    ivec2 corner = ivec2(gl_FragCoord.xy) * 2, last = textureSize(u_screenTexture, 0) - 1;
    vec4 parts[4];
    float nearest = 1.0;
    for (int i = 0; i < 4; i++) {
        ivec2 pixel = min(corner + ivec2(i & 1, i >> 1), last);
        // One pixel as bright as the sun would be a blot.
        parts[i] = vec4(clamp(texelFetch(u_screenTexture, pixel, 0).rgb, 0.0, 30.0), blurAt(pixel));
        nearest = min(nearest, parts[i].a);
    }
    // What is before and what is behind an edge do not mix.
    vec3 sum = vec3(0.0);
    float all = 0.0;
    for (int i = 0; i < 4; i++) {
        float weight = max(1.0 - 8.0 * (parts[i].a - nearest), 0.0);
        sum += parts[i].rgb * weight;
        all += weight;
    }
    fragColor = vec4(sum / all, nearest);
}
