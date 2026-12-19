#version 300 es
precision highp float;

// What the camera sees from under water: the water between it and each thing,
// the net of light on what is lit through the waves, shafts of sunlight, and the
// line of the surface across the lens when it is half in. Places are relative
// to the camera, so that they stay precise far from the world's origin.

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_screenTexture;
uniform highp sampler2D u_depth;
uniform mat4 u_fromClip;
uniform vec3 u_eye;
uniform float u_time;
// Into the sheet's 1 x 1 square; the surface's level (m, world), distance between its vertices.
uniform mat4 u_toSheet;
uniform float u_level;
uniform float u_cell;
uniform vec3 u_shallowColor;
uniform vec3 u_deepColor;
// The light on the surface from all around and from the sun, and the way to the sun.
uniform vec3 u_skyLight;
uniform vec3 u_sunLight;
uniform vec3 u_toSun;
// Strength, how far one sees (m), sway, depth of the deep colour (m).
uniform vec4 u_look;
// Strength of the net of light and of the shafts.
uniform vec2 u_rays;

@INCLUDE_UTIL_FUNC
@INCLUDE_WAVES_FUNC
@INCLUDE_NOISE_FUNC

#define SHAFT_STEPS 6

vec3 linear(vec3 c) {
    return pow(c + 0.0001, vec3(2.2));
}

// Where a pixel at a depth is, from the camera.
vec3 placeAt(vec2 uv, float depth) {
    vec4 p = u_fromClip * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
}

// How far under the surface a place is (m).
float under(vec3 place) {
    vec2 world = place.xz + u_eye.xz;
    return u_level + wavesAt(world, u_cell).x - (place.y + u_eye.y);
}

// Thin bright lines that wander, as waves gather light: 0 to 1.
float net(vec2 p) {
    float t = u_time * 0.35;
    p += (slopeNoise(p * 0.5 + t * 0.4).yz) * 0.35;
    float a = 1.0 - abs(2.0 * slopeNoise(p * 0.9 + vec2(t, t * 0.6)).x - 1.0);
    float b = 1.0 - abs(2.0 * slopeNoise(p.yx * 1.1 - vec2(t * 0.7, t)).x - 1.0);
    float line = a * b;
    return line * line * line;
}

// Smooth noise alone: for the shafts, looked up many times.
float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f *= f * (3.0 - 2.0 * f);
    return mix(mix(rand(i), rand(i + vec2(1.0, 0.0)), f.x), mix(rand(i + vec2(0.0, 1.0)), rand(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Where the waves let more light through: 0 to 1.
float gap(vec2 p) {
    float line = 1.0 - abs(2.0 * soft(p * 0.5 + u_time * vec2(0.14, 0.09)) - 1.0);
    return line * line * line * line;
}

// The point of the surface the sun's light comes through to reach a place.
vec2 entry(vec3 place, float depth) {
    return place.xz + u_eye.xz + u_toSun.xz / max(u_toSun.y, 0.25) * depth;
}

void main() {
    vec3 scene = texture(u_screenTexture, v_uv).rgb;
    vec3 lens = placeAt(v_uv, 0.0);
    float dip = under(lens);
    vec2 sheet = (u_toSheet * vec4(lens + u_eye, 1.0)).xz;
    float edge = max(fwidth(dip), 1e-6);
    if (dip < -2.0 * edge || max(abs(sheet.x), abs(sheet.y)) > 0.5) {
        fragColor = vec4(scene, 1.0);
        return;
    }

    // The sway fades towards the screen's borders and the waterline, so that it
    // brings in nothing from outside them.
    vec2 border = min(v_uv, 1.0 - v_uv);
    float steady = smoothstep(0.0, 0.06, min(border.x, border.y)) * smoothstep(0.0, 40.0, dip / edge);
    vec2 sway = vec2(sin(v_uv.y * 11.0 + u_time * 1.3) + sin(v_uv.y * 23.0 - u_time * 0.9) * 0.5,
                     sin(v_uv.x * 9.0 + u_time * 1.1) + sin(v_uv.x * 19.0 - u_time * 1.6) * 0.5);
    vec2 uv = v_uv + sway * 0.004 * u_look.z * u_look.x * steady;
    vec3 seen = texture(u_screenTexture, uv).rgb;
    vec3 place = placeAt(uv, texture(u_depth, uv).r);
    vec3 path = place - lens;
    float away = length(path);
    vec3 ray = path / max(away, 1e-5);

    // The water ends at the surface and at the sheet's sides.
    vec3 slope = mat3(u_toSheet) * ray;
    vec2 sides = (0.5 - sheet * vec2(slope.x < 0.0 ? -1.0 : 1.0, slope.z < 0.0 ? -1.0 : 1.0)) / max(abs(slope.xz), vec2(1e-6));
    float through = min(away, max(min(sides.x, sides.y), 0.0));
    if (ray.y > 0.0) through = min(through, max(dip, 0.0) / max(ray.y, 1e-4) + 0.5);

    float sun = dot(u_sunLight, vec3(0.333));
    float sight = max(u_look.y, 0.1);
    float depth = under(place);
    if (u_rays.x > 0.0 && sun > 0.0 && depth > 0.02 && through >= away * 0.999) {
        // Sharp near the surface and soft farther down.
        float strength = u_rays.x * smoothstep(0.02, 0.4, depth) * exp(-depth / sight) * exp(-away / sight) * min(sun, 1.5);
        seen *= 1.0 + strength * (net(entry(place, depth)) * 7.0 - 0.6);
    }

    // Deeper, the water is darker; towards the surface it is lighter.
    float deep = smoothstep(0.0, 1.0, max(dip, 0.0) / max(u_look.w, 0.01));
    vec3 tint = linear(mix(u_shallowColor, u_deepColor, deep));
    vec3 body = tint * (u_skyLight + u_sunLight) * mix(0.55, 1.35, smoothstep(-0.8, 0.9, ray.y));
    // The colours the water lacks go first.
    vec3 lost = 1.0 + 0.9 * (1.0 - tint / max(max(tint.r, tint.g), max(tint.b, 1e-4)));
    vec3 color = mix(body, seen, exp(-2.3 * lost * through / sight));

    if (u_rays.y > 0.0 && sun > 0.0) {
        float reach = min(through, sight), stride = reach / float(SHAFT_STEPS);
        float at = rand(gl_FragCoord.xy) * stride, shafts = 0.0;
        for (int i = 0; i < SHAFT_STEPS; i++, at += stride) {
            vec3 p = lens + ray * at;
            float d = max(dip - ray.y * at, 0.0);
            shafts += gap(entry(p, d)) * exp(-(d + at) / sight);
        }
        // Brighter looking towards the sun.
        float toward = 0.35 + 1.3 * pow(max(dot(ray, u_toSun), 0.0), 4.0);
        color += (tint + 0.06) * u_sunLight * shafts / float(SHAFT_STEPS) * (1.0 - exp(-2.0 * reach / sight)) * toward * u_rays.y * 4.0;
    }

    color = mix(scene, color, u_look.x);
    // The film of water where the surface crosses the lens.
    float film = 1.0 - smoothstep(0.0, 3.0, abs(dip / edge - 1.0));
    color = mix(color, color * 0.6 + tint * (u_skyLight + u_sunLight) * 0.5, film * 0.6 * u_look.x);
    fragColor = vec4(mix(scene, color, smoothstep(-2.0, 0.0, dip / edge)), 1.0);
}
