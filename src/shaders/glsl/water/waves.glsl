// The water's waves: the same sum as WaterWaves (src/water/water-waves.ts),
// which tells scripts the surface's height. Change both together.
#define WAVES 4

// Per wave: direction times 2 pi / length (x, z), height (m), and its turn now (radians).
uniform vec4 u_waves[WAVES];
// 1: round waves; more: narrow crests and wide troughs.
uniform float u_waveCrest;

// Height of the surface over its level at p (world x, z), and its slopes along
// x and z. `cell` is how far apart the points are that will show it: waves too
// short for them are left out (0 for all of them).
vec3 wavesAt(vec2 p, float cell) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < WAVES; i++) {
        vec4 w = u_waves[i];
        float kept = 1.0 - smoothstep(0.2, 0.4, cell * length(w.xy) / 6.2831853);
        float phase = dot(w.xy, p) - w.w;
        float s = max(0.5 + 0.5 * sin(phase), 1e-4);
        float crest = pow(s, u_waveCrest);
        float slope = w.z * kept * u_waveCrest * crest / s * cos(phase);
        sum += vec3(w.z * kept * (2.0 * crest - 1.0), slope * w.xy);
    }
    return sum;
}
