// The sky's light, from the pictures Atmosphere works out: the air's and the haze's.
uniform highp sampler2DArray u_atmosphere;
uniform vec3 u_airTint;      // the air's colour times its brightness
uniform vec3 u_nightColor;

// How the haze spreads the sun's light: a glow around it. The same as Air.hazePhase.
float hazePhase(float facing) {
    const float G = 0.8, K = 0.1193662 * (1.0 - G * G) / (2.0 + G * G);
    float d = 1.0 + G * G - 2.0 * G * facing;
    return K * (1.0 + facing * facing) / (d * sqrt(d));
}

vec3 atmosphereAt(vec3 viewDir) {
    const vec2 SIZE = vec2(32.0, 64.0);
    vec2 view = viewDir.xz, sun = u_sunDirection.xz;
    float around = acos(clamp(dot(view, sun) * inversesqrt(max(dot(view, view) * dot(sun, sun), 1e-10)), -1.0, 1.0)) / 3.14159265;
    float height = asin(clamp(viewDir.y, -1.0, 1.0)) / 1.57079633;
    vec2 uv = vec2((around * (SIZE.x - 1.0) + 0.5) / SIZE.x, 0.5 + 0.5 * sign(height) * sqrt(abs(height)));
    vec3 light = texture(u_atmosphere, vec3(uv, 0.0)).rgb;
    light += texture(u_atmosphere, vec3(uv, 1.0)).rgb * hazePhase(dot(viewDir, u_sunDirection));
    // At night the air still has a little light of its own, more of it low in the sky.
    float low = 1.0 - abs(viewDir.y);
    return light * u_airTint + u_nightColor * mix(0.6, 1.6, low * low * low) * (viewDir.y < 0.0 ? exp(viewDir.y * 8.0) : 1.0);
}
