#version 300 es
precision highp float;

// One face of one level of an environment cubemap: what a surface of that
// roughness, looked at straight on, reflects of the sharp cubemap (GGX).

uniform samplerCube u_source;
// Turns a direction of the face's view into the world's.
uniform mat3 u_face;
uniform float u_roughness;
// Side of the sharp cubemap (texels).
uniform float u_sourceSize;

in vec2 v_uv;
out vec4 fragColor;

#define SAMPLES 32u
const float PI = 3.14159265;

vec2 hammersley(uint i) {
    uint bits = (i << 16u) | (i >> 16u);
    bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
    bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
    bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
    bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
    return vec2((float(i) + 0.5) / float(SAMPLES), float(bits) * 2.3283064365386963e-10);
}

void main() {
    vec3 n = normalize(u_face * vec3(v_uv * 2.0 - 1.0, -1.0));
    if (u_roughness <= 0.0) {
        fragColor = vec4(textureLod(u_source, n, 0.0).rgb, 1.0);
        return;
    }
    vec3 right = normalize(cross(abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), n));
    vec3 up = cross(n, right);
    float a = u_roughness * u_roughness, a2 = a * a;
    float texelAngle = 4.0 * PI / (6.0 * u_sourceSize * u_sourceSize);
    vec3 sum = vec3(0.0);
    float weight = 0.0;
    for (uint i = 0u; i < SAMPLES; ++i) {
        vec2 r = hammersley(i);
        float cosine = sqrt((1.0 - r.y) / (1.0 + (a2 - 1.0) * r.y));
        float sine = sqrt(1.0 - cosine * cosine);
        vec3 h = right * (cos(2.0 * PI * r.x) * sine) + up * (sin(2.0 * PI * r.x) * sine) + n * cosine;
        vec3 l = 2.0 * dot(n, h) * h - n;
        float facing = dot(n, l);
        if (facing <= 0.0) continue;
        // The rarer a direction is among the samples, the more of the sky each
        // one stands for: read from a blurrier level.
        float d = cosine * cosine * (a2 - 1.0) + 1.0;
        float chance = a2 / (PI * d * d) * 0.25;
        float level = 0.5 * log2(1.0 / (float(SAMPLES) * chance) / texelAngle) + 1.0;
        sum += textureLod(u_source, l, max(level, 0.0)).rgb * facing;
        weight += facing;
    }
    fragColor = vec4(sum / max(weight, 0.0001), 1.0);
}
