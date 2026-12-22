#version 300 es
precision highp float;

// Sprites, tilemaps and sprite shapes (SpriteShader). The image is tinted by
// the colour; when lit, the scene's lights light it in the XY plane: their
// distance across the plane counts, not their depth, and the surface faces
// every light, and (2D shadows) what casts shadows between them blocks it. A sprite shape's edge vertices (normal facing -z: the mesh's
// own normals, kept) read the edge texture, the others the main one.

uniform vec4 u_matColor;
uniform vec2 u_uvScale;
uniform vec2 u_uvOffset;
uniform sampler2D u_mainTex;
uniform sampler2D u_edgeTex;
uniform int u_lit;
uniform int u_hasEdge;
uniform float u_id;

in vec2 v_uv;
in vec3 v_position;
in vec3 v_normal;

out vec4 fragColor;

@INCLUDE_LIGHTS_BLOCK

// 2D shadows (Shadows2DPass): a mask of what blocks the light over an area of
// the plane (x, y, width, height), and how much each light is blocked (0: no
// shadows), in the order of the lights block.
uniform sampler2D u_shadow2D;
uniform vec4 u_shadow2DArea;
uniform int u_shadow2DOn;
uniform float u_pointShadow2D[20];
uniform float u_spotShadow2D[20];

float occlusionAt(vec2 p) {
    vec2 uv = (p - u_shadow2DArea.xy) / u_shadow2DArea.zw;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
    return texture(u_shadow2D, uv).r;
}

// The light left at p from a light at `light`: walks the mask towards it. The
// caster p stands in does not count (a wall lights its own face), nor what is
// right at the light (a torch on a wall).
float shadow2D(vec2 p, vec2 light, float strength) {
    if (u_shadow2DOn == 0 || strength <= 0.0) return 1.0;
    vec2 d = light - p;
    float len = length(d);
    if (len < 0.0001) return 1.0;
    int steps = int(clamp(len * 8.0, 8.0, 64.0));
    float stop = max(0.0, 1.0 - 0.3 / len);
    bool outside = occlusionAt(p) < 0.5;
    float block = 0.0;
    for (int s = 1; s < 64; s++) {
        if (s >= steps) break;
        float t = float(s) / float(steps);
        if (t > stop) break;
        float o = occlusionAt(p + d * t);
        if (!outside) {
            outside = o < 0.5;
            continue;
        }
        block = max(block, o);
        if (block > 0.99) break;
    }
    return 1.0 - block * strength;
}

// 1 at the light, 0 at its range, smooth on the way (as the 3D lights).
float window2D(float distance, float range) {
    if (range <= 0.0) return 1.0;
    float r = distance / range;
    float w = clamp(1.0 - r * r * r * r, 0.0, 1.0);
    return w * w;
}

float attenuation2D(vec4 atten, float distance, float range) {
    return window2D(distance, range) / max(atten.x + atten.y * distance + atten.z * distance * distance, 0.0001);
}

vec3 light2D(vec2 p) {
    vec3 light = u_lightAmbient.rgb;
    for (int i = 0; i < u_lightCounts.x; i++) light += u_dirColor[i].rgb;
    for (int i = 0; i < u_lightCounts.y; i++) {
        float d = distance(p, u_pointPosition[i].xy);
        float a = attenuation2D(u_pointAtten[i], d, u_pointPosition[i].w);
        if (a > 0.0) light += u_pointColor[i].rgb * a * shadow2D(p, u_pointPosition[i].xy, u_pointShadow2D[i]);
    }
    for (int i = 0; i < u_lightCounts.z; i++) {
        vec2 toPixel = p - u_spotPosition[i].xy;
        float d = length(toPixel);
        float cone = 1.0;
        vec2 aim = u_spotDirection[i].xy;
        // A spot that looks along z (into the picture) lights all around.
        if (length(aim) > 0.001 && d > 0.0001) {
            float c = dot(toPixel / d, normalize(aim));
            cone = smoothstep(u_spotCone[i].y, u_spotCone[i].x, c);
        }
        float a = cone * attenuation2D(u_spotAtten[i], d, u_spotPosition[i].w);
        if (a > 0.0) light += u_spotColor[i].rgb * a * shadow2D(p, u_spotPosition[i].xy, u_spotShadow2D[i]);
    }
    return light;
}

void main() {
    vec2 uv = v_uv * u_uvScale + u_uvOffset;
    vec4 texel = (u_hasEdge == 1 && v_normal.z < 0.0) ? texture(u_edgeTex, v_uv) : texture(u_mainTex, uv);
    vec4 color = texel * u_matColor;
    // Textures and colours are sRGB; the scene is drawn in linear colour.
    vec3 linear = pow(color.rgb, vec3(2.2));
    if (u_lit == 1) linear *= light2D(v_position.xy);
    fragColor = vec4(linear, color.a);
}
