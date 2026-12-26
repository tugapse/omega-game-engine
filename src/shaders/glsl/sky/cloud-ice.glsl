// Where clouds are over a round planet, and the thin ice above them. Distances are in kilometres.
uniform float u_cirrus;
uniform vec3 u_cloudSun;           // towards what lights them: the sun, or the moon at night
uniform vec3 u_cloudLight;         // its light up there (CloudColoring)
uniform vec3 u_cloudShade;         // the light of the sky
const float CLOUDS_SEEN = 45.0;

// Where a direction meets a layer: x and z, and how far it is.
vec3 onLayer(vec3 viewDir, float height) {
    const float PLANET = 6360.0;
    float down = PLANET * max(viewDir.y, 0.0);
    float away = sqrt(down * down + 2.0 * PLANET * height + height * height) - down;
    return vec3(viewDir.xz * away, away);
}

// `ice` is onLayer(viewDir, ICE_HEIGHT); `forward` how much the light comes from behind them.
const float ICE_HEIGHT = 8.0;
vec4 iceAt(vec3 ice, float blur, float forward) {
    if (u_cirrus <= 0.0) return vec4(0.0);
    vec2 p = (ice.xy + u_cloudMove.xy * 1.6) * 0.022;
    float wisps = textureLod(u_cloudMap, p, max(blur - 1.0, 0.0)).b * mix(0.4, 1.0, textureLod(u_cloudMap, p * 3.1, max(blur, 0.0)).b);
    float patches = textureLod(u_cloudMap, p.yx * 0.37, 0.0).a;
    float cover = smoothstep(0.75 - 0.6 * u_cirrus, 1.15, wisps * (0.4 + patches)) * 0.75 * exp(-ice.z / (CLOUDS_SEEN * 3.0));
    return vec4(u_cloudLight * (0.75 + 0.8 * forward) + u_cloudShade * 0.6, cover);
}

// Clouds (their colour and cover) in front of the ice.
vec4 overIce(vec3 color, float cover, vec4 ice) {
    float all = cover + ice.a * (1.0 - cover);
    return vec4((color * cover + ice.rgb * ice.a * (1.0 - cover)) / max(all, 1e-5), all);
}
