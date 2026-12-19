#version 300 es
precision highp float;

// Water over the scene drawn so far (SceneCopy): what is under it shows
// through, less and less with the depth, and foam gathers where it is shallow.

layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};

uniform int u_fogEnabled;
uniform float u_time;

uniform sampler2D u_sceneColor;
uniform highp sampler2D u_sceneDepth;

uniform vec3 u_shallowColor;
uniform vec3 u_deepColor;
// Depth (m) at which the colour is all the deep one; how far one sees through
// the water (m); how much it bends what is under it; strength of the ripples.
uniform vec4 u_body;
// Whether it mirrors what is around it, tinted by the colour; else the colour alone.
uniform int u_reflectsSky;
uniform vec3 u_reflectionColor;
// Strength of the reflected colour, strength of the lights' glint.
uniform vec2 u_shine;
uniform vec3 u_foamColor;
// Amount, depth it reaches (m), size of its bubbles (m), speed.
uniform vec4 u_foam;
// Foam on the crests, and the height of the waves (m).
uniform vec2 u_crestFoam;

in vec2 v_uv;
in vec3 v_normal;
in vec3 v_position;
in vec3 v_tangent;
in vec3 v_bitangent;

out vec4 fragColor;

@INCLUDE_UTIL_FUNC
@INCLUDE_REFLECTION_FUNC
@INCLUDE_LIGHT_FUNC
@INCLUDE_FOG_FUNC
@INCLUDE_WAVES_FUNC
@INCLUDE_NOISE_FUNC

vec3 linear(vec3 c) {
    return pow(c + 0.0001, vec3(2.2));
}

// Distance in front of the camera (m) of a depth-buffer value.
float viewDistance(float depth) {
    float ndc = depth * 2.0 - 1.0;
    bool perspective = u_projectionMatrix[3][3] < 0.5;
    return perspective
        ? u_projectionMatrix[3][2] / (ndc + u_projectionMatrix[2][2])
        : (u_projectionMatrix[3][2] - ndc) / u_projectionMatrix[2][2];
}

@INCLUDE_MIRROR_FUNC

// One layer of ripples, turned by an angle (its cosine and sine).
vec2 rippleLayer(vec2 p, vec2 turn, float scale, vec2 drift) {
    mat2 turned = mat2(turn.x, turn.y, -turn.y, turn.x);
    return slopeNoise(turned * p * scale + drift).yz * turned;
}

// Slopes of the small ripples; the finer ones only where they are bigger than a
// pixel. Each layer is turned differently: alone it shows the grid of its noise.
vec2 ripples(vec2 p, float away) {
    if (away > 260.0) return vec2(0.0);
    vec2 drift = vec2(0.31, 0.22) * u_time;
    vec2 slopes = rippleLayer(p, vec2(0.878, 0.479), 0.8, drift) * 0.05 + rippleLayer(p, vec2(0.267, -0.964), 1.5, -drift) * 0.05;
    if (away < 120.0) slopes += rippleLayer(p, vec2(-0.416, 0.909), 2.9, drift * 1.7) * 0.05 * (1.0 - smoothstep(50.0, 120.0, away));
    if (away < 60.0) slopes += rippleLayer(p, vec2(-0.990, -0.141), 6.1, drift * 2.3) * 0.035 * (1.0 - smoothstep(20.0, 60.0, away));
    return slopes * (1.0 - smoothstep(80.0, 260.0, away));
}

// Bubbles: 0 inside them, 1 on the froth between them.
float froth(vec2 p, float phase) {
    vec2 cell = floor(p), f = fract(p);
    float nearest = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        vec2 r = vec2(rand(cell + o), rand(cell + o + 17.3));
        vec2 d = o + 0.5 + 0.4 * sin(phase + 6.2831853 * r) - f;
        nearest = min(nearest, dot(d, d));
    }
    return sqrt(nearest);
}

// How much foam covers the water: near the shore (`near` is 1 at it, 0 where
// the foam ends) and on the crests.
float foamAt(vec2 p, float near, float crest) {
    float most = max(near, crest);
    if (most <= 0.0) return 0.0;
    float phase = u_time * u_foam.w;
    vec2 q = p / max(u_foam.z, 0.01);
    q += (slopeNoise(q * 0.35 + phase * 0.1).x - 0.5) * 1.2;
    float pattern = froth(q, phase) * 0.65 + froth(q * 2.3 + 5.1, phase * 1.4) * 0.35;
    // Patches with more of it and patches with less: an even band would draw the shore's outline.
    near *= 0.45 + 0.75 * (slopeNoise(p * 0.09 + phase * 0.01).x * 0.6 + slopeNoise(p.yx * 0.31 - phase * 0.02).x * 0.4);
    // Lines of foam that run up the shore and fade as they arrive.
    float line = sin((near * 2.2 - phase * 0.25) * 6.2831853 + slopeNoise(p * 0.4).x * 4.0);
    float cover = near + 0.22 * smoothstep(0.3, 1.0, line) * near * (1.0 - near) * 4.0;
    // Never all covered, so that the bubbles still show; thin foam has no outline.
    cover = min(max(cover, crest), 0.85);
    return smoothstep(1.0 - cover, 1.6 - cover, pattern + 0.12) * smoothstep(0.0, 0.35, cover);
}

// What is mirrored in a direction. Far away each pixel holds many waves turned
// every way: together they mirror a blurred sky.
vec3 aroundAt(vec3 direction, float away, float mirror) {
    direction.y = abs(direction.y);
    // Looking down into the water what it mirrors is too faint to look for.
    vec4 scene = mirror > 0.04 ? sceneMirror(v_position, direction) * smoothstep(0.04, 0.07, mirror) : vec4(0.0);
    vec3 around = scene.a < 1.0 ? environmentAt(v_position, direction, mix(0.1, 0.5, smoothstep(20.0, 250.0, away))) : vec3(0.0);
    return around * (1.0 - scene.a) + scene.rgb;
}

void main() {
    vec2 texel = 1.0 / vec2(textureSize(u_sceneDepth, 0));
    vec2 screen = gl_FragCoord.xy * texel;
    bool perspective = u_projectionMatrix[3][3] < 0.5;
    vec3 ahead = -vec3(u_viewMatrix[0][2], u_viewMatrix[1][2], u_viewMatrix[2][2]);
    vec3 toSurface = v_position - u_cameraPosition;
    vec3 ray = perspective ? normalize(toSurface) : ahead;
    float surface = dot(toSurface, ahead);
    float away = length(toSurface);
    bool below = !gl_FrontFacing;

    // For the light, the waves wander: crossing each other straight they would
    // draw a lattice of highlights.
    float turns = length(u_waves[0].xy);
    vec2 wander = (slopeNoise(v_position.xz * turns * 0.31).yz + slopeNoise(v_position.zx * turns * 0.83 + 7.0).yz * 0.6) * 0.8 / turns;
    vec3 wave = wavesAt(v_position.xz + wander, away * 0.004);
    // Far away many waves fall in a pixel: their slopes even out. Patches of
    // rougher and calmer water keep them from looking like a pattern.
    float even = mix(1.0, 0.3, smoothstep(40.0, 350.0, away)) * (0.6 + 0.8 * slopeNoise(v_position.xz * 0.021 + u_time * 0.02).x);
    vec2 slopes = wave.yz * even + ripples(v_position.xz, away) * u_body.w;
    vec3 normal = normalize(vec3(-slopes.x, 1.0, -slopes.y));

    // The water between the surface and what is under this pixel, along the
    // view and straight down.
    float perMetre = 1.0 / max(dot(ray, ahead), 0.05);
    float through = max(viewDistance(texture(u_sceneDepth, screen).r) - surface, 0.0) * perMetre;
    float depth = through * max(-ray.y, 0.0);

    // Bent by the waves, unless that lands on something in front of the water.
    vec2 bend = normal.xz * u_body.z * min(through, 1.5) * u_projectionMatrix[1][1] * 0.35 / (perspective ? max(surface, 1.0) : 1.0);
    vec2 bent = clamp(screen + (mat3(u_viewMatrix) * vec3(bend.x, 0.0, bend.y)).xy, texel, 1.0 - texel);
    float bentThrough = (viewDistance(texture(u_sceneDepth, bent).r) - surface) * perMetre;
    if (bentThrough <= 0.0) { bent = screen; bentThrough = through; }
    vec3 under = texture(u_sceneColor, bent).rgb;

    if (below) {
        // From under it: straight up the scene above shows through a film of
        // water; at a low angle (past 48 degrees) the surface mirrors the water.
        vec3 light = ambientAt(vec3(0.0, 1.0, 0.0));
        for (int i = 0; i < u_lightCounts.x; ++i) light += u_dirColor[i].rgb * clamp(-normalize(u_dirDirection[i].xyz).y * 5.0, 0.0, 1.0);
        float window = smoothstep(0.58, 0.74, dot(ray, normal));
        // As bright as the water beyond it (underwater.frag).
        vec3 mirrored = linear(u_shallowColor) * light * mix(0.95, 1.35, smoothstep(0.0, 0.9, ray.y));
        fragColor = vec4(mix(mirrored, mix(under, linear(u_shallowColor) * light, 0.2), window), 1.0);
        return;
    }

    // Light on it: spread by the water and the foam, and the glint of each light.
    vec3 toEye = -ray;
    vec3 spread = calculateLitColorWithNormal(vec3(1.0), normalize(mix(normal, vec3(0.0, 1.0, 0.0), 0.5)), 0.0, 1.0, 1.0, vec3(0.0));
    vec3 glint = vec3(0.0);
    for (int i = 0; i < u_lightCounts.x; ++i) {
        vec3 toLight = normalize(-u_dirDirection[i].xyz);
        glint += pow(max(dot(normal, normalize(toLight + toEye)), 0.0), 800.0) * step(0.0, toLight.y) * u_dirColor[i].rgb;
    }
    // Where the sun's shadow falls there is no glint: the spread light tells, without the sky's.
    vec3 direct = u_skyLight[0].w > 0.5 ? spread - skyLightAt(vec3(0.0, 1.0, 0.0)) : spread;
    glint *= u_shine.y * 1.2 * smoothstep(0.15, 0.6, dot(direct, vec3(0.333)));

    float bentDepth = bentThrough * max(-ray.y, 0.0);
    vec3 body = mix(linear(u_shallowColor), linear(u_deepColor), smoothstep(0.0, 1.0, bentDepth / max(u_body.x, 0.01)));
    float murk = 1.0 - exp(-2.3 * bentThrough / max(u_body.y, 0.01));

    float facing = max(dot(normal, toEye), 0.0);
    float mirror = (0.02 + 0.98 * pow(1.0 - facing, 5.0)) * u_shine.x;
    vec3 sky = linear(u_reflectionColor);
    sky *= u_reflectsSky == 1 ? aroundAt(reflect(ray, normal), away, mirror) : vec3(clamp(dot(spread, vec3(0.333)), 0.0, 1.2));

    float near = u_foam.y > 0.0 ? 1.0 - clamp(depth / u_foam.y, 0.0, 1.0) : 0.0;
    float crest = u_crestFoam.x * smoothstep(0.35, 0.95, wave.x / max(u_crestFoam.y, 0.001));
    // It thins out into the water's edge, or it would end there in a line.
    float edge = smoothstep(0.0, clamp(u_foam.y * 0.2, 0.05, 0.5), depth);
    float foam = foamAt(v_position.xz, near, crest) * edge * u_foam.x * (1.0 - smoothstep(150.0, 400.0, away) * 0.6);

    vec3 color = mix(body * spread, sky, mirror) + glint * (1.0 - foam);
    float cover = murk + (1.0 - murk) * mirror;
    foam *= 0.92;
    color = mix(color, linear(u_foamColor) * spread, foam);
    cover = max(cover, foam);
    if (u_fogEnabled == 1) {
        vec3 sunDirection = u_lightCounts.x > 0 ? u_dirDirection[0].xyz : vec3(0.0);
        vec3 sunColor = u_lightCounts.x > 0 ? u_dirColor[0].rgb : vec3(0.0);
        color = applyFog(color, v_fogOffset, v_position, u_cameraPosition, u_lightCounts.x, sunDirection, sunColor);
    }
    // A film at the very edge, so the water does not end in a hard line.
    cover *= smoothstep(0.0, 0.15, depth);
    // The glint shows on clear water too.
    fragColor = vec4(max(mix(under, color, clamp(cover + dot(glint, vec3(0.333)) * (1.0 - cover), 0.0, 1.0)), 0.0), 1.0);
}
