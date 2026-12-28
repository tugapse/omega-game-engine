// What a shader graph reads and writes (src/shader-graph): shared by the lit
// and unlit graph shaders. The editor compiles a graph into GLSL that declares
// its own uniforms and the body of graphSurface.

// What it asks of the mesh besides the usual, as defines.
@GRAPH_INPUTS

#ifdef GRAPH_COLOR
in vec4 v_vertexColor;
#endif
#ifdef GRAPH_UV2
in vec2 v_uv2;
#endif
#ifdef GRAPH_OBJECT
in vec3 v_objectPosition;
in vec3 v_objectNormal;
#endif
#ifdef GRAPH_IDS
flat in vec2 v_graphIds;
#endif

// What the graph knows of the pixel (graph-source.ts has the vertex's own).
struct GraphInput {
    vec2 uv;          // mesh uv, before any scale or offset
    vec3 position;    // world position
    vec3 normal;      // world normal of the mesh, normalised
    vec3 tangent;     // world tangent (0 when the mesh has none)
    vec3 bitangent;
    vec3 viewDir;     // from the pixel towards the camera, normalised
    float time;       // seconds, wraps every hour
    vec4 color;       // vertex colour, as the mesh has it (white when it has none)
    vec2 uv2;         // second uv (the first when there is none)
    vec3 objectPosition; // in the object's own space, before the graph moves it
    vec3 objectNormal;
    vec2 ids;         // vertex and instance numbers
};

// What the graph gives back. Colours are sRGB, as picked: the shader turns
// them linear. The fields the graph leaves alone keep the material's values.
struct GraphOutput {
    vec3 baseColor;
    float alpha;
    vec3 normal;      // world space
    vec3 emissive;
    float roughness;
    float specular;
    float metallic;
    float reflection;
    float ao;
    float alphaClip;  // pixels with less alpha are not drawn
    vec3 litColor;    // with GRAPH_LIT_COLOR: the lit colour, in place of the engine's lighting
};

uniform float u_time;

// A normal from a tangent-space normal map texel (0..1), in world space.
vec3 graphTangentNormal(GraphInput i, vec3 texel, float strength) {
    if (length(i.tangent) < 0.0001 || length(i.bitangent) < 0.0001) return i.normal;
    vec3 m = texel * 2.0 - 1.0;
    vec3 n = mat3(normalize(i.tangent), normalize(i.bitangent), i.normal) * m;
    return normalize(mix(i.normal, normalize(n), strength));
}

GraphInput graphInput(vec3 cameraPosition) {
    GraphInput i;
    i.uv = v_uv;
    i.position = v_position;
    i.normal = normalize(v_normal);
    i.tangent = v_tangent;
    i.bitangent = v_bitangent;
    vec3 toCamera = cameraPosition - v_position;
    i.viewDir = length(toCamera) > 0.0001 ? normalize(toCamera) : vec3(0.0, 0.0, 1.0);
    i.time = u_time;
    i.color = vec4(1.0);
    i.uv2 = v_uv;
    i.objectPosition = v_position;
    i.objectNormal = i.normal;
    i.ids = vec2(0.0);
#ifdef GRAPH_COLOR
    i.color = v_vertexColor;
#endif
#ifdef GRAPH_UV2
    i.uv2 = v_uv2;
#endif
#ifdef GRAPH_OBJECT
    i.objectPosition = v_objectPosition;
    i.objectNormal = normalize(v_objectNormal);
#endif
#ifdef GRAPH_IDS
    i.ids = v_graphIds;
#endif
    return i;
}

// The compiled graph: its uniforms and functions.
@GRAPH_DECLARATIONS

void graphSurface(GraphInput i, inout GraphOutput o) {
@GRAPH_BODY
}
