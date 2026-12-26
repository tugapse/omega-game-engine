#version 300 es
precision highp float;

// Final copy of the scene to the bound framebuffer, without effects. The scene is drawn in
// linear colour (HDR targets can hold values above 1): this applies the
// exposure, the tone mapping, the saturation, the sRGB gamma and the contrast, and writes depth through
// gl_FragDepth, so what is drawn afterwards (editor grid, gizmos) is still
// hidden by the scene's objects.
in vec2 v_uv;
uniform sampler2D u_color;
uniform highp sampler2D u_depth;
out vec4 fragColor;

@INCLUDE_TONE_FUNC

void main() {
    vec4 color = texture(u_color, v_uv);
    fragColor = vec4(toScreen(color.rgb * u_exposure), color.a);
    gl_FragDepth = texture(u_depth, v_uv).r;
}
