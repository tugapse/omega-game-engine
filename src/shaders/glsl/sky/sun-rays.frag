#version 300 es
precision highp float;

// How much of the bright sky around the sun each pixel has between it and the
// sun on the screen (SunRaysEffect). Drawn small and twice: first with steps of the
// whole way, then with the small ones between them.
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_screenTexture;     // the scene, then the first picture
uniform highp sampler2D u_depth;
uniform vec3 u_sunAt;                  // where it is (uv), and the picture's width over its height
uniform float u_bright;                // the light of an open sky near the sun; 0: the second time
const int STEPS = 10;

// Only the sky is as far as that.
float openAt(vec2 uv) {
    vec2 away = (uv - u_sunAt.xy) * vec2(u_sunAt.z, 1.0);
    float near = 1.0 - smoothstep(0.0, 0.75, length(away));
    if (near <= 0.0 || textureLod(u_depth, uv, 0.0).r < 0.999999) return 0.0;
    float light = dot(textureLod(u_screenTexture, uv, 0.0).rgb, vec3(0.2126, 0.7152, 0.0722));
    return near * smoothstep(0.55, 1.3, light / u_bright);
}

void main() {
    bool first = u_bright > 0.0;
    vec2 way = (u_sunAt.xy - v_uv) * (first ? 0.95 : 0.95 / float(STEPS));
    float start = first ? 0.5 : fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float sum = 0.0, all = 0.0;
    for (int i = 0; i < STEPS; i++) {
        float t = (float(i) + start) / float(STEPS), weight = first ? 1.0 - 0.6 * t : 1.0;
        vec2 uv = v_uv + way * t;
        all += weight;
        if (uv != clamp(uv, 0.0, 1.0)) continue;
        sum += weight * (first ? openAt(uv) : textureLod(u_screenTexture, uv, 0.0).r);
    }
    fragColor = vec4(sum / all, 0.0, 0.0, 1.0);
}
