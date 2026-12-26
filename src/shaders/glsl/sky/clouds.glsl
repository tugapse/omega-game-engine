uniform float u_cloudTiling;
uniform float u_weatherCondition;  // 0 clear, 1 storm
uniform float u_cloudSparsity;
uniform vec3 u_cloudOffset;        // where the wind and the seed put them
uniform int u_cloudOctaves;
uniform float u_cloudEdgeSoftness;
uniform vec3 u_cloudLight;         // their colours (CloudColoring)
uniform vec3 u_cloudShade;

// Layers of noise, each twice as fine and half as strong. From 0 to 1, whatever their number.
float cloudLayers(vec3 p) {
    float value = 0.0, strength = 0.5, total = 0.0;
    for (int i = 0; i < u_cloudOctaves; i++) {
        value += strength * skyNoise(p);
        total += strength;
        strength *= 0.5;
        p *= 2.05;
    }
    return value / total;
}

// The clouds' colour, and in alpha how much of the sky they cover.
vec4 cloudsAt(vec3 viewDir) {
    // Keeps the cover the sky has always had with its default settings.
    const float COVER = 1.286;

    float edgeFade = smoothstep(0.01, 0.15, viewDir.y);
    if (edgeFade <= 0.0) return vec4(0.0);

    // A flat layer, and around the zenith a dome, where the layer would show its grid.
    vec2 uv = viewDir.xz / (viewDir.y + 0.001) * u_cloudTiling;
    float noise = COVER * cloudLayers(vec3(uv.x, 0.0, uv.y) + u_cloudOffset);
    float zenith = max(0.8 * viewDir.y * viewDir.y * viewDir.y - 0.01, 0.0);
    if (zenith > 0.0) {
        vec3 p = viewDir * (u_cloudTiling * 2.5) + u_cloudOffset;
        noise = mix(noise, (0.5 * skyNoise(p) + 0.25 * skyNoise(p * 2.05)) / 0.75, zenith);
    }

    float base = mix(0.75, 0.15, u_weatherCondition);
    float from = clamp(base + u_cloudSparsity * (1.0 - base), 0.0, 0.98);
    float soft = clamp(u_cloudEdgeSoftness, 0.0, 1.0);
    float spread = mix(0.35, 0.15, u_weatherCondition) * (1.0 + soft * 0.8);
    float cover = smoothstep(from - soft * 0.05, from + spread, noise) * edgeFade;
    if (cover <= 0.0) return vec4(0.0);

    blocked = cover * 0.95;
    return vec4(mix(u_cloudShade, u_cloudLight, smoothstep(0.2, 0.8, noise)), cover);
}

// How much of what is behind them clouds hide at most.
float cloudOpacity() {
    return mix(0.75, 0.98, u_weatherCondition);
}
