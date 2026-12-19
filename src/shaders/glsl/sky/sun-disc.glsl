// The sun of a sky with an atmosphere: its disc, darker and redder at the edge.
// The light around it is in the air already.
uniform int u_useSun;       // 2: without the disc
uniform vec4 u_sunTint;     // rgb: what the air leaves of its colour; w: and of its strength
uniform float u_sunRadius;  // radians

vec3 drawSun(vec3 viewDir) {
    if (u_useSun == 2) return vec3(0.0);
    float away = distance(viewDir, u_sunDirection), soft = fwidth(away) + u_sunRadius * 0.02;
    if (away > u_sunRadius + 0.35) return vec3(0.0);
    float above = aboveHorizon(viewDir);

    float from = min(away / u_sunRadius, 1.0), facing = sqrt(1.0 - from * from);
    vec3 disc = pow(vec3(max(facing, 0.02)), vec3(0.35, 0.45, 0.6)) * mix(1.6, 10.0, u_sunTint.w);
    disc *= 1.0 - smoothstep(u_sunRadius - soft, u_sunRadius + soft, away);
    // What eyes and lenses spread.
    float glow = exp(-max(away - u_sunRadius, 0.0) * 16.0) * 0.4 * mix(0.4, 1.0, u_sunTint.w);
    return (disc + glow) * u_sunTint.rgb * above;
}
