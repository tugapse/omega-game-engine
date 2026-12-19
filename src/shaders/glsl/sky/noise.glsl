// The sky's noise, read from a small texture (SkyNoise) instead of worked out:
// a texel holds the values of the four corners of its cell at that height, so
// two reads give all eight, blended here in full precision (the GPU's own
// filtering has 256 steps, which show on clouds this large).
uniform highp sampler3D u_skyNoise;

float skyNoise(vec3 p) {
    ivec3 cell = ivec3(floor(p));
    vec3 f = fract(p), u = f * f * (3.0 - 2.0 * f);
    vec4 low = texelFetch(u_skyNoise, cell & 31, 0);
    vec4 high = texelFetch(u_skyNoise, (cell + ivec3(0, 0, 1)) & 31, 0);
    vec4 corners = mix(low, high, u.z);
    vec2 rows = mix(corners.xz, corners.yw, u.x);
    return mix(rows.x, rows.y, u.y);
}

// Three layers, each finer and fainter. From 0 to 0.875.
float skyPatches(vec3 p) {
    float value = 0.5 * skyNoise(p);
    p *= 2.5;
    value += 0.25 * skyNoise(p);
    p *= 2.5;
    return value + 0.125 * skyNoise(p);
}
