// The scene on the screen, mirrored: follows a ray over the copy of the scene
// until it goes behind something. Needs u_sceneColor, u_sceneDepth, the camera
// and viewDistance().

// The same depth, smaller: the search goes through it.
uniform highp sampler2D u_smallDepth;

// How many steps a ray takes, 0 for none.
uniform int u_mirrorSteps;

// The furthest a ray looks (m).
#define MIRROR_REACH 400.0

// What a ray from `from` towards `direction` meets; in a, how sure it is
// (the colour already times that).
vec4 sceneMirror(vec3 from, vec3 direction) {
    if (u_mirrorSteps == 0 || u_projectionMatrix[3][3] > 0.5) return vec4(0.0);
    vec3 start = (u_viewMatrix * vec4(from, 1.0)).xyz, along = mat3(u_viewMatrix) * direction;
    // Coming back at the camera there is nothing on the screen to see.
    float reach = along.z > 0.0 ? min(MIRROR_REACH, 0.9 * -start.z / along.z) : MIRROR_REACH;
    vec4 a = u_projectionMatrix * vec4(start, 1.0), b = u_projectionMatrix * vec4(start + along * reach, 1.0);
    // On the screen the ray is a line, and its depth-buffer value changes evenly
    // along it: the two are compared as they are, with no distance to work out.
    vec3 p = a.xyz / a.w, q = b.xyz / b.w;
    vec2 run = q.xy - p.xy;
    vec2 edge = (sign(run) - p.xy) / (run + vec2(equal(run, vec2(0.0))) * 1e6);
    float end = clamp(min(edge.x > 0.0 ? edge.x : 1.0, edge.y > 0.0 ? edge.y : 1.0), 0.0, 1.0);
    p = p * 0.5 + 0.5;
    vec3 way = (q * 0.5 + 0.5 - p) * end;

    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float each = 1.0 / float(u_mirrorSteps), before = 0.0;
    for (int i = 0; i < u_mirrorSteps; ++i) {
        // Shorter steps near the surface, where the shore is.
        float s = (float(i) + jitter) * each;
        s *= s;
        vec3 at = p + way * s;
        float seen = textureLod(u_smallDepth, at.xy, 0.0).r;
        if (at.z > seen) {
            float away = viewDistance(at.z), step = away - viewDistance(p.z + way.z * before);
            if (away - viewDistance(seen) < max(abs(step) * 2.0, 0.4)) {
                float lo = before, hi = s;
                for (int k = 0; k < 5; ++k) {
                    float mid = (lo + hi) * 0.5;
                    at = p + way * mid;
                    if (at.z > textureLod(u_sceneDepth, at.xy, 0.0).r) hi = mid; else lo = mid;
                }
                at = p + way * hi;
                // Less sure towards the edges of the screen and the end of the reach.
                vec2 rim = smoothstep(1.0, 0.8, abs(at.xy * 2.0 - 1.0));
                float sure = rim.x * rim.y * smoothstep(1.0, 0.7, away / MIRROR_REACH) * smoothstep(0.7, 0.2, along.z);
                return vec4(textureLod(u_sceneColor, at.xy, 0.0).rgb * sure, sure);
            }
        }
        before = s;
    }
    return vec4(0.0);
}
