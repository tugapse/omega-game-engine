#version 300 es
precision highp float;

// Clouds with a volume, over the whole sky (CloudDome): goes through them from
// the ground and adds up the light they send. Where they are is where the flat
// ones and their shadow are. Distances are in kilometres.
in vec2 v_uv;
out vec4 fragColor;

@INCLUDE_SKY_CLOUD_PUFFS_FUNC
@INCLUDE_SKY_CLOUD_DOME_FUNC
uniform highp sampler3D u_cloudNoise;  // CloudNoise
uniform vec3 u_cloudSun;               // towards what lights them
uniform float u_cloudHeight;           // from their base to their tops
uniform float u_cloudSize;             // how wide they are: 1 with the default settings
uniform float u_turn;                  // another for each picture: where the steps start

const float PLANET = 6360.0, BASE = 1.3, SEEN = 45.0, SCALE = 2.5;
const int STEPS = 96, LIGHT_STEPS = 5;
const float LARGE = 1.0 / 36.0, SMALL = 0.25; // of the way through; of a large step, in clouds

float toHeight(vec3 way, float height) {
    float down = PLANET * way.y;
    return sqrt(down * down + 2.0 * PLANET * height + height * height) - down;
}

// How high a place is in the layer, from 0 to 1.
float heightAt(vec3 at) {
    return (at.y + dot(at.xz, at.xz) / (2.0 * PLANET) - BASE) / u_cloudHeight;
}

// How dense they are, from 0 to 1. `fine`: with the small lumps of their edges.
float densityAt(vec3 at, float high, float blur, bool fine) {
    if (high <= 0.0 || high >= 1.0) return 0.0;
    float thick = puffsAt(at.xz + u_cloudMove.xy, blur);
    if (thick <= 0.0) return 0.0;
    vec3 p = vec3(at.x + u_cloudMove.x, high * u_cloudHeight, at.z + u_cloudMove.y) * u_cloudShape.x * 14.0;
    vec4 lumps = textureLod(u_cloudNoise, p * 0.16 + vec3(0.0, u_cloudMove.z, 0.0), 0.0);
    // Flat under, round over: only their thick middles get to the top.
    float base = smoothstep(0.0, 0.16, high - (lumps.g - 0.5) * 0.12);
    float from = 0.6 * pow(high, 1.3) + 0.24 * (1.0 - base) + 0.06;
    float heads = textureLod(u_cloudNoise, p * 0.4 + vec3(0.3, -u_cloudMove.w, 0.7), 0.0).g;
    float density = thick * 1.2 + (lumps.r - 0.5) * 0.4 + (heads - 0.6) * 0.5 - from;
    if (density <= 0.0) return 0.0;
    density = min(density * 2.6, 1.0);
    if (!fine) return density;
    float small = textureLod(u_cloudNoise, p * 0.83 - vec3(0.0, u_cloudMove.w * 2.0, 0.0), 0.0).g * 0.68
        + textureLod(u_cloudNoise, p.zxy * 2.9, 0.0).g * 0.32;
    // Billows over, wisps under.
    float gone = mix(small, 1.0 - small, smoothstep(0.1, 0.4, high)) * u_cloudShape.w * 1.7 * (1.0 - density * 0.5);
    return clamp((density - gone) / max(1.0 - gone, 0.05), 0.0, 1.0);
}

float lobe(float facing, float g) {
    return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * facing, 1.5);
}

// What of the sun gets to a place and is sent on: light goes on bouncing in
// clouds, which is as if some of it went through them with less in its way.
float sunlightAt(vec3 at, float facing, float absorbs, float blur) {
    float through = 0.0, from = 0.0, to = 0.06 * u_cloudSize;
    for (int i = 0; i < LIGHT_STEPS; i++) {
        vec3 p = at + u_cloudSun * mix(from, to, 0.5);
        through += densityAt(p, heightAt(p), blur + 1.0, false) * (to - from);
        from = to;
        to *= 2.1;
    }
    through *= absorbs;
    float light = 0.0, strength = 1.0, less = 1.0, bend = 1.0;
    for (int i = 0; i < 3; i++) {
        light += strength * exp(-through * less) * mix(lobe(facing, -0.2 * bend), lobe(facing, 0.75 * bend), 0.45);
        strength *= 0.55; less *= 0.3; bend *= 0.5;
    }
    return light * 0.75;
}

void main() {
    vec3 way = fromDome(v_uv);
    float from = toHeight(way, BASE), to = min(toHeight(way, BASE + u_cloudHeight), from + max(14.0 * u_cloudSize, 5.0));
    float large = (to - from) * LARGE, facing = dot(way, u_cloudSun);
    float absorbs = 17.0 * u_cloudShape.z / u_cloudSize; // small ones are as thick to look at
    // The size of a texel up there chooses the map's level.
    float blur = max(log2(from * 0.0016 * u_cloudShape.x * 512.0), 0.0);
    // Where each texel starts, so that steps do not show as rings.
    float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy + u_turn * 5.588238, vec2(0.06711056, 0.00583715))));

    vec2 light = vec2(0.0);
    float left = 1.0, away = 0.0, seen = 0.0, s = from + start * large * SMALL, step_ = large;
    int empty = 0;
    for (int i = 0; i < STEPS && left > 0.02 && s < to; i++) {
        vec3 at = way * s;
        float high = heightAt(at), density = densityAt(at, high, blur, true);
        // Large steps until there is a cloud, then back, and small ones until well out of it.
        if (density <= 0.0) {
            if (step_ < large && ++empty > 6) step_ = large;
            s += step_;
            continue;
        }
        empty = 0;
        if (step_ == large) {
            step_ = large * SMALL;
            s -= large - step_;
            continue;
        }
        float kept = exp(-density * absorbs * step_);
        float sun = sunlightAt(at, facing, absorbs, blur);
        // The edges towards the sun send less of it back: there is little yet to send it.
        sun *= mix(1.0, 1.0 - exp(-density * 4.0), 0.5 * (1.0 - max(facing, 0.0)));
        float sky = mix(0.7, 1.4, high) * mix(1.15, 0.7, density);
        float here = left * (1.0 - kept);
        light += vec2(sun, sky) * here;
        away += s * here;
        seen += here;
        left *= kept;
        s += step_;
    }
    float cover = 1.0 - left;
    cover = cover > 0.97 ? 1.0 : cover;
    // Far ones go into the air.
    float air = exp(-away / max(seen, 1e-4) / SEEN) * smoothstep(0.0, 0.03, way.y);
    fragColor = vec4(light / max(seen, 1e-4) * cover * air / SCALE, cover, cover * air);
}
