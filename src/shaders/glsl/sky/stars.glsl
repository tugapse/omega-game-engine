uniform float u_starIntensity;
uniform float u_starScale;
uniform float u_starSparsity;
uniform mat3 u_starRotation;
uniform float u_starFade;       // 0 by day, 1 at night

vec3 drawStars(vec3 sky, vec3 viewDir) {
    const float PATCH_SIZE = 2.9;  // of the crowded parts of the sky
    const float PATCH_CUT = 0.35;  // under this the sky is nearly empty

    float horizonFade = smoothstep(0.04, 0.25, viewDir.y);
    if (horizonFade <= 0.0 || u_starFade <= 0.0) return sky;

    vec3 direction = u_starRotation * viewDir;
    vec3 cell = floor(direction * u_starScale);
    float fromCenter = length(fract(direction * u_starScale) - 0.5);
    if (fromCenter >= 0.4) return sky;

    // Only the brightest show in the twilight.
    float night = 1.0 - smoothstep(-0.2, 0.1, u_sunDirection.y);
    float star = pow(hash3D(cell), mix(45.0, u_starSparsity, night)) * (1.0 - smoothstep(0.0, 0.4, fromCenter));
    if (star <= 0.0001) return sky;

    star *= mix(0.1, 1.0, smoothstep(PATCH_CUT, PATCH_CUT + 0.3, skyPatches(direction * PATCH_SIZE)));
    star *= horizonFade * u_starFade * mix(0.5, u_starIntensity, night);

    float kind = hash3D(cell + vec3(12.34, 56.78, 90.12));
    vec3 color = vec3(0.98, 0.98, 1.0);
    if (kind <= 0.35) color = mix(color, vec3(0.75, 0.88, 1.0), 0.5);
    else if (kind >= 0.75) color = mix(color, vec3(1.0, 0.92, 0.78), 0.4);
    return max(sky, color * star);
}
