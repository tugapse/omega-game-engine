#version 300 es
precision highp float;

// Gathers, for each pixel, the points whose own blur reaches it, over a disc.
// In its alpha: how much of the pixel is under something blurred before the focus.
in vec2 v_uv;
uniform sampler2D u_small;
uniform sampler2D u_near;
uniform int u_side;
uniform float u_most;      // the radius of the widest blur (pixels)
uniform int u_points;
out vec4 fragColor;

const float GOLDEN = 2.39996323;

float nearAround() {
    ivec2 square = ivec2(gl_FragCoord.xy) / u_side, last = textureSize(u_near, 0) - 1;
    float most = 0.0;
    for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) most = max(most, texelFetch(u_near, clamp(square + ivec2(x, y), ivec2(0), last), 0).r);
    return most;
}

void main() {
    vec4 centre = texelFetch(u_small, ivec2(gl_FragCoord.xy), 0);
    float own = abs(centre.a) * u_most, reach = max(own, nearAround() * u_most);
    if (reach < 0.5) {
        fragColor = vec4(centre.rgb, 0.0);
        return;
    }
    vec2 texel = 1.0 / vec2(textureSize(u_small, 0));
    float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 sum = centre.rgb;
    float all = 1.0, over = 0.0;
    for (int i = 0; i < u_points; i++) {
        float away = sqrt((float(i) + 0.5) / float(u_points)) * reach, angle = float(i) * GOLDEN + turn;
        vec4 there = textureLod(u_small, v_uv + vec2(cos(angle), sin(angle)) * away * texel, 0.0);
        float size = abs(there.a) * u_most;
        // What is behind does not spread over what is sharp before it.
        if (there.a > centre.a) size = min(size, own * 2.0);
        float reaches = smoothstep(away - 1.0, away + 1.0, size);
        sum += mix(sum / all, there.rgb, reaches);
        all += 1.0;
        if (there.a < 0.0) over += reaches;
    }
    fragColor = vec4(sum / all, clamp(2.0 * over / float(u_points), 0.0, 1.0));
}
