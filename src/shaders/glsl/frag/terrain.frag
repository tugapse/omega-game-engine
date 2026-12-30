#version 300 es
precision highp float;
precision highp sampler2DArray;

// The terrain material (terrain/terrain-material.ts): up to 8 layers, each
// placed by rules on height and slope, then by the painted splat on top, and
// blended by the height of their textures. Keep the rules in step with
// TerrainLayers.autoWeights in terrain-rules.ts, which bakes them into the splat.

// The material's number of layers, set by TerrainShader: arrays and loops of
// that size, known when it is compiled, are unrolled and cost only what is used.
#ifndef LAYERS
#define LAYERS 8
#endif
#define MAX_LAYERS LAYERS

uniform int u_fogEnabled;

uniform highp sampler2DArray u_layerAlbedo;   // rgb colour, a height
uniform highp sampler2DArray u_layerNormal;   // rgb normal, a roughness
uniform sampler2D u_splat0;                   // painted weights of layers 0-3
uniform sampler2D u_splat1;                   // layers 4-7
uniform sampler2D u_biomeMap;                 // the biomes' weights over the chunk (corners on its corners)
uniform float u_biomeMapSize;                 // its texels a side
uniform vec4 u_layerBiome[MAX_LAYERS];        // per layer, 1 where each biome lets the rules place it

uniform vec4 u_layerTiling[MAX_LAYERS];   // metres per repeat, normal strength, roughness, auto (1/0)
uniform vec4 u_layerHeight[MAX_LAYERS];   // min, max, blend (m), noise (m)
uniform vec4 u_layerSlope[MAX_LAYERS];    // min, max, blend (degrees), depth of its relief (m)
uniform vec4 u_layerTint[MAX_LAYERS];     // rgb tint, 0
uniform float u_heightBlend;              // depth of the blend by texture height (0 = plain mix)
uniform float u_terrainBaseY;             // world height of the terrain's origin
uniform float u_macroVariation;           // large-scale brightness variation (0 to 1)
uniform vec4 u_brush;                     // the editing brush: world x, z, radius, shown (1/0)
uniform float u_detailDistance;           // beyond it (m) no normal maps, one noise octave
#ifndef CAVE
// The caves near this chunk (terrain/terrain-cave.ts, CaveShape.pack), in the
// terrain's space: the ground on the edge of a hole is cut where it is in their air, so
// a cave's mouth is round, not the cells' steps. Keep in step with
// CaveShape.distance there.
#define MAX_CAVE_SHAPES 16
#define CAVE_BLEND 0.35
uniform int u_caveCount;
uniform vec4 u_caveA[MAX_CAVE_SHAPES];     // one end of a capsule: x, y, z, radius
uniform vec4 u_caveB[MAX_CAVE_SHAPES];     // the other end
uniform float u_caveGroup[MAX_CAVE_SHAPES]; // the cave it belongs to
uniform vec2 u_caveNoise[MAX_CAVE_SHAPES];  // its cave's mouth bumps: how far (m), its seed
uniform vec4 u_caveFrame;                    // world to terrain space: the terrain's position, 1 / its scale
#define CAVE_MOUTH_SCALE 3.6
#define CAVE_SQUASH 1.35

// The same value noise as noise3 in terrain-cave.ts (integer hash, smooth steps).
float caveHash(int i, int j, int k, uint seed) {
    uint n = uint(i) * 374761393u + uint(j) * 668265263u + uint(k) * 1274126177u + seed * 2246822519u;
    n = (n ^ (n >> 13u)) * 1274126177u;
    return float((n ^ (n >> 16u)) & 0xffffu) / 32767.5 - 1.0;
}

float caveNoise(vec3 p, uint seed) {
    vec3 f0 = floor(p);
    ivec3 i = ivec3(f0);
    vec3 f = p - f0;
    vec3 u = f * f * (3.0 - 2.0 * f);
    float a = mix(caveHash(i.x, i.y, i.z, seed), caveHash(i.x + 1, i.y, i.z, seed), u.x);
    float b = mix(caveHash(i.x, i.y + 1, i.z, seed), caveHash(i.x + 1, i.y + 1, i.z, seed), u.x);
    float c = mix(caveHash(i.x, i.y, i.z + 1, seed), caveHash(i.x + 1, i.y, i.z + 1, seed), u.x);
    float e = mix(caveHash(i.x, i.y + 1, i.z + 1, seed), caveHash(i.x + 1, i.y + 1, i.z + 1, seed), u.x);
    return mix(mix(a, b, u.y), mix(c, e, u.y), u.z);
}

#define CAVE_FLOOR 0.6

// A capsule with its floor cut flat (CAVE_FLOOR of its radius below the axis).
float caveCapsule(vec3 p, vec4 a, vec4 b) {
    vec3 d = b.xyz - a.xyz, q = p - a.xyz;
    float len2 = dot(d, d);
    float t = len2 > 0.0 ? clamp(dot(q, d) / len2, 0.0, 1.0) : 0.0;
    float r = mix(a.w, b.w, t);
    vec3 across = q - d * t;
    across.y *= CAVE_SQUASH;
    return max(length(across) - r, a.y + d.y * t - CAVE_FLOOR * r - p.y);
}

float caveSmoothMin(float a, float b, float k) {
    if (k <= 0.0) return min(a, b);
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

// A cave's distance with its mouth bumps.
float caveWithBumps(float d, vec3 p, vec2 bumps) {
    if (bumps.x <= 0.0) return d;
    uint seed = uint(bumps.y);
    float n = caveNoise(p / CAVE_MOUTH_SCALE, seed + 13u) * 0.7 + caveNoise(p / (CAVE_MOUTH_SCALE * 0.4), seed + 29u) * 0.3;
    return d + n * bumps.x;
}

bool inCaveAir(vec3 p) {
    float d = 1e9;
    float group = -1.0;
    vec2 bumps = vec2(0.0);
    for (int i = 0; i < MAX_CAVE_SHAPES; i++) {
        if (i >= u_caveCount) break;
        if (u_caveGroup[i] != group) {
            if (caveWithBumps(d, p, bumps) < 0.0) return true;
            d = 1e9;
            group = u_caveGroup[i];
            bumps = u_caveNoise[i];
        }
        d = caveSmoothMin(d, caveCapsule(p, u_caveA[i], u_caveB[i]), min(u_caveA[i].w, u_caveB[i].w) * CAVE_BLEND);
    }
    return caveWithBumps(d, p, bumps) < 0.0;
}
#endif

#ifdef CAVE
// A cave's walls (terrain/terrain-cave.ts): v_uv.x is how far below the
// ground a point is. Near the mouth the rules go on, so it meets the ground;
// deeper the walls and roof are the wall layer and the floor the floor layer,
// darker the deeper they are.
uniform ivec2 u_caveLayers;               // wall layer, floor layer
uniform vec2 u_caveDark;                  // depth (m) at which it is darkest, how dark (0 to 1)
#endif

in vec2 v_uv;
in vec3 v_normal;
in vec3 v_position;
in vec3 v_tangent;
in vec3 v_bitangent;

out vec4 fragColor;

@INCLUDE_UTIL_FUNC
@INCLUDE_LIGHT_FUNC
@INCLUDE_FOG_FUNC
#ifdef PARALLAX
@INCLUDE_PARALLAX_FUNC
#endif

float band(float x, float lo, float hi, float blend) {
    float b = max(blend, 0.0001);
    return smoothstep(lo - b, lo + b, x) * (1.0 - smoothstep(hi - b, hi + b, x));
}

// How much layer i covers by its rules (layer 0 is the base: everywhere).
// The biomes there let it in by their weights (TerrainLayers.autoWeights does the same).
float ruleCover(int i, float height, float slope, float n, vec4 biome) {
    if (i == 0) return 1.0;
    if (u_layerTiling[i].w < 0.5) return 0.0;
    vec4 h = u_layerHeight[i];
    vec4 s = u_layerSlope[i];
    float hh = height + n * h.w;
    float ss = slope + n * h.w * 0.5;
    return band(hh, h.x, h.y, h.z) * band(ss, s.x, s.y, s.z) * min(dot(biome, u_layerBiome[i]), 1.0);
}

// How the place changes across the screen. Neighbouring pixels may have layers of other
// sizes in the same place of the list: what `texture` worked out from them would draw lines.
vec3 acrossX, acrossY;

// Where the ground is read, seen from above: the pixel's place, moved by the parallax.
vec2 groundAt;

vec4 layerTexel(highp sampler2DArray tex, int i, vec2 at, vec2 dx, vec2 dy, float scale) {
    return textureGrad(tex, vec3(at * scale, float(i)), dx * scale, dy * scale);
}

// Triplanar fades into the plain top view with `tri` (0 to 1).
vec4 sampleLayer(highp sampler2DArray tex, int i, vec3 p, vec3 blend, float tri) {
    float scale = 1.0 / max(u_layerTiling[i].x, 0.01);
    vec4 top = layerTexel(tex, i, groundAt, acrossX.xz, acrossY.xz, scale);
    if (tri <= 0.0) return top;
    vec4 sides = layerTexel(tex, i, p.zy, acrossX.zy, acrossY.zy, scale) * blend.x
               + top * blend.y
               + layerTexel(tex, i, p.xy, acrossX.xy, acrossY.xy, scale) * blend.z;
    return mix(top, sides, tri);
}

// What the layers that show add up to.
struct Ground {
    vec3 color;
    vec3 detail;   // their relief, flat on the ground
    vec3 sides;    // the relief of steep ground, seen from its sides, in the world
    float rough;
};

// Adds a layer, `share` (0 to 1) of the ground.
void addLayer(inout Ground ground, int i, vec3 albedo, float share, float near, float flank, vec3 blend) {
    vec4 own = u_layerTiling[i];
    float scale = 1.0 / max(own.x, 0.01);
    // Far away, the normal map's smallest mip (one texel, its average: about
    // flat, its mean roughness), which every pixel shares in the cache.
    vec4 nm = near < 1.0 ? textureLod(u_layerNormal, vec3(0.5, 0.5, float(i)), 16.0) : vec4(0.0);
    if (near > 0.0) nm = mix(nm, layerTexel(u_layerNormal, i, groundAt, acrossX.xz, acrossY.xz, scale), near);
    ground.color += pow(albedo + 0.0001, vec3(2.2)) * u_layerTint[i].rgb * share;
    ground.detail += vec3((nm.rg * 2.0 - 1.0) * own.y, nm.b * 2.0 - 1.0) * share;
    if (flank > 0.0) {
        vec2 a = layerTexel(u_layerNormal, i, v_position.zy, acrossX.zy, acrossY.zy, scale).rg * 2.0 - 1.0;
        vec2 c = layerTexel(u_layerNormal, i, v_position.xy, acrossX.xy, acrossY.xy, scale).rg * 2.0 - 1.0;
        vec2 d = nm.rg * 2.0 - 1.0;
        ground.sides += (vec3(0.0, a.y, a.x) * blend.x + vec3(d.x, 0.0, d.y) * blend.y + vec3(c.x, c.y, 0.0) * blend.z) * own.y * share;
    }
    ground.rough += nm.a * own.z * share;
}

void main() {
#ifdef CAVE_CUT
    // Only chunks with caves near them have this: a discard anywhere in a
    // program turns off the GPU's early depth test, so the ground hidden
    // behind other ground would be shaded in full.
    if (u_caveCount > 0 && inCaveAir((v_position - u_caveFrame.xyz) * u_caveFrame.w)) discard;
#endif
    acrossX = dFdx(v_position);
    acrossY = dFdy(v_position);
    groundAt = v_position.xz;
    vec3 geo = normalize(v_normal);
    float slope = degrees(acos(clamp(geo.y, 0.0, 1.0)));
    float height = v_position.y - u_terrainBaseY;
    // Near the camera the full detail; it fades out towards u_detailDistance,
    // and beyond the ground costs much less (too far for the detail to show).
    float near = 1.0 - smoothstep(u_detailDistance * 0.7, u_detailDistance, distance(v_position, u_cameraPosition));
#ifdef CAVE
    near = 1.0;
#endif
    // One noise for every rule, so the borders of the layers wander a little
    // (the fine octave only near; 0.5 is its mean).
    float fine = near > 0.0 ? mix(0.5, noise3D(v_position * 0.31), near) : 0.5;
    float n = noise3D(v_position * 0.09) * 0.65 + fine * 0.35 - 0.5;

    // 1. The painting: its weights sum to how much of the rules it covers.
    vec4 s0 = texture(u_splat0, v_uv);
    vec4 s1 = texture(u_splat1, v_uv);
    float ruled = 1.0 - clamp(s0.r + s0.g + s0.b + s0.a + s1.r + s1.g + s1.b + s1.a, 0.0, 1.0);

    // 2. The rules: each layer covers those before it, where the biomes let it, so from the
    // last one down each gets what those over it leave. Only the strongest few are kept:
    // the others would hardly show, and every one that is read costs up to seven texels.
    vec4 biome = texture(u_biomeMap, (v_uv * (u_biomeMapSize - 1.0) + 0.5) / u_biomeMapSize);
#ifdef CAVE
    float under = smoothstep(0.5, 2.5, v_uv.x);
    float floorCover = smoothstep(0.5, 0.8, geo.y + n * 0.3);
    ivec2 caveLayers = min(u_caveLayers, ivec2(MAX_LAYERS - 1));
#endif
    ivec3 layer = ivec3(0);   // the strongest first
    vec3 weight = vec3(0.0);
    float left = 1.0;
    for (int i = MAX_LAYERS - 1; i >= 0; i--) {
        float c = ruleCover(i, height, slope, n, biome), w = c * left;
        left *= 1.0 - c;
#ifdef CAVE
        w *= 1.0 - under;
        if (i == caveLayers.x) w += under * (1.0 - floorCover);
        if (i == caveLayers.y) w += under * floorCover;
#endif
        w = w * ruled + (i < 4 ? s0[i & 3] : s1[i & 3]);
        if (w > weight.x) { weight = vec3(w, weight.xy); layer = ivec3(i, layer.xy); }
        else if (w > weight.y) { weight.yz = vec2(w, weight.y); layer.yz = ivec2(i, layer.y); }
        else if (w > weight.z) { weight.z = w; layer.z = i; }
    }

    // 3. Sample the layers that show, blended by their texture heights.
    // Steep ground takes them from its sides, at any distance: from above they are drawn out into streaks.
    float tri = 0.0;
#ifdef TRIPLANAR
    tri = 1.0 - smoothstep(0.66, 0.76, geo.y);
#endif
#ifdef CAVE
    tri = geo.y < 0.7 ? 1.0 : 0.0;
#endif
    float flank = tri * near;   // their relief shows only near
    vec3 tb = pow(abs(geo), vec3(4.0));
    tb /= max(tb.x + tb.y + tb.z, 0.0001);

#ifdef PARALLAX
    {
        // By the heights of the strongest layer; none where another is about as strong, so its edge does not jump.
        vec3 view = v_position - u_cameraPosition;
        float away = length(view), depth = parallaxDepth(u_layerSlope[layer.x].w, away, weight.x - weight.y, smoothstep(0.7, 0.85, geo.y));
        float scale = 1.0 / max(u_layerTiling[layer.x].x, 0.01);
        if (depth > 0.0005) groundAt += parallaxShift(u_layerAlbedo, float(layer.x), v_position.xz, view / away, geo, depth, scale, acrossX.xz, acrossY.xz);
    }
#endif

    // A texel adds at most u_heightBlend to its layer's score, so a layer this
    // far under the strongest can never reach the blend: it is not sampled.
    float least = max(u_heightBlend > 0.0 ? weight.x - 2.0 * u_heightBlend - 0.12 : 0.0, 0.004);
    vec4 albedo0 = sampleLayer(u_layerAlbedo, layer.x, v_position, tb, tri), albedo1 = vec4(0.0), albedo2 = vec4(0.0);
    vec3 score = vec3(weight.x + albedo0.a * u_heightBlend, -1.0, -1.0);
    if (weight.y > least) {
        albedo1 = sampleLayer(u_layerAlbedo, layer.y, v_position, tb, tri);
        score.y = weight.y + albedo1.a * u_heightBlend;
    }
    if (weight.z > least) {
        albedo2 = sampleLayer(u_layerAlbedo, layer.z, v_position, tb, tri);
        score.z = weight.z + albedo2.a * u_heightBlend;
    }
    // Layers within the blend depth of the strongest show, the higher texels first.
    float floorScore = max(score.x, max(score.y, score.z)) - max(u_heightBlend, 0.0001) - 0.12;
    vec3 share = max(u_heightBlend > 0.0 ? score - floorScore : weight, 0.0) * step(0.0, score);
    share /= max(share.x + share.y + share.z, 0.0001);

    Ground ground = Ground(vec3(0.0), vec3(0.0), vec3(0.0), 0.0);
    if (share.x > 0.0) addLayer(ground, layer.x, albedo0.rgb, share.x, near, flank, tb);
    if (share.y > 0.0) addLayer(ground, layer.y, albedo1.rgb, share.y, near, flank, tb);
    if (share.z > 0.0) addLayer(ground, layer.z, albedo2.rgb, share.z, near, flank, tb);
    vec3 color = ground.color, detail = ground.detail;
    float rough = ground.rough;

    // Large patches a little lighter or darker, against visible tiling.
    color *= 1.0 + (noise3D(v_position * 0.012) - 0.5) * u_macroVariation;

    // The normal map is laid flat on the ground (u along x, v along z), so it
    // is turned onto the surface; on steep sides it is seen from them (triplanar).
    vec3 t = normalize(vec3(1.0, 0.0, 0.0) - geo * geo.x);
    vec3 bt = normalize(cross(t, geo));
    vec3 normal = normalize(mat3(t, bt, geo) * detail);
    normal = normalize(mix(geo, normal, clamp(geo.y * 1.4, 0.0, 1.0)));
    if (flank > 0.0) normal = normalize(mix(normal, normalize(geo + ground.sides * 1.3), flank));

    vec3 lit = calculateLitColorWithNormal(color, normal, 0.04 * (1.0 - rough), rough, 1.0, vec3(0.0));
#ifdef CAVE
    // Deeper, less of the sky's light (ambient and sun) reaches; lights
    // carried in (points, spots) light it all the same.
    {
        vec3 caveView = normalize(u_cameraPosition - v_position);
        float caveRough = clamp(rough * rough, 0.001, 0.999);
        float caveShine = 2.0 / caveRough - 2.0;
        vec3 carried = vec3(0.0);
        for (int i = 0; i < u_lightCounts.y; ++i) carried += applyPointLight(i, color, caveView, normal, caveShine, 0.04 * (1.0 - rough));
        for (int i = 0; i < u_lightCounts.z; ++i) carried += applySpotLight(i, color, caveView, normal, caveShine, 0.04 * (1.0 - rough));
        float dark = u_caveDark.y * smoothstep(0.0, max(u_caveDark.x, 0.01), v_uv.x);
        lit = (lit - carried) * (1.0 - dark) + carried;
    }
#endif

    vec3 fogged = lit;
    if (u_fogEnabled == 1) {
        vec3 mainLightDir = u_lightCounts.x > 0 ? u_dirDirection[0].xyz : vec3(0.0);
        vec3 mainLightCol = u_lightCounts.x > 0 ? u_dirColor[0].rgb : vec3(0.0);
        fogged = applyFog(lit, v_fogOffset, v_position, u_cameraPosition, u_lightCounts.x, mainLightDir, mainLightCol);
    }
    // The brush: a ring and a dot where it would act.
    if (u_brush.w > 0.5) {
        float d = distance(v_position.xz, u_brush.xy);
        float width = max(u_brush.z * 0.035, 0.12);
        float ring = 1.0 - smoothstep(width * 0.5, width, abs(d - u_brush.z));
        float centre = 1.0 - smoothstep(width * 0.6, width, d);
        fogged = mix(fogged, vec3(1.0, 0.82, 0.25), max(ring, centre) * 0.9);
        fogged = mix(fogged, fogged * 1.15 + vec3(0.03), step(d, u_brush.z) * 0.35);
    }
    fragColor = vec4(max(fogged, 0.0), 1.0);
}
