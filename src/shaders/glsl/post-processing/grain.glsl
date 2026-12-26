// The noise of a film, over the finished picture.
uniform vec3 u_grain;  // strength, side of a grain (pixels), which pattern

float grainHash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
}

vec3 withGrain(vec3 srgb) {
    if (u_grain.x <= 0.0) return srgb;
    float noise = grainHash(vec3(floor(gl_FragCoord.xy / u_grain.y), u_grain.z)) - 0.5;
    // Less of it where it is bright, as on film.
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    return clamp(srgb + noise * u_grain.x * 0.25 * (1.0 - 0.7 * luma), 0.0, 1.0);
}
