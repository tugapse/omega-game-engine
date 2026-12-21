// The frame's lights as every shader reads them: light.frag, and the unlit
// shader graphs that ask for a light (graph-scene.glsl).
#define MAX_DIRECTIONAL_LIGHTS 5
#define MAX_POINT_LIGHTS 20
#define MAX_SPOT_LIGHTS 20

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
