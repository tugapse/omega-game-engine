#version 300 es
precision highp float;

// The final copy (copy-with-depth.frag) with the look of a camera: bloom,
// colours, vignette, aberration and grain, all in one pass.
in vec2 v_uv;
uniform sampler2D u_color;
uniform highp sampler2D u_depth;
uniform sampler2D u_bloom;
uniform vec3 u_bloomLight;    // its colour times its strength
uniform mat3 u_balance;       // temperature and tint
uniform vec3 u_shadows;
uniform vec3 u_midtones;
uniform vec3 u_highlights;
uniform vec4 u_vignette;      // strength, how quickly it darkens, width over height
uniform vec3 u_vignetteColor;
uniform float u_aberration;
uniform sampler2D u_adapted;   // one pixel: how many stops the eye makes up for
uniform float u_adaptation;    // how much of it counts
uniform lowp sampler3D u_tableA;
uniform lowp sampler3D u_tableB;
uniform vec2 u_tables;         // how much each counts
out vec4 fragColor;

@INCLUDE_TONE_FUNC
@INCLUDE_GRAIN_FUNC

vec4 sceneColor(vec2 fromCentre) {
    vec4 color = texture(u_color, v_uv);
    if (u_aberration > 0.0) {
        vec2 apart = fromCentre * dot(fromCentre, fromCentre) * u_aberration;
        color.r = texture(u_color, v_uv - apart).r;
        color.b = texture(u_color, v_uv + apart).b;
    }
    return color;
}

// What a table turns a colour into; its first and last values are at the middle of its pixels.
vec3 inTable(lowp sampler3D table, vec3 srgb) {
    float size = float(textureSize(table, 0).x);
    return texture(table, (srgb * (size - 1.0) + 0.5) / size).rgb;
}

vec3 withTables(vec3 srgb) {
    vec3 color = srgb * (1.0 - u_tables.x - u_tables.y);
    if (u_tables.x > 0.0) color += inTable(u_tableA, srgb) * u_tables.x;
    if (u_tables.y > 0.0) color += inTable(u_tableB, srgb) * u_tables.y;
    return color;
}

void main() {
    vec2 fromCentre = v_uv - 0.5;
    vec4 color = sceneColor(fromCentre);
    vec3 rgb = color.rgb;
    if (u_bloomLight != vec3(0.0)) rgb += texture(u_bloom, v_uv).rgb * u_bloomLight;

    vec2 edge = abs(fromCentre) * u_vignette.x * vec2(u_vignette.z, 1.0);
    rgb *= mix(u_vignetteColor, vec3(1.0), pow(clamp(1.0 - dot(edge, edge), 0.0, 1.0), u_vignette.y));

    float exposure = u_exposure;
    if (u_adaptation > 0.0) exposure *= exp2(texelFetch(u_adapted, ivec2(0), 0).r * u_adaptation);
    rgb = max(u_balance * (rgb * exposure), 0.0);
    float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
    float dark = 1.0 - smoothstep(0.0, 0.3, luma), bright = smoothstep(0.55, 1.0, luma);
    rgb *= u_shadows * dark + u_midtones * (1.0 - dark - bright) + u_highlights * bright;

    rgb = toScreen(rgb);
    if (u_tables != vec2(0.0)) rgb = withTables(rgb);
    fragColor = vec4(withGrain(rgb), color.a);
    gl_FragDepth = texture(u_depth, v_uv).r;
}
