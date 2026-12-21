#define MAX_DIRECTIONAL_LIGHTS 5
#define MAX_POINT_LIGHTS 20
#define MAX_SPOT_LIGHTS 20

uniform float u_specularStrength;
uniform float u_roughness;
uniform vec3 u_cameraPosition;
uniform float u_normalMapStrength;

#define MAX_SHADOW_VIEWS 17
#define MAX_SHADOW_SLOTS 7

// Shadow views of the frame, all in one depth atlas (core/render/shadows.ts:
// keep the order and sizes in sync with SHADOWS_LAYOUT).
layout(std140) uniform ShadowsBlock {
    mat4 u_shadowMatrix[MAX_SHADOW_VIEWS];  // world -> light clip space
    vec4 u_shadowRect[MAX_SHADOW_VIEWS];    // atlas uv: x, y, size, size
    vec4 u_shadowParams[MAX_SHADOW_SLOTS];  // texel size, perspective (1/0), 0, first view
    vec4 u_shadowExtra[MAX_SHADOW_SLOTS];   // x: strength (per light)
    vec4 u_shadowAtlas;                     // 1/atlas size, filter taps (1, 4, 16), enabled
};
uniform highp sampler2DShadow u_shadowAtlasMap;
uniform int u_receiveShadows;

uniform sampler2D u_normalMap;
uniform sampler2D u_specularMap;
uniform sampler2D u_roughnessMap;
uniform sampler2D u_aoMap;
uniform sampler2D u_emissiveMap;

// All lights of the frame, uploaded once per frame (core/render/lights-ubo.ts:
// keep the order and sizes in sync with LIGHTS_LAYOUT).
layout(std140) uniform LightsBlock {
    vec4 u_lightAmbient;
    ivec4 u_lightCounts;                        // x directional, y point, z spot
    vec4 u_dirDirection[MAX_DIRECTIONAL_LIGHTS];
    vec4 u_dirColor[MAX_DIRECTIONAL_LIGHTS];    // w: shadow slot (-1 none)
    vec4 u_pointPosition[MAX_POINT_LIGHTS];     // w: range
    vec4 u_pointColor[MAX_POINT_LIGHTS];        // w: shadow slot
    vec4 u_pointAtten[MAX_POINT_LIGHTS];        // constant, linear, quadratic
    vec4 u_spotPosition[MAX_SPOT_LIGHTS];       // w: range
    vec4 u_spotDirection[MAX_SPOT_LIGHTS];
    vec4 u_spotColor[MAX_SPOT_LIGHTS];          // w: shadow slot
    vec4 u_spotCone[MAX_SPOT_LIGHTS];           // cos inner, cos outer
    vec4 u_spotAtten[MAX_SPOT_LIGHTS];
    vec4 u_skyLight[9];                         // w of the first: the sky lights the scene
};

// The sky's light on a surface facing `n` (reflections/ambient-harmonics.ts).
vec3 skyLightAt(vec3 n) {
    return max(u_skyLight[0].rgb + u_skyLight[1].rgb * n.y + u_skyLight[2].rgb * n.z + u_skyLight[3].rgb * n.x
        + u_skyLight[4].rgb * (n.x * n.y) + u_skyLight[5].rgb * (n.y * n.z) + u_skyLight[6].rgb * (3.0 * n.z * n.z - 1.0)
        + u_skyLight[7].rgb * (n.x * n.z) + u_skyLight[8].rgb * (n.x * n.x - n.y * n.y), 0.0);
}

// The light that comes from all around: the scene's ambient light and the sky's.
vec3 ambientAt(vec3 n) {
    return u_skyLight[0].w > 0.5 ? u_lightAmbient.rgb + skyLightAt(n) : u_lightAmbient.rgb;
}

// Face of a point light's cube for a direction from the light: +X -X +Y -Y +Z -Z
// (same rule as ShadowMatrices.cubeFaceFor in shadow-matrices.ts).
int cubeFace(vec3 v) {
    vec3 a = abs(v);
    if (a.x >= a.y && a.x >= a.z) return v.x > 0.0 ? 0 : 1;
    if (a.y >= a.z) return v.y > 0.0 ? 2 : 3;
    return v.z > 0.0 ? 4 : 5;
}

// PCF inside one atlas tile: 1 tap (hard), 4 taps on a grid, or 16 rotated
// Poisson taps; each tap is a hardware 2x2 comparison. Returns 1 lit, 0 shadowed.
float sampleShadowView(int view, vec3 position, float depthBias) {
    vec4 clip = u_shadowMatrix[view] * vec4(position, 1.0);
    if (clip.w <= 0.0) return 1.0;
    vec3 p = clip.xyz / clip.w * 0.5 + 0.5;
    if (p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;

    vec2 poissonDisk[16] = vec2[](
        vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725),
        vec2(-0.09418410, -0.92938870), vec2(0.34495938, 0.29387760),
        vec2(-0.91588581, 0.45778432), vec2(-0.81544232, -0.87912464),
        vec2(-0.38277543, 0.27676845), vec2(0.97484398, 0.75648379),
        vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420),
        vec2(-0.26496911, -0.41893023), vec2(0.79197514, 0.19090188),
        vec2(-0.24188840, 0.99706507), vec2(-0.81409555, 0.14304622),
        vec2(0.19984126, 0.78641367), vec2(0.14383161, -0.14100790)
    );

    vec4 rect = u_shadowRect[view];
    float texel = u_shadowAtlas.x;
    // Stay a texel and a half inside the tile so no tap reads the neighbour.
    vec2 lo = rect.xy + vec2(texel * 1.5);
    vec2 hi = rect.xy + rect.zw - vec2(texel * 1.5);
    vec2 uv = rect.xy + p.xy * rect.zw;
    float ref = p.z - depthBias;

    int taps = int(u_shadowAtlas.y + 0.5);
    if (taps <= 1) return texture(u_shadowAtlasMap, vec3(clamp(uv, lo, hi), ref));
    if (taps <= 4) {
        float sum = 0.0;
        sum += texture(u_shadowAtlasMap, vec3(clamp(uv + vec2(-0.5, -0.5) * texel * 2.0, lo, hi), ref));
        sum += texture(u_shadowAtlasMap, vec3(clamp(uv + vec2( 0.5, -0.5) * texel * 2.0, lo, hi), ref));
        sum += texture(u_shadowAtlasMap, vec3(clamp(uv + vec2(-0.5,  0.5) * texel * 2.0, lo, hi), ref));
        sum += texture(u_shadowAtlasMap, vec3(clamp(uv + vec2( 0.5,  0.5) * texel * 2.0, lo, hi), ref));
        return sum * 0.25;
    }
    float radius = texel * 2.5;

    float angle = rand(p.xy) * 6.283185;
    float c = cos(angle);
    float s = sin(angle);
    float lit = 0.0;
    for (int i = 0; i < 16; i++) {
        vec2 o = vec2(poissonDisk[i].x * c - poissonDisk[i].y * s, poissonDisk[i].x * s + poissonDisk[i].y * c);
        lit += texture(u_shadowAtlasMap, vec3(clamp(uv + o * radius, lo, hi), ref));
    }
    return lit / 16.0;
}

// How much of the sun's shadow is left here: 1 near the camera, 0 at the edges
// of its map. The map follows the camera in steps (ShadowMatrices.directional);
// this goes by the camera itself and ends before the map does on any step, so no
// strip of shadows appears or goes when it moves.
float sunShadowFade(int view) {
    vec3 away = mat3(u_shadowMatrix[view]) * (v_position - u_cameraPosition);
    // The map reaches 1 to each side, 4/3 away from the light and 2/3 towards it.
    float along = away.z > 0.0 ? away.z * 0.75 : away.z * -1.5;
    return 1.0 - smoothstep(0.82, 0.95, max(max(abs(away.x), abs(away.y)), along));
}

// Light reaching a point from shadow slot `slotF` (-1: no shadow).
// lightPos (unused for directional lights) gives the distance for a
// perspective view's texel size and picks a point light's cube face.
float shadowFactor(float slotF, vec3 normal, vec3 toLight, vec3 lightPos, bool isPoint) {
    int slot = int(slotF);
    if (slot < 0 || u_receiveShadows == 0 || u_shadowAtlas.z < 0.5) return 1.0;
    vec4 prm = u_shadowParams[slot];
    vec4 extra = u_shadowExtra[slot];
    float strength = extra.x;
    if (prm.y < 0.5) {
        strength *= sunShadowFade(int(prm.w));
        if (strength <= 0.0) return 1.0;
    }
    // World size of a shadow-map texel here: the biases are in texels, so they
    // stay just big enough against acne and the shadow keeps touching its object.
    float texel = prm.y > 0.5 ? prm.x * length(v_position - lightPos) : prm.x;
    float ndotl = clamp(dot(normal, toLight), 0.0, 1.0);
    // The normal offset is for grazing angles, where acne appears first.
    float sinAngle = sqrt(1.0 - ndotl * ndotl);
    vec3 position = v_position + normal * (extra.z * texel * sinAngle) + toLight * (extra.y * texel);
    int view = int(prm.w) + (isPoint ? cubeFace(v_position - lightPos) : 0);
    float lit = sampleShadowView(view, position, 0.0);
    return mix(1.0, lit, strength);
}

#ifdef PROP_NORMAL
// Baked props carry no tangents: the frame comes from how the position and the
// uv change across the screen. Their images are stored first row at v = 0, so
// "up" in the normal map (green) is towards smaller v.
vec3 propNormal(vec3 n, vec2 uv) {
    vec3 m = texture(u_normalMap, uv).rgb * 2.0 - 1.0;
    vec3 dp1 = dFdx(v_position), dp2 = dFdy(v_position);
    vec2 duv1 = dFdx(uv), duv2 = dFdy(uv);
    vec3 p2 = cross(dp2, n), p1 = cross(n, dp1);
    vec3 t = p2 * duv1.x + p1 * duv2.x;
    vec3 b = p2 * duv1.y + p1 * duv2.y;
    float l = max(dot(t, t), dot(b, b));
    if (l <= 0.0) return n;
    // The frame turns round when the normal points away from the camera (backs of leaves).
    float k = inversesqrt(l) * (dot(dp1, p2) < 0.0 ? -1.0 : 1.0);
    return normalize(t * (k * m.x) - b * (k * m.y) + n * m.z);
}
#endif

#ifdef IMPOSTOR
// Mip levels finer than the planes' slant asks for: it would blur the leaves away.
#define IMPOSTOR_SHARPEN -1.0
flat in mat3 v_impostor;

// The normal the photographed prop had there. Where a texel holds leaves turned
// every way it is shorter than 1, and lit less, as they are together. From
// behind, the photograph shows the far side: its normals are mirrored through
// the plane to face the viewer.
vec3 impostorNormal(vec3 plane, vec2 uv) {
    vec3 n = v_impostor * (texture(u_normalMap, uv, IMPOSTOR_SHARPEN).rgb * 2.0 - 1.0);
    return dot(plane, v_position - u_cameraPosition) > 0.0 ? reflect(n, plane) : n;
}
#endif

#ifdef ROUND_LIGHT
in vec3 v_round;

// The normal of a ball around the crown, whatever way its leaves are turned.
// Below the centre it points outwards, not down: the trunk and the underside
// are lit as the rest.
vec3 roundNormal(vec3 plane) {
    vec3 n = vec3(v_round.x, max(v_round.y, 0.0), v_round.z);
#ifdef IMPOSTOR
    // A plane cuts through the ball: what is seen is the ball's near side.
    float bulge = sqrt(max(1.0 - dot(v_round, v_round), 0.0));
    n += plane * (dot(plane, v_position - u_cameraPosition) > 0.0 ? -bulge : bulge);
#endif
    return length(n) > 0.0001 ? normalize(n) : vec3(0.0, 1.0, 0.0);
}
#endif

vec3 getFinalNormal(vec2 uv) {
    vec3 n = normalize(v_normal);
#ifdef ROUND_LIGHT
    return roundNormal(n);
#endif
#ifdef IMPOSTOR
    return impostorNormal(n, uv);
#endif
#ifdef PROP_NORMAL
    return propNormal(n, uv);
#endif
    
    if (u_normalMapStrength > 0.0) {
        if (length(v_tangent) > 0.0001 && length(v_bitangent) > 0.0001) {
            vec3 normalFromMap = texture(u_normalMap, uv).rgb * 2.0 - 1.0;
            mat3 tbnMatrix = mat3(normalize(v_tangent), normalize(v_bitangent), n);
            vec3 perturbedNormal = tbnMatrix * normalFromMap;
            return normalize(mix(n, normalize(perturbedNormal), u_normalMapStrength));
        }
    }
    return n;
}

vec2 calculateBlinnPhong(vec3 lightDir, vec3 viewDir, vec3 normal, float shininess, float specStrength) {
    float diffuseIntensity = max(dot(normal, lightDir), 0.0);
    float specularIntensity = 0.0;
    
    if (diffuseIntensity > 0.0) {
        vec3 halfVecSum = lightDir + viewDir;
        vec3 halfVec = length(halfVecSum) > 0.0001 ? normalize(halfVecSum) : normal;
        specularIntensity = pow(max(0.0, dot(normal, halfVec)), shininess) * specStrength;
    }
    return vec2(diffuseIntensity, specularIntensity);
}

@INCLUDE_SKY_CLOUD_SHADOW_FUNC

vec3 applyDirectionalLight(int index, vec3 baseColor, vec3 viewDir, vec3 normal, float shininess, float specStrength) {
    vec3 lightDir = normalize(-u_dirDirection[index].xyz);
    vec2 intensities = calculateBlinnPhong(lightDir, viewDir, normal, shininess, specStrength);
    
    if (intensities.x <= 0.0) return vec3(0.0);

    float shadow = shadowFactor(u_dirColor[index].w, normal, lightDir, vec3(0.0), false) * cloudShadowAt(v_position, lightDir);

    vec3 diffuse = baseColor * intensities.x;
    vec3 specular = vec3(1.0) * intensities.y;
    return (diffuse + specular) * u_dirColor[index].rgb * shadow;
}

// Smooth cut-off at the light's range (Frostbite / UE4 windowing): 1 near the
// light, 0 at the range, so a light only colours what is inside its range.
float rangeWindow(float distance, float range) {
    if (range <= 0.0) return 1.0;
    float r = distance / range;
    float w = clamp(1.0 - r * r * r * r, 0.0, 1.0);
    return w * w;
}

vec3 applyPointLight(int index, vec3 baseColor, vec3 viewDir, vec3 normal, float shininess, float specStrength) {
    vec3 lightVec = u_pointPosition[index].xyz - v_position;
    vec3 lightDir = normalize(lightVec);

    vec2 intensities = calculateBlinnPhong(lightDir, viewDir, normal, shininess, specStrength);
    if (intensities.x <= 0.0) return vec3(0.0);

    float distance = length(lightVec);
    float attenuation = 1.0 / (u_pointAtten[index].x +
                               u_pointAtten[index].y * distance +
                               u_pointAtten[index].z * (distance * distance));
    attenuation *= rangeWindow(distance, u_pointPosition[index].w);

    vec3 diffuse = baseColor * intensities.x;
    vec3 specular = vec3(1.0) * intensities.y;
    float shadow = shadowFactor(u_pointColor[index].w, normal, lightDir, u_pointPosition[index].xyz, true);

    return (diffuse + specular) * u_pointColor[index].rgb * attenuation * shadow;
}

vec3 applySpotLight(int index, vec3 baseColor, vec3 viewDir, vec3 normal, float shininess, float specStrength) {
    vec3 lightVec = u_spotPosition[index].xyz - v_position;
    vec3 lightDir = normalize(lightVec);

    vec2 intensities = calculateBlinnPhong(lightDir, viewDir, normal, shininess, specStrength);
    if (intensities.x <= 0.0) return vec3(0.0);

    float angleCos = dot(lightDir, -u_spotDirection[index].xyz);
    float coneFactor = smoothstep(u_spotCone[index].y, u_spotCone[index].x, angleCos);
    
    if (coneFactor <= 0.0) return vec3(0.0);

    float distance = length(lightVec);
    float attenuation = 1.0 / (u_spotAtten[index].x +
                               u_spotAtten[index].y * distance +
                               u_spotAtten[index].z * (distance * distance));
    attenuation *= rangeWindow(distance, u_spotPosition[index].w);
    
    vec3 diffuse = baseColor * intensities.x;
    vec3 specular = vec3(1.0) * intensities.y;
    float shadow = shadowFactor(u_spotColor[index].w, normal, lightDir, u_spotPosition[index].xyz, false);

    return (diffuse + specular) * u_spotColor[index].rgb * attenuation * coneFactor * shadow;
}

// Light reaching a surface of colour `baseColor` with normal `normal`, from
// the ambient light and every light of the frame (with their shadows).
vec3 calculateLitColorWithNormal(vec3 baseColor, vec3 finalNormal, float finalSpecularStrength, float finalRoughness, float ao, vec3 emissive) {
    vec3 cameraDelta = u_cameraPosition - v_position;
    vec3 viewDir = length(cameraDelta) > 0.0001 ? normalize(cameraDelta) : vec3(0.0, 0.0, 1.0);

    float clampedRoughness = clamp(finalRoughness * finalRoughness, 0.001, 0.999);
    float shininess = (2.0 / clampedRoughness) - 2.0;

    vec3 ambient = ambientAt(finalNormal);
#ifdef REFLECTIONS
    ambient = probeAmbient(ambient, v_position, finalNormal);
#endif
    vec3 totalLitColorRGB = (ambient * baseColor * ao) + emissive;

    for (int i = 0; i < u_lightCounts.x; ++i) {
        totalLitColorRGB += applyDirectionalLight(i, baseColor, viewDir, finalNormal, shininess, finalSpecularStrength);
    }

    for (int i = 0; i < u_lightCounts.y; ++i) {
        totalLitColorRGB += applyPointLight(i, baseColor, viewDir, finalNormal, shininess, finalSpecularStrength);
    }

    for (int i = 0; i < u_lightCounts.z; ++i) {
        totalLitColorRGB += applySpotLight(i, baseColor, viewDir, finalNormal, shininess, finalSpecularStrength);
    }

    return totalLitColorRGB;
}

// What a surface is at this pixel, before the lights: the lit shader fills it
// from the material's maps (defaultSurface), a shader graph from its nodes.
struct Surface {
    vec3 baseColor;    // linear colour
    float alpha;
    vec3 normal;       // world space, normalised
    float specular;    // specular strength (faded on rough surfaces when lit)
    float roughness;
    float metallic;
    float reflection;  // 0 to 1, used with the REFLECTIONS define
    float ao;
    vec3 emissive;     // linear, added to the light
};

// The material's surface: its maps scaled by its values.
Surface defaultSurface(vec3 baseColor, vec2 uv) {
    Surface s;
    s.baseColor = baseColor;
    s.alpha = 1.0;
    s.normal = getFinalNormal(uv);
    s.roughness = texture(u_roughnessMap, uv).r * u_roughness;
    s.specular = texture(u_specularMap, uv).r * u_specularStrength;
    s.ao = texture(u_aoMap, uv).r;
    s.emissive = texture(u_emissiveMap, uv).rgb;
#ifdef REFLECTIONS
    s.reflection = u_reflection;
    s.metallic = u_metallic;
#else
    s.reflection = 0.0;
    s.metallic = 0.0;
#endif
    return s;
}

// Light leaving a surface towards the camera: ambient, every light of the
// frame with its shadows, emission and (with REFLECTIONS) what it reflects.
vec3 shadeSurface(Surface s) {
    vec3 baseColor = s.baseColor;
    vec3 finalNormal = s.normal;
    float finalRoughness = s.roughness;

    // Fade out specular intensity completely on rough surfaces to prevent the milky wash
    float finalSpecularStrength = s.specular * (1.0 - finalRoughness);

    float ao = s.ao;
    vec3 emissive = s.emissive;

#ifdef REFLECTIONS
    if (s.reflection > 0.0) {
        vec3 toEye = normalize(u_cameraPosition - v_position);
        // The back of a plane reflects what is behind it.
        vec3 facing = dot(finalNormal, toEye) < 0.0 ? -finalNormal : finalNormal;
        vec3 share = mirrored(mix(vec3(0.04), baseColor, s.metallic), finalRoughness, dot(facing, toEye));
        vec3 around = environmentAt(v_position, reflect(-toEye, facing), finalRoughness);
        vec3 own = calculateLitColorWithNormal(baseColor * (1.0 - s.metallic * s.reflection), finalNormal, finalSpecularStrength, finalRoughness, ao, emissive);
        return own + around * share * (ao * s.reflection);
    }
#endif
    return calculateLitColorWithNormal(baseColor, finalNormal, finalSpecularStrength, finalRoughness, ao, emissive);
}

vec3 calculateTotalLitColor(vec3 baseColor, vec2 uv) {
    return shadeSurface(defaultSurface(baseColor, uv));
}
