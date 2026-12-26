#version 300 es
precision highp float;

// A slice of the lumps of clouds with a volume (CloudNoise), drawn once. It
// repeats every way. From 0 to 1: r: large soft lumps; g: small round ones.
in vec2 v_uv;
out vec4 fragColor;
uniform float u_slice;

vec3 corner(ivec3 cell, int period, uint salt) {
    // Made positive first: % of a negative number is undefined in GLSL, and wrong on some drivers.
    uvec3 c = uvec3((cell + period * 8) % period);
    uint h = c.x * 0x8da6b343u ^ c.y * 0xd8163841u ^ c.z * 0xcb1ab31fu ^ salt * 0x165667b1u;
    h = (h ^ (h >> 15)) * 0x2c1b3c6du;
    h = (h ^ (h >> 12)) * 0x297a2d39u;
    h ^= h >> 15;
    return vec3(h & 0x3ffu, (h >> 10) & 0x3ffu, (h >> 20) & 0x3ffu) / 1023.0;
}

// Round cells: 1 in their middles.
float puffs(vec3 uvw, int period, uint salt) {
    vec3 p = uvw * float(period), f = fract(p);
    ivec3 cell = ivec3(floor(p));
    float near = 1.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec3 to = vec3(x, y, z) + corner(cell + ivec3(x, y, z), period, salt) - f;
        near = min(near, dot(to, to));
    }
    return 1.0 - sqrt(near);
}

// Smooth noise.
float soft(vec3 uvw, int period, uint salt) {
    vec3 p = uvw * float(period), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    ivec3 cell = ivec3(floor(p));
    float value = 0.0;
    for (int i = 0; i < 8; i++) {
        ivec3 at = ivec3(i & 1, (i >> 1) & 1, i >> 2);
        vec3 w = mix(1.0 - u, u, vec3(at));
        value += corner(cell + at, period, salt).x * w.x * w.y * w.z;
    }
    return value;
}

void main() {
    vec3 at = vec3(v_uv, u_slice);
    float large = soft(at, 4, 1u) * 0.35 + puffs(at, 4, 2u) * 0.4 + puffs(at, 8, 3u) * 0.25;
    float small = puffs(at, 5, 4u) * 0.55 + puffs(at, 10, 5u) * 0.3 + puffs(at, 20, 6u) * 0.15;
    fragColor = vec4(smoothstep(0.2, 0.75, large), smoothstep(0.2, 0.8, small), 0.0, 1.0);
}
