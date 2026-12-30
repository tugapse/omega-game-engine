// The light of an atmosphere in a direction, for the sky and for the fog.
// `pictures` are those Atmosphere works out: the air's light and the haze's.

// How the haze spreads the sun's light: a glow around it. The same as Air.hazePhase.
float hazePhase(float facing) {
    const float G = 0.8, K = 0.1193662 * (1.0 - G * G) / (2.0 + G * G);
    float d = 1.0 + G * G - 2.0 * G * facing;
    return K * (1.0 + facing * facing) / (d * sqrt(d));
}

// tint: the air's colour times its brightness; night: the light there is without a sun.
// facing: the cosine between the sun and where one looks, for the glow around it.
// level: 1 looking level, 0 straight down, where every way round has the same light.
vec3 airLightFacing(highp sampler2DArray pictures, vec3 viewDir, vec3 sunDir, float facing, float level, vec3 tint, vec3 night) {
    const vec2 SIZE = vec2(32.0, 64.0);
    vec2 view = viewDir.xz, sun = sunDir.xz;
    float around = acos(clamp(dot(view, sun) * inversesqrt(max(dot(view, view) * dot(sun, sun), 1e-10)), -1.0, 1.0)) / 3.14159265;
    around = mix(0.5, around, level);
    float height = asin(clamp(viewDir.y, -1.0, 1.0)) / 1.57079633;
    vec2 uv = vec2((around * (SIZE.x - 1.0) + 0.5) / SIZE.x, 0.5 + 0.5 * sign(height) * sqrt(abs(height)));
    // They are in a corner of their texture (AtmosphereTexture).
    uv = clamp(uv * SIZE, vec2(0.5), SIZE - 0.5) / vec2(textureSize(pictures, 0).xy);
    vec3 light = textureLod(pictures, vec3(uv, 0.0), 0.0).rgb;
    light += textureLod(pictures, vec3(uv, 1.0), 0.0).rgb * hazePhase(facing);
    // At night the air still has a little light of its own, more of it low in the sky.
    float low = 1.0 - abs(viewDir.y);
    return light * tint + night * mix(0.6, 1.6, low * low * low) * (viewDir.y < 0.0 ? exp(viewDir.y * 8.0) : 1.0);
}

vec3 airLight(highp sampler2DArray pictures, vec3 viewDir, vec3 sunDir, vec3 tint, vec3 night) {
    return airLightFacing(pictures, viewDir, sunDir, dot(viewDir, sunDir), 1.0, tint, night);
}
