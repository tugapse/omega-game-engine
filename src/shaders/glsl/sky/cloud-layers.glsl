// The clouds of a sky with an atmosphere: a layer of puffs lit by the sun
// through themselves, and thin ice above them. Distances are in kilometres.
uniform sampler2D u_cloudMap;      // CloudMap
uniform vec4 u_cloudShape;         // map repeats per km, how much of the sky they cover, thickness, how eaten their edges are
uniform vec4 u_cloudMove;          // where the wind has taken them, and how far their shapes have changed
uniform float u_cirrus;
uniform int u_cloudSteps;          // looks towards the sun
uniform vec3 u_cloudSun;           // towards what lights them: the sun, or the moon at night
uniform vec3 u_cloudLight;         // its light up there (CloudColoring)
uniform vec3 u_cloudShade;         // the light of the sky

// Where a direction meets a layer over a round planet: x and z, and how far it is.
vec3 onLayer(vec3 viewDir, float height) {
    const float PLANET = 6360.0;
    float down = PLANET * max(viewDir.y, 0.0);
    float away = sqrt(down * down + 2.0 * PLANET * height + height * height) - down;
    return vec3(viewDir.xz * away, away);
}

// How thick the clouds are over a place, from 0 to 1. `blur` is the map's level.
float puffsAt(vec2 place, float blur) {
    const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
    vec2 p = place * u_cloudShape.x;
    // Two sizes that move apart: the clouds change as they go, and the map does not show that it repeats.
    float shape = textureLod(u_cloudMap, p, blur).r * 0.7 + textureLod(u_cloudMap, TURN * p * 1.71 + u_cloudMove.zw, blur + 0.8).r * 0.3;
    float many = textureLod(u_cloudMap, TURN * p * 0.23, 0.0).a - 0.5;
    float from = 1.0 - clamp(u_cloudShape.y + many * 0.5 * (1.0 - u_cloudShape.y), 0.0, 1.0);
    // The more they cover the longer they take to get to their thickest, or they would be flat.
    return clamp((shape - from) / (0.4 + 0.45 * u_cloudShape.y), 0.0, 1.0);
}

float eaten(float thick, vec2 place, float blur) {
    vec2 p = place * u_cloudShape.x;
    float fine = textureLod(u_cloudMap, p * 3.7 + u_cloudMove.zw * 2.0, blur + 1.9).g * 0.6 + textureLod(u_cloudMap, p * 11.3 - u_cloudMove.zw * 3.0, blur + 3.5).g * 0.4;
    float gone = (1.0 - fine) * u_cloudShape.w * (1.0 - thick * 0.7);
    return clamp((thick - gone) / (1.0 - gone), 0.0, 1.0);
}

// Their colour, and in alpha how much of the sky behind them they hide.
vec4 cloudsAt(vec3 viewDir) {
    const float HEIGHT = 1.6, ICE_HEIGHT = 8.0, SEEN = 45.0;

    vec3 at = onLayer(viewDir, HEIGHT), ice = onLayer(viewDir, ICE_HEIGHT);
    // The map's level by the size of a pixel up there: worked out here, as branches have no derivatives.
    vec2 dx = dFdx(at.xy), dy = dFdy(at.xy);
    float blur = 0.25 * log2(max(dot(dx, dx) * dot(dy, dy), 1e-24)) + log2(u_cloudShape.x * 512.0);
    if (viewDir.y <= 0.0) return vec4(0.0);
    blur = max(blur, 0.0);

    float facing = dot(viewDir, u_cloudSun), forward = max(facing, 0.0);
    forward *= forward; forward *= forward;

    vec4 thin = vec4(0.0);
    if (u_cirrus > 0.0) {
        vec2 p = (ice.xy + u_cloudMove.xy * 1.6) * 0.022;
        float wisps = textureLod(u_cloudMap, p, max(blur - 1.0, 0.0)).b * mix(0.4, 1.0, textureLod(u_cloudMap, p * 3.1, blur).b);
        float patches = textureLod(u_cloudMap, p.yx * 0.37, 0.0).a;
        thin.a = smoothstep(0.75 - 0.6 * u_cirrus, 1.15, wisps * (0.4 + patches)) * 0.75 * exp(-ice.z / (SEEN * 3.0));
        thin.rgb = u_cloudLight * (0.75 + 0.8 * forward) + u_cloudShade * 0.6;
    }

    vec2 place = at.xy + u_cloudMove.xy;
    float thick = puffsAt(place, blur);
    if (thick > 0.0) thick = eaten(thick, place, blur);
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
    float cover = (1.0 - exp(-depth * 6.0)) * exp(-at.z / SEEN);
    float all = cover + thin.a * (1.0 - cover);
    return vec4((color * cover + thin.rgb * thin.a * (1.0 - cover)) / max(all, 1e-5), all);
}

float cloudOpacity() {
    return 1.0;
}
