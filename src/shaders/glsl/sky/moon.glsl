uniform vec3 u_moonDirection;
uniform vec4 u_moonColor;
uniform float u_moonSize;        // cosine of the disc's radius
uniform float u_moonFalloff;
uniform float u_moonPhase;       // 0 full, 0.5 new
uniform vec3 u_moonLight;        // where its light comes from, by the phase
uniform vec2 u_moonSpin;         // sine and cosine of its turn
uniform float u_moonEarthshine;
uniform float u_moonTerminatorSoftness;

// Squared sine of the angle to the moon's middle, and of its radius.
float fromMoon(vec3 viewDir) {
    float facing = max(0.0, dot(viewDir, u_moonDirection));
    return 1.0 - facing * facing;
}

float moonRadius() {
    return 1.0 - u_moonSize * u_moonSize;
}

vec3 drawMoon(vec3 sky, vec3 viewDir, vec4 clouds) {
    const float HALO = 0.015;

    float away = fromMoon(viewDir), radius = moonRadius();
    if (away >= radius + HALO || viewDir.y < -0.01) return sky;
    float above = aboveHorizon(viewDir);
#ifdef ATMOSPHERE
    vec3 glow = u_moonColor.rgb * 0.05 * above * pow(1.0 - max(away - radius, 0.0) / HALO, 3.0) * smoothstep(-1.0, 1.0, dot(u_moonLight, u_moonDirection)) * (1.0 - clouds.a * 0.7);
    if (away > radius * 1.1) return sky + glow;
    sky += glow * blocked;         // through clouds there is only its glow, also where it is
#else
    if (away > radius) return mix(sky, u_horizonColor.rgb, 0.1 * above * (1.0 - (away - radius) / HALO));
#endif

    float facing = dot(viewDir, u_moonDirection);
    vec3 normal = normalize(viewDir + u_moonDirection * (sqrt(max(0.0, radius - away)) - facing));
    float lit = smoothstep(-u_moonTerminatorSoftness, u_moonTerminatorSoftness, dot(normal, u_moonLight));

    vec3 turned = normal;
    turned.xz = vec2(normal.x * u_moonSpin.y - normal.z * u_moonSpin.x, normal.x * u_moonSpin.x + normal.z * u_moonSpin.y);
    float seas = skyPatches(turned * 3.5);
    float detail = skyPatches((turned + seas * 0.15) * 12.0);
    vec3 ground = u_moonColor.rgb * mix(0.3, 1.1, smoothstep(0.25, 0.55, mix(seas, detail, 0.35)));
    ground += smoothstep(0.68, 0.72, detail) * 0.25;
    ground *= mix(u_moonEarthshine, 1.0, lit);

#ifdef ATMOSPHERE
    // Its light adds to the sky's: by day its dark side is the sky's blue.
    return sky + ground * smoothstep(u_moonSize - u_moonFalloff, u_moonSize + u_moonFalloff, facing) * above * (1.0 - blocked);
#endif

    float low = 1.0 - max(0.0, viewDir.y);
    ground = mix(ground, sky, mix(0.15, 0.65, low * low));

    float edge = smoothstep(u_moonSize - u_moonFalloff, u_moonSize, facing);
    float seen = edge * mix(u_moonEarthshine, 1.0, smoothstep(0.4, 0.6, cos(u_moonPhase * 6.2831853) * 0.5 + 0.5));
    vec3 moon = mix(mix(sky, ground, seen), clouds.rgb, clouds.a * 0.9);
    return mix(sky, moon, above);
}
