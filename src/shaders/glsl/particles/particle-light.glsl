// The light on a particle, worked out at its corners: it wraps round, as smoke
// has no surface that could turn away from a lamp.
@INCLUDE_LIGHTS_BLOCK
@INCLUDE_SHADOWS_BLOCK

// 1 lit, 0 in the shadow of a map (one tap: a cloud's shadow has no sharp edge).
float particleShadow(float slotF, vec3 p) {
    int slot = int(slotF);
    if (slot < 0 || u_shadowAtlas.z < 0.5) return 1.0;
    int view = int(u_shadowParams[slot].w);
    vec4 clip = u_shadowMatrix[view] * vec4(p, 1.0);
    if (clip.w <= 0.0) return 1.0;
    vec3 at = clip.xyz / clip.w * 0.5 + 0.5;
    if (at.z > 1.0 || at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return 1.0;
    vec4 rect = u_shadowRect[view];
    vec2 inset = vec2(u_shadowAtlas.x * 1.5);
    vec2 uv = clamp(rect.xy + at.xy * rect.zw, rect.xy + inset, rect.xy + rect.zw - inset);
    return mix(1.0, textureLod(u_shadowAtlasMap, vec3(uv, at.z), 0.0), u_shadowExtra[slot].x);
}

float particleReach(float away, float range, vec4 fall) {
    float w = 1.0;
    if (range > 0.0) {
        float r = away / range;
        w = clamp(1.0 - r * r * r * r, 0.0, 1.0);
    }
    return w * w / max(fall.x + fall.y * away + fall.z * away * away, 1e-4);
}

vec3 particleLight(vec3 p, vec3 n) {
    vec3 sum = ambientAt(n);
    for (int i = 0; i < u_lightCounts.x; ++i)
        sum += u_dirColor[i].rgb * (0.5 - 0.5 * dot(n, normalize(u_dirDirection[i].xyz))) * particleShadow(u_dirColor[i].w, p);
    for (int i = 0; i < u_lightCounts.y; ++i) {
        vec3 to = u_pointPosition[i].xyz - p;
        float away = max(length(to), 1e-4);
        sum += u_pointColor[i].rgb * (0.5 + 0.5 * dot(n, to / away)) * particleReach(away, u_pointPosition[i].w, u_pointAtten[i]);
    }
    for (int i = 0; i < u_lightCounts.z; ++i) {
        vec3 to = u_spotPosition[i].xyz - p;
        float away = max(length(to), 1e-4);
        float cone = smoothstep(u_spotCone[i].y, u_spotCone[i].x, dot(to / away, -u_spotDirection[i].xyz));
        if (cone <= 0.0) continue;
        sum += u_spotColor[i].rgb * (0.5 + 0.5 * dot(n, to / away)) * cone * particleReach(away, u_spotPosition[i].w, u_spotAtten[i]) * particleShadow(u_spotColor[i].w, p);
    }
    return sum;
}
