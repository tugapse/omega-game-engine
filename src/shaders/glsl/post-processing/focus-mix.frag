#version 300 es
precision highp float;

// The picture with its blurred parts in place.
in vec2 v_uv;
@INCLUDE_FOCUS_FUNC
uniform sampler2D u_screenTexture;
uniform sampler2D u_blurred;
uniform float u_most;      // the radius of the widest blur (pixels of the whole picture)
out vec4 fragColor;

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    vec4 sharp = texelFetch(u_screenTexture, pixel, 0);
    // A small tent: the points of the blur leave some noise.
    vec2 texel = 0.75 / vec2(textureSize(u_blurred, 0));
    vec4 blurred = 0.25 * (texture(u_blurred, v_uv + texel) + texture(u_blurred, v_uv - texel)
                 + texture(u_blurred, v_uv + vec2(texel.x, -texel.y)) + texture(u_blurred, v_uv + vec2(-texel.x, texel.y)));
    float own = smoothstep(0.5, 2.5, abs(blurAt(pixel)) * u_most);
    fragColor = vec4(mix(sharp.rgb, blurred.rgb, max(own, blurred.a)), sharp.a);
}
