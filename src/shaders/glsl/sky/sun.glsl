uniform int u_useSun;       // 2: only the light around it, without the disc
uniform float u_sunSize;    // cosine of the disc's radius
uniform float u_sunFalloff;
uniform vec4 u_sunTint;     // rgb: the disc is multiplied by it; w: how much haze to draw around it
uniform float u_sunGlow;    // the light around it: 1 while it is up, 0 well after it sets

vec3 drawSun(vec3 viewDir) {
    const vec3 CORE = vec3(1.0, 0.98, 0.95), EDGE = vec3(1.0, 0.65, 0.28), HAZE = vec3(0.92, 0.42, 0.3);
    const float REACH = 0.7;             // cosine of how far its light goes
    const float AT_REACH = 0.0138413;    // pow(REACH, 12.0): taken off, or the light would end in a line

    float facing = dot(viewDir, u_sunDirection);
    if (facing < REACH || viewDir.y < -0.15) return vec3(0.0);

    // The light in the air thins out under the horizon; the disc and what is close around it are cut there.
    float wide = (pow(facing, 12.0) - AT_REACH) / (1.0 - AT_REACH) * 0.25;
    vec3 haze = wide * u_sunGlow * smoothstep(-0.15, 0.0, viewDir.y) * HAZE * u_sunColor.rgb * u_sunTint.w;
    if (u_useSun == 2) return haze;

    float above = aboveHorizon(viewDir);
    if (above <= 0.0) return haze;
    float core = smoothstep(u_sunSize - u_sunFalloff, u_sunSize, facing);
    float corona = pow(facing, 180.0) * 0.65 * u_sunGlow;
    vec3 around = cross(viewDir, u_sunDirection);
    float angle = atan(around.y, around.x);
    float rays = max(0.0, sin(angle * 9.0) * sin(angle * 15.0 + 1.2) * cos(angle * 4.0)) * pow(facing, 450.0) * 0.45 * u_sunGlow;
    vec3 coronaColor = mix(HAZE, mix(EDGE, CORE, core), smoothstep(0.0, 0.3, corona + core));
    return (core * CORE + corona * coronaColor + rays * EDGE) * u_sunTint.rgb * above + haze;
}
