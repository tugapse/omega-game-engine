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
uniform vec4 u_layerSlope[MAX_LAYERS];    // min, max, blend (degrees), 0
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

// Triplanar fades into the plain top view with `tri` (0 to 1).
vec4 sampleLayer(highp sampler2DArray tex, int i, vec3 p, vec3 blend, float tri) {
    float scale = 1.0 / max(u_layerTiling[i].x, 0.01);
    vec4 top = texture(tex, vec3(p.xz * scale, float(i)));
    if (tri <= 0.0) return top;
    vec4 sides = texture(tex, vec3(p.zy * scale, float(i))) * blend.x
               + top * blend.y
               + texture(tex, vec3(p.xy * scale, float(i))) * blend.z;
    return mix(top, sides, tri);
}

void main() {
#ifdef CAVE_CUT
    // Only chunks with caves near them have this: a discard anywhere in a
    // program turns off the GPU's early depth test, so the ground hidden
    // behind other ground would be shaded in full.
    if (u_caveCount > 0 && inCaveAir((v_position - u_caveFrame.xyz) * u_caveFrame.w)) discard;
#endif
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

    // 1. The rules: each layer covers those before it, where the biomes let it.
    vec4 biome = texture(u_biomeMap, (v_uv * (u_biomeMapSize - 1.0) + 0.5) / u_biomeMapSize);
    float w[MAX_LAYERS];
    for (int i = 0; i < MAX_LAYERS; i++) w[i] = 0.0;
    for (int i = 0; i < MAX_LAYERS; i++) {
        float c = ruleCover(i, height, slope, n, biome);
        for (int j = 0; j < i; j++) w[j] *= 1.0 - c;
        w[i] = c;
    }

#ifdef CAVE
    float under = smoothstep(0.5, 2.5, v_uv.x);
    float floorCover = smoothstep(0.5, 0.8, geo.y + n * 0.3);
    for (int i = 0; i < MAX_LAYERS; i++) w[i] *= 1.0 - under;
    w[min(u_caveLayers.x, MAX_LAYERS - 1)] += under * (1.0 - floorCover);
    w[min(u_caveLayers.y, MAX_LAYERS - 1)] += under * floorCover;
#endif

    // 2. The painting on top: its weights sum to how much it covers.
    vec4 s0 = texture(u_splat0, v_uv);
    vec4 s1 = texture(u_splat1, v_uv);
    float cover = clamp(s0.r + s0.g + s0.b + s0.a + s1.r + s1.g + s1.b + s1.a, 0.0, 1.0);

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

    vec4 albedo[MAX_LAYERS];
    float score[MAX_LAYERS];
    float best = -1.0;
    for (int i = 0; i < MAX_LAYERS; i++) {
        score[i] = -1.0;
        albedo[i] = vec4(0.0);
    }
    float strongest = 0.0;
    for (int i = 0; i < MAX_LAYERS; i++) {
        w[i] = w[i] * (1.0 - cover) + (i < 4 ? s0[i & 3] : s1[i & 3]);
        strongest = max(strongest, w[i]);
    }
    // A texel adds at most u_heightBlend to its layer's score, so a layer this
    // far under the strongest can never reach the blend: it is not sampled.
    float least = u_heightBlend > 0.0 ? strongest - 2.0 * u_heightBlend - 0.12 : 0.0;
    for (int i = 0; i < MAX_LAYERS; i++) {
        if (w[i] < 0.004 || w[i] <= least) continue;
        albedo[i] = sampleLayer(u_layerAlbedo, i, v_position, tb, tri);
        score[i] = w[i] + albedo[i].a * u_heightBlend;
        best = max(best, score[i]);
    }
    // Layers within the blend depth of the strongest show, the higher texels first.
    float floorScore = best - max(u_heightBlend, 0.0001) - 0.12;
    vec3 color = vec3(0.0);
    vec3 detail = vec3(0.0);
    vec3 sides = vec3(0.0);   // the relief of steep ground, seen from its sides, in the world
    float rough = 0.0;
    float total = 0.0;
    for (int i = 0; i < MAX_LAYERS; i++) {
        if (score[i] < 0.0) continue;
        float b = u_heightBlend > 0.0 ? max(score[i] - floorScore, 0.0) : w[i];
        if (b <= 0.0) continue;
        // Far away, the normal map's smallest mip (one texel, its average: about
        // flat, its mean roughness), which every pixel shares in the cache.
        vec4 nm = textureLod(u_layerNormal, vec3(0.5, 0.5, float(i)), 16.0);
        if (near > 0.0) nm = mix(nm, texture(u_layerNormal, vec3(v_position.xz / max(u_layerTiling[i].x, 0.01), float(i))), near);
        color += pow(albedo[i].rgb + 0.0001, vec3(2.2)) * u_layerTint[i].rgb * b;
        detail += vec3((nm.rg * 2.0 - 1.0) * u_layerTiling[i].y, nm.b * 2.0 - 1.0) * b;
        if (flank > 0.0) {
            float scale = 1.0 / max(u_layerTiling[i].x, 0.01);
            vec2 a = texture(u_layerNormal, vec3(v_position.zy * scale, float(i))).rg * 2.0 - 1.0;
            vec2 c = texture(u_layerNormal, vec3(v_position.xy * scale, float(i))).rg * 2.0 - 1.0;
            vec2 d = nm.rg * 2.0 - 1.0;
            sides += (vec3(0.0, a.y, a.x) * tb.x + vec3(d.x, 0.0, d.y) * tb.y + vec3(c.x, c.y, 0.0) * tb.z) * u_layerTiling[i].y * b;
        }
        rough += nm.a * u_layerTiling[i].z * b;
        total += b;
    }
    total = max(total, 0.0001);
    color /= total;
    detail /= total;
    rough /= total;

    // Large patches a little lighter or darker, against visible tiling.
    color *= 1.0 + (noise3D(v_position * 0.012) - 0.5) * u_macroVariation;

    // The normal map is laid flat on the ground (u along x, v along z), so it
    // is turned onto the surface; on steep sides it is seen from them (triplanar).
    vec3 t = normalize(vec3(1.0, 0.0, 0.0) - geo * geo.x);
    vec3 bt = normalize(cross(t, geo));
    vec3 normal = normalize(mat3(t, bt, geo) * detail);
    normal = normalize(mix(geo, normal, clamp(geo.y * 1.4, 0.0, 1.0)));
    if (flank > 0.0) normal = normalize(mix(normal, normalize(geo + sides / total * 1.3), flank));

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
