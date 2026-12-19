// The clouds of a sky with an atmosphere: a layer of puffs lit by the sun
// through themselves, and thin ice above them. Distances are in kilometres.
@INCLUDE_SKY_CLOUD_PUFFS_FUNC
@INCLUDE_SKY_CLOUD_ICE_FUNC
uniform int u_cloudSteps;          // looks towards the sun

// Their colour, and in alpha how much of the sky behind them they hide.
vec4 cloudsAt(vec3 viewDir) {
    const float HEIGHT = 1.6;

    vec3 at = onLayer(viewDir, HEIGHT), ice = onLayer(viewDir, ICE_HEIGHT);
    // The map's level by the size of a pixel up there: worked out here, as branches have no derivatives.
    vec2 dx = dFdx(at.xy), dy = dFdy(at.xy);
    float blur = 0.25 * log2(max(dot(dx, dx) * dot(dy, dy), 1e-24)) + log2(u_cloudShape.x * 512.0);
    if (viewDir.y <= 0.0) return vec4(0.0);
    blur = max(blur, 0.0);

    float facing = dot(viewDir, u_cloudSun), forward = max(facing, 0.0);
    forward *= forward; forward *= forward;

    vec4 thin = iceAt(ice, blur, forward);
    vec2 place = at.xy + u_cloudMove.xy;
    float thick = puffsAt(place, blur);
    if (thick > 0.0) thick = eaten(thick, place, blur);
    blocked = thin.a * 0.95;
    if (thick <= 0.0) return thin;

    // What the sunlight goes through before it gets here: the clouds on the sun's side.
    float depth = thick * u_cloudShape.z, through = 0.0;
    vec2 way = u_cloudSun.xz / max(u_cloudSun.y, 0.25) * 0.9 / float(u_cloudSteps);
    for (int i = 1; i <= u_cloudSteps; i++) through += puffsAt(place + way * (float(i) - 0.5), blur + 1.0);
    through *= u_cloudShape.z / float(u_cloudSteps);

    // From under them: the thicker, the darker.
    float lumps = textureLod(u_cloudMap, place * u_cloudShape.x * 2.3 + u_cloudMove.zw, blur + 1.2).g - 0.5;
    float under = depth * (1.0 - lumps * 0.9);
    float sun = exp(-through * 2.2) * mix(1.0, 0.45, smoothstep(0.0, 1.4, under)) + 0.1;
    float rim = forward * forward * 2.2 * exp(-depth * 3.5);
    vec3 color = u_cloudLight * (sun + rim) + u_cloudShade * mix(1.05, 0.5, min(under, 1.2) / 1.2);

    // Far ones go into the air.
    float cover = (1.0 - exp(-depth * 6.0)) * exp(-at.z / CLOUDS_SEEN);
    vec4 all = overIce(color, cover, thin);
    blocked = all.a * 0.95;
    return all;
}

float cloudOpacity() {
    return 1.0;
}
