#version 300 es
precision highp float;

// Smooths the jagged edges of a finished picture (FXAA): finds each edge from
// the brightness around the pixel, follows it both ways to its ends, and takes
// the colour from a little across it. Writes depth and grain as the last pass.
in vec2 v_uv;
uniform sampler2D u_screenTexture;
uniform highp sampler2D u_depth;
uniform vec2 u_texel;
uniform float u_sharpen;   // 0 to 1: for a picture smaller than the screen it is shown on
out vec4 fragColor;

@INCLUDE_GRAIN_FUNC

// An edge is worth it from this contrast, or this share of the brightest beside it.
const float LEAST = 0.0312;
const float SHARE = 0.125;
// How much single pixels are smoothed.
const float SINGLE = 0.6;
const int STEPS = 10;

float lumaAt(vec2 uv) {
    return dot(textureLod(u_screenTexture, uv, 0.0).rgb, vec3(0.299, 0.587, 0.114));
}
float near(float x, float y) {
    return lumaAt(v_uv + vec2(x, y) * u_texel);
}
// Longer and longer steps along the edge.
float stride(int i) {
    return i < 4 ? 1.0 : i < 8 ? 2.0 : 6.0;
}

vec2 smoothed() {
    float centre = near(0.0, 0.0);
    float up = near(0.0, 1.0), down = near(0.0, -1.0), left = near(-1.0, 0.0), right = near(1.0, 0.0);
    float low = min(centre, min(min(up, down), min(left, right))), high = max(centre, max(max(up, down), max(left, right)));
    float contrast = high - low;
    if (contrast < max(LEAST, high * SHARE)) return v_uv;

    float upLeft = near(-1.0, 1.0), upRight = near(1.0, 1.0), downLeft = near(-1.0, -1.0), downRight = near(1.0, -1.0);
    float across = abs(upLeft + downLeft - 2.0 * left) + 2.0 * abs(up + down - 2.0 * centre) + abs(upRight + downRight - 2.0 * right);
    float upwards = abs(upLeft + upRight - 2.0 * up) + 2.0 * abs(left + right - 2.0 * centre) + abs(downLeft + downRight - 2.0 * down);
    bool level = across >= upwards;

    // The side of the pixel the edge is on.
    float before = level ? down : left, after = level ? up : right;
    float toBefore = abs(before - centre), toAfter = abs(after - centre);
    float side = (toBefore >= toAfter ? -1.0 : 1.0) * (level ? u_texel.y : u_texel.x);
    float edge = 0.5 * ((toBefore >= toAfter ? before : after) + centre);
    float enough = 0.25 * max(toBefore, toAfter);

    // Along it both ways, until its brightness changes.
    vec2 along = level ? vec2(u_texel.x, 0.0) : vec2(0.0, u_texel.y);
    vec2 start = v_uv + (level ? vec2(0.0, side * 0.5) : vec2(side * 0.5, 0.0));
    vec2 back = start - along, front = start + along;
    float backEnd = lumaAt(back) - edge, frontEnd = lumaAt(front) - edge;
    for (int i = 0; i < STEPS; i++) {
        bool backDone = abs(backEnd) >= enough, frontDone = abs(frontEnd) >= enough;
        if (backDone && frontDone) break;
        if (!backDone) { back -= along * stride(i); backEnd = lumaAt(back) - edge; }
        if (!frontDone) { front += along * stride(i); frontEnd = lumaAt(front) - edge; }
    }

    float toBack = level ? v_uv.x - back.x : v_uv.y - back.y, toFront = level ? front.x - v_uv.x : front.y - v_uv.y;
    float nearest = toBack < toFront ? backEnd : frontEnd;
    // Only when the edge ends the other way from this pixel: the other side does it otherwise.
    float shift = (nearest < 0.0) != (centre < edge) ? 0.5 - min(toBack, toFront) / (toBack + toFront) : 0.0;

    float around = (2.0 * (up + down + left + right) + upLeft + upRight + downLeft + downRight) / 12.0;
    float single = smoothstep(0.0, 1.0, clamp(abs(around - centre) / contrast, 0.0, 1.0));
    shift = max(shift, single * single * SINGLE);
    return v_uv + (level ? vec2(0.0, shift * side) : vec2(shift * side, 0.0));
}

// Brings back what stretching a smaller picture over the screen softens. Never past the
// colours around, so nothing gets a halo, and less where the contrast is already high.
vec3 sharpened(vec3 color, vec2 uv) {
    vec3 up = textureLod(u_screenTexture, uv + vec2(0.0, u_texel.y), 0.0).rgb, down = textureLod(u_screenTexture, uv - vec2(0.0, u_texel.y), 0.0).rgb;
    vec3 left = textureLod(u_screenTexture, uv - vec2(u_texel.x, 0.0), 0.0).rgb, right = textureLod(u_screenTexture, uv + vec2(u_texel.x, 0.0), 0.0).rgb;
    vec3 low = min(color, min(min(up, down), min(left, right))), high = max(color, max(max(up, down), max(left, right)));
    vec3 room = sqrt(clamp(min(low, 1.0 - high) / max(high, 1e-3), 0.0, 1.0));
    vec3 share = room * -0.2 * u_sharpen;
    return clamp((color + (up + down + left + right) * share) / (1.0 + 4.0 * share), low, high);
}

void main() {
    vec2 at = smoothed();
    vec4 color = textureLod(u_screenTexture, at, 0.0);
    if (u_sharpen > 0.0) color.rgb = sharpened(color.rgb, at);
    fragColor = vec4(withGrain(color.rgb), color.a);
    gl_FragDepth = texture(u_depth, v_uv).r;
}
