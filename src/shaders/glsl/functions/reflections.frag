// What is around a surface, as it reflects it: the sky, and the place a
// reflection probe photographed. Include it before the light functions.
#define REFLECTIONS

// The last level of those cubemaps: what the roughest surface reflects.
#define ENVIRONMENT_LAST 5.0

uniform samplerCube u_skyMap;
uniform samplerCube u_probeMap;
// 1 when the mesh is in a probe's box.
uniform int u_probeOn;
// The world -> a box of 1 m a side around the origin.
uniform mat4 u_probeBox;
// Where the probe is.
uniform vec3 u_probeEye;
// How far out of each side of the box it fades away (in boxes).
uniform vec3 u_probeBlend;
// Strength, and how much of the light around it gives.
uniform vec2 u_probeLevel;

// How much of the probe holds at a point: all inside its box, less and less around it.
float probeWeight(vec3 position) {
    vec3 past = max(abs((u_probeBox * vec4(position, 1.0)).xyz) - 0.5, 0.0) / max(u_probeBlend, vec3(0.0001));
    return smoothstep(1.0, 0.0, max(past.x, max(past.y, past.z)));
}

// A direction seen from a point, as the probe sees the same thing: what is
// reflected is taken to be on the box's walls.
vec3 probeDirection(vec3 position, vec3 direction) {
    vec3 from = clamp((u_probeBox * vec4(position, 1.0)).xyz, -0.4999, 0.4999), along = mat3(u_probeBox) * direction;
    vec3 walls = (sign(along) * 0.5 - from) / (along + (1.0 - abs(sign(along))) * 1e-6);
    vec3 far = mix(walls, vec3(1e6), vec3(equal(along, vec3(0.0))));
    return position + direction * min(far.x, min(far.y, far.z)) - u_probeEye;
}

// What is in a direction, as a surface of that roughness blurs it.
vec3 environmentAt(vec3 position, vec3 direction, float roughness) {
    float level = roughness * ENVIRONMENT_LAST;
    float probe = u_probeOn == 1 ? probeWeight(position) : 0.0;
    vec3 seen = probe < 1.0 ? textureLod(u_skyMap, direction, level).rgb : vec3(0.0);
    if (probe > 0.0) seen = mix(seen, textureLod(u_probeMap, probeDirection(position, direction), level).rgb * u_probeLevel.x, probe);
    return seen;
}

// The light from all around, with the probe's in place of the scene's where it gives it.
vec3 probeAmbient(vec3 ambient, vec3 position, vec3 normal) {
    if (u_probeOn == 0 || u_probeLevel.y <= 0.0) return ambient;
    return mix(ambient, textureLod(u_probeMap, normal, ENVIRONMENT_LAST).rgb * u_probeLevel.x, probeWeight(position) * u_probeLevel.y);
}

// How much of it a surface gives back: `head` of it seen straight on, all of it
// at a low angle, less when it is rough (Karis' fit of the GGX integral).
vec3 mirrored(vec3 head, float roughness, float facing) {
    vec4 r = roughness * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
    float a = min(r.x * r.x, exp2(-9.28 * facing)) * r.x + r.y;
    vec2 ab = vec2(-1.04, 1.04) * a + r.zw;
    return head * ab.x + ab.y;
}

// The material's: how much it reflects, and how much of a metal it is (its
// reflection takes its colour, and it has no colour of its own besides).
uniform float u_reflection;
uniform float u_metallic;
