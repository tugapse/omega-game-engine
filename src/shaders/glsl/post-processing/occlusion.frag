#version 300 es
precision highp float;

// How much of the light around each point the surfaces next to it take away,
// from the depth alone: points along a spiral around the pixel shade it as far
// as they rise over its surface (scalable ambient obscurance). Drawn at half
// the size, from a depth that is; it writes how open the point is, and its depth for the blur.
out vec4 fragColor;

@INCLUDE_VIEW_DEPTH_FUNC
uniform vec2 u_look;       // strength, radius (m)
uniform float u_scale;     // pixels a metre takes, one metre away
uniform bool u_flat;       // an orthographic camera: the same at any distance
uniform float u_step;      // the least two depths differ by, one metre away (it grows with the square)
uniform int u_points;
uniform vec3 u_fog;        // on, its kind, its density: what it hides has no shade

const float TURNS = 7.0;

float fogOver(float away) {
    if (u_fog.x < 0.5) return 0.0;
    float thick = away * u_fog.z;
    if (u_fog.y == 0.0) return clamp(thick - 1.0, 0.0, 1.0);
    return 1.0 - exp(-(u_fog.y == 2.0 ? thick * thick : thick));
}

// Of the two sides, the one on the same surface; at the edge of the screen there is only one.
vec3 slope(vec3 before, vec3 at, vec3 after) {
    vec3 a = at - before, b = after - at;
    if (before == at) return b;
    if (after == at) return a;
    return abs(a.z) < abs(b.z) ? a : b;
}

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    vec3 at = viewAt(pixel);
    float away = -at.z, seen = 1.0 - fogOver(length(at));
    // So far that steps of the depth would look like creases.
    seen *= 1.0 - smoothstep(0.08, 0.25, away * u_step * u_scale);
    float reach = u_look.y * u_scale / (u_flat ? 1.0 : max(away, 1e-3));
    // The sky, the fog, and what is so far that the shade would be smaller than a pixel.
    if (texelFetch(u_depth, pixel, 0).r >= 0.999999 || reach < 1.0 || seen < 0.01) {
        fragColor = vec4(1.0, away, 0.0, 1.0);
        return;
    }
    // Very close it would look all over the screen, one point here and another there.
    reach = min(reach, u_grid.y * 0.125);

    vec3 normal = normalize(cross(slope(viewAt(pixel - ivec2(1, 0)), at, viewAt(pixel + ivec2(1, 0))),
                                  slope(viewAt(pixel - ivec2(0, 1)), at, viewAt(pixel + ivec2(0, 1)))));
    float turn = 6.2831853 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    float square = u_look.y * u_look.y, bias = 0.02 * u_look.y + 0.001 * away + 2.0 * u_step * away * away, sum = 0.0;
    for (int i = 0; i < u_points; i++) {
        float t = (float(i) + 0.5) / float(u_points), angle = t * TURNS * 6.2831853 + turn;
        vec3 to = viewAt(pixel + ivec2(vec2(cos(angle), sin(angle)) * max(t * reach, 1.0))) - at;
        float far = dot(to, to), near = max(1.0 - far / square, 0.0);
        sum += near * near * max((dot(to, normal) - bias) / sqrt(far + 1e-4), 0.0);
    }
    float shade = clamp(3.0 * sum / float(u_points), 0.0, 1.0);
    float open = pow(1.0 - shade, max(u_look.x, 0.0) * 1.5);
    fragColor = vec4(mix(1.0, open, seen * clamp((reach - 1.0) / 2.0, 0.0, 1.0)), away, 0.0, 1.0);
}
