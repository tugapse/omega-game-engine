// The light on a surface, for the lighting nodes of a lit shader graph (only
// the lit graph shader has the lights' functions and shadows). After
// light.frag. Colours are given as a graph uses them (sRGB, as picked).
// An editor's preview writes its own version of these functions.

// Light that reaches a surface facing `n` from every directional light, with
// shadows, and from every point and spot light: no ambient, no shine.
vec3 graphDirectLight(vec3 n) {
    vec3 normal = normalize(n);
    vec3 light = vec3(0.0);
    for (int k = 0; k < u_lightCounts.x; ++k) light += applyDirectionalLight(k, vec3(1.0), normal, normal, 1.0, 0.0);
    for (int k = 0; k < u_lightCounts.y; ++k) light += applyPointLight(k, vec3(1.0), normal, normal, 1.0, 0.0);
    for (int k = 0; k < u_lightCounts.z; ++k) light += applySpotLight(k, vec3(1.0), normal, normal, 1.0, 0.0);
    return pow(max(light, 0.0), vec3(1.0 / 2.2));
}

// Light that reaches a surface facing `n` from the point and spot lights only.
vec3 graphLocalLight(vec3 n) {
    vec3 normal = normalize(n);
    vec3 light = vec3(0.0);
    for (int k = 0; k < u_lightCounts.y; ++k) light += applyPointLight(k, vec3(1.0), normal, normal, 1.0, 0.0);
    for (int k = 0; k < u_lightCounts.z; ++k) light += applySpotLight(k, vec3(1.0), normal, normal, 1.0, 0.0);
    return pow(max(light, 0.0), vec3(1.0 / 2.2));
}

// How much the main (first directional) light is hidden here: 0 in its light,
// 1 in full shadow (of objects or clouds). 0 when there is no such light.
float graphMainShadow(vec3 n) {
    if (u_lightCounts.x == 0) return 0.0;
    vec3 toLight = normalize(-u_dirDirection[0].xyz);
    float lit = shadowFactor(u_dirColor[0].w, normalize(n), toLight, vec3(0.0), false) * cloudShadowAt(v_position, toLight);
    return 1.0 - clamp(lit, 0.0, 1.0);
}
