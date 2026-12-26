// The clouds of a sky with an atmosphere: a layer of puffs lit by the sun
// through themselves, and thin ice above them. Distances are in kilometres.
@INCLUDE_SKY_CLOUD_PUFFS_FUNC
@INCLUDE_SKY_CLOUD_ICE_FUNC
uniform int u_cloudSteps;          // looks towards the sun
uniform float u_cloudEdgeSoftness; // 0 crisp edges (legacy), 1 soft feathered edges

// Their colour, and in alpha how much of the sky behind them they hide.
vec4 cloudsAt(vec3 viewDir) {
    const float HEIGHT = 1.6;

    vec3 at = onLayer(viewDir, HEIGHT), ice = onLayer(viewDir, ICE_HEIGHT);
    // The map's level by the size of a pixel up there: worked out here, as branches have no derivatives.
    // Keep negative values overhead so higher-frequency lookups keep crisp mip levels without horizon aliasing.
    vec2 dx = dFdx(at.xy), dy = dFdy(at.xy);
    float blur = 0.25 * log2(max(dot(dx, dx) * dot(dy, dy), 1e-24)) + log2(u_cloudShape.x * 512.0);
    if (viewDir.y <= 0.0) return vec4(0.0);

    float facing = dot(viewDir, u_cloudSun), forward = max(facing, 0.0);
    forward *= forward; forward *= forward;

    vec4 thin = iceAt(ice, blur, forward);
    vec2 place = at.xy + u_cloudMove.xy;
    float baseThick = puffsAt(place, blur);
    float soft = clamp(u_cloudEdgeSoftness, 0.0, 1.0);
    float thick = baseThick > 0.0 ? eatenSoft(baseThick, place, blur, soft) : 0.0;
    blocked = thin.a * 0.95;
    // Sub-threshold halo fragments contribute < 0.001 alpha; skip the sun-marching loop on them.
    if (thick <= 0.035 * soft) return thin;

    // What the sunlight goes through before it gets here: the clouds on the sun's side.
    // Faint outer halos (< ~10% opacity) only need a single sun sample, saving 6 fetches per quad.
    float depth = thick * u_cloudShape.z, through = 0.0;
    int steps = (soft > 0.0 && thick < 0.14) ? 1 : u_cloudSteps;
    vec2 way = u_cloudSun.xz / max(u_cloudSun.y, 0.25) * 0.9 / float(steps);
    for (int i = 1; i <= steps; i++) through += puffsAt(place + way * (float(i) - 0.5), blur + 1.0);
    through *= u_cloudShape.z / float(steps);

    // From under them: the thicker, the darker. Reuse the same fetch's `b` channel for edge wisps.
    vec2 detail = textureLod(u_cloudMap, place * u_cloudShape.x * 2.3 + u_cloudMove.zw, max(blur + 1.2, 0.0)).gb;
    float lumps = detail.x - 0.5;
    float under = depth * (1.0 - lumps * 0.9);
    float sun = exp(-through * 2.2) * mix(1.0, 0.45, smoothstep(0.0, 1.4, under)) + 0.1;
    float rim = forward * forward * 2.2 * exp(-depth * 3.5);
    vec3 color = u_cloudLight * (sun + rim) + u_cloudShade * mix(1.05, 0.5, min(under, 1.2) / 1.2);

    // Separate opacity from optical depth so thin edges dissolve deeply into the sky while cores stay full.
    float cover = 1.0 - exp(-depth * mix(6.0, 3.0, soft));
    if (soft > 0.0) {
        float blend = smoothstep(0.0, 0.25, soft);
        // Break up the outer rim with fine detail so the fade looks wispy rather than a uniform blur.
        float edgeBreak = mix(1.0, 0.72 + 0.56 * detail.x, (1.0 - smoothstep(0.0, 0.55, thick)) * soft);
        float width = 0.30 + 0.70 * soft;
        float ramp = smoothstep(0.0, width, thick * edgeBreak);
        // Quadratic fade near 0 gives a long, delicate tail into the sky.
        cover *= mix(1.0, ramp * ramp, blend);
        float fringe = smoothstep(0.035 * soft, 0.18 * soft, thick) * smoothstep(0.0, 0.35, baseThick) * (1.0 - smoothstep(0.15, 0.55, thick));
        cover = max(cover, fringe * detail.y * detail.y * 0.28 * soft);
    }

    // Far ones go into the air.
    cover *= exp(-at.z / CLOUDS_SEEN);
    vec4 all = overIce(color, cover, thin);
    blocked = all.a * 0.95;
    return all;
}

float cloudOpacity() {
    return 1.0;
}
