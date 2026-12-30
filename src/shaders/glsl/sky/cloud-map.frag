#version 300 es
precision highp float;

// The picture clouds are read from (CloudMap), drawn once. It repeats. All from 0 to 1:
// r: puffs; g: the fine ones that eat their edges; b: wisps of ice, along x; a: where there are more or fewer.

in vec2 v_uv;
out vec4 fragColor;

// Two numbers for a corner of a grid that repeats every `period` cells.
vec2 corner(ivec2 cell, int period, uint salt) {
    // Made positive first: % of a negative number is undefined in GLSL, and wrong on some drivers.
    uvec2 c = uvec2((cell + period * 8) % period);
    uint h = c.x * 0x8da6b343u ^ c.y * 0xd8163841u ^ salt * 0xcb1ab31fu;
    h = (h ^ (h >> 15)) * 0x2c1b3c6du;
    h = (h ^ (h >> 12)) * 0x297a2d39u;
    h ^= h >> 15;
    // Not two halves of 16 bits: NVIDIA's driver reads those wrong, and another way each time.
    return vec2((h >> 1) & 0x7fffu, h >> 17) / 32767.0;
}

// Smooth noise, about -0.7 to 0.7.
float slopes(vec2 p, int period, uint salt) {
    ivec2 cell = ivec2(floor(p));
    vec2 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float v[4];
    for (int i = 0; i < 4; i++) {
        ivec2 at = ivec2(i & 1, i >> 1);
        float angle = corner(cell + at, period, salt).x * 6.2831853;
        v[i] = dot(vec2(cos(angle), sin(angle)), f - vec2(at));
    }
    return mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y);
}

// Round cells: 1 in their middles, 0 far from any.
float puffs(vec2 p, int period, uint salt) {
    ivec2 cell = ivec2(floor(p));
    vec2 f = fract(p);
    float near = 1.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 to = vec2(x, y) + corner(cell + ivec2(x, y), period, salt) - f;
        near = min(near, dot(to, to));
    }
    return 1.0 - sqrt(near);
}

float layers(vec2 uv, int period, int count, uint salt) {
    float value = 0.0, strength = 0.5;
    for (int i = 0; i < count; i++) {
        value += strength * slopes(uv * float(period), period, salt + uint(i));
        period *= 2;
        strength *= 0.5;
    }
    return value;
}

float puffLayers(vec2 uv, int period, uint salt) {
    return puffs(uv * float(period), period, salt) * 0.625
        + puffs(uv * float(period * 2), period * 2, salt + 1u) * 0.25
        + puffs(uv * float(period * 4), period * 4, salt + 2u) * 0.125;
}

void main() {
    vec2 bend = vec2(layers(v_uv, 4, 3, 40u), layers(v_uv, 4, 3, 50u));
    float soft = layers(v_uv, 4, 6, 1u), round_ = puffLayers(v_uv + bend * 0.04, 7, 10u);
    float shape = soft * 0.9 + (round_ - 0.5) * 0.75;
    float fine = puffLayers(v_uv + bend * 0.02, 12, 20u);
    // Long across the wind's way, and bent.
    vec2 along = v_uv + bend * vec2(0.10, 0.16);
    float wisps = layers(vec2(along.x, along.y * 4.0), 4, 6, 30u) + 0.5 * layers(v_uv, 4, 2, 60u);
    float many = layers(v_uv, 3, 2, 70u);
    fragColor = vec4(smoothstep(-0.42, 0.42, shape), smoothstep(0.25, 0.85, fine), smoothstep(-0.35, 0.45, wisps), smoothstep(-0.35, 0.35, many));
}
