#version 300 es

// This replaces individual camera uniforms
layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};

uniform mat4 u_worldMatrix;
uniform mat3 u_worldInverseTransposeMatrix;

uniform float u_time;
uniform vec2 u_screenResolution;

uniform float u_fogDistance;

#ifdef GRAPH_VERTEX
// A shader graph's vertex stage: moves the vertex in the world and turns its
// normal and tangents. The graph shaders add its body after main
// (graph-source.ts, graphVertexSource).
void graphVertex(inout vec3 position, inout vec3 normal, inout vec3 tangent, inout vec3 bitangent, vec2 uv, vec3 objectPosition, vec3 objectNormal);
#endif

#ifdef GRAPH_SHADOW
// Drawing the depth of a shadow view (GraphShadowShader): the light's matrix.
uniform mat4 u_lightMatrix;
#endif

// What a shader graph's pixels ask of the mesh, besides the usual
// (CompiledShaderGraph.inputs).
#ifdef GRAPH_COLOR
in vec4 a_color;
uniform float u_vertexColors; // 0: the mesh has none
out vec4 v_vertexColor;
#endif
#ifdef GRAPH_UV2
in vec2 a_uv2;
uniform float u_vertexUv2; // 0: the mesh has none
out vec2 v_uv2;
#endif
#ifdef GRAPH_OBJECT
out vec3 v_objectPosition;
out vec3 v_objectNormal;
#endif
#ifdef GRAPH_IDS
flat out vec2 v_graphIds;
#endif

in vec3 a_position;
in vec3 a_normal;
in vec2 a_uv;
in vec3 a_tangent;
in vec3 a_bitangent;

#ifdef SKINNED
// Skinning: 4 joints per vertex; the joint matrices are rows of a float
// texture, 4 texels (columns) per joint, written by SkinnedMeshRendererBehaviour.
in uvec4 a_joints;
in vec4 a_weights;
uniform highp sampler2D u_jointTexture;

mat4 jointMatrix(uint joint) {
  int row = int(joint);
  return mat4(
    texelFetch(u_jointTexture, ivec2(0, row), 0),
    texelFetch(u_jointTexture, ivec2(1, row), 0),
    texelFetch(u_jointTexture, ivec2(2, row), 0),
    texelFetch(u_jointTexture, ivec2(3, row), 0));
}

mat4 skinMatrix() {
  return a_weights.x * jointMatrix(a_joints.x)
       + a_weights.y * jointMatrix(a_joints.y)
       + a_weights.z * jointMatrix(a_joints.z)
       + a_weights.w * jointMatrix(a_joints.w);
}
#endif

#ifdef INSTANCED
// Per instance (InstancedMeshRendererBehaviour): position and turn about y,
// then width and height scales, a tint (0.5 = as is) and a phase.
in vec4 a_instanceA;
in vec4 a_instanceB;
out float v_tint;
#endif

#ifdef INSTANCED_FULL
// Per instance (FULL_INSTANCES): position, quaternion, scale and colour.
in vec4 a_instanceA;
in vec4 a_instanceB;
in vec4 a_instanceC;
in vec4 a_instanceD;
out vec4 v_instanceColor;
vec3 instanceTurn(vec3 v) {
  return v + 2.0 * cross(a_instanceB.xyz, cross(a_instanceB.xyz, v) + a_instanceB.w * v);
}
#endif

#ifdef PROP
// Baked props (PackedMeshData): tint (0.5 = as is), wind level (0 still, 1
// the most), wind phase and baked AO per vertex.
in vec4 a_extra;
// Tint, AO and, on grass, how far up the blade it is (its wind level is the square).
out vec3 v_prop;
#endif

#ifdef IMPOSTOR
// Turns the normals in an impostor's photographs to the instance's.
flat out mat3 v_impostor;
#endif

#ifdef ROUND_LIGHT
// Lit as a ball: the height of its centre, its radius and its height above the
// centre (in the mesh's units).
uniform vec3 u_round;
// From the centre, 1 at the outside.
out vec3 v_round;
#endif

#ifdef GRASS_BLADES
// Blades of grass: drawn between two distances (x, y) and shrinking between two
// others (z, w). a_instanceB.w is the slope of their ground (grass-slope.ts).
uniform vec4 u_bladeRange;
// The ground's colour, and how much it changes over large patches (as terrain.frag does).
uniform vec4 u_bladeGround;
uniform vec3 u_cameraPosition;
flat out vec3 v_ground;
@INCLUDE_UTIL_FUNC
#endif

#ifdef FADE
// One look dissolves into another over a distance: where it starts, where it
// ends, and 1 for the look that takes over (0 for the one that leaves).
uniform vec3 u_fade;
uniform vec3 u_cameraPosition;
// How much of the instance is drawn; negative for the look that takes over.
flat out float v_fade;
#endif

#ifdef WIND
// Direction (x, z), strength (m at the top) and speed; bends by the square of
// the uv's v (0 at the foot), or by a prop's wind level.
uniform vec4 u_wind;
#endif

// Outputs to the fragment shader
out vec2 v_uv;
out vec3 v_normal;
out vec3 v_position;
out vec3 v_position_view;
out vec3 v_tangent;
out vec3 v_bitangent;
out float v_fogOffset;

void main() {
#ifdef GRASS_BLADES
  // First of all: most of what another level of detail draws stops here.
  vec3 foot = (u_worldMatrix * vec4(a_instanceA.xyz, 1.0)).xyz;
  float chance = rand(a_instanceA.xz * 7.3), away = distance(foot, u_cameraPosition), change = away * (0.88 + 0.24 * chance);
  float grown = 1.0 - smoothstep(u_bladeRange.z, u_bladeRange.w, away * (0.9 + 0.1 * chance));
  if (change < u_bladeRange.x || change >= u_bladeRange.y || grown <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
#endif
  vec4 localPosition = vec4(a_position, 1.0);
  vec3 localNormal = a_normal;
  vec3 localTangent = a_tangent;
  vec3 localBitangent = a_bitangent;
#ifdef SKINNED
  // Joint matrices are in mesh space, so the world matrices apply after.
  // mat3(skin) is right for normals while bones have no non-uniform scale.
  mat4 skin = skinMatrix();
  localPosition = skin * localPosition;
  localNormal = mat3(skin) * localNormal;
  localTangent = mat3(skin) * localTangent;
  localBitangent = mat3(skin) * localBitangent;
#endif

  // Before the instance's place: each copy's own space.
#if defined(GRAPH_OBJECT) || defined(GRAPH_VERTEX)
  vec3 objectPosition = localPosition.xyz;
  vec3 objectNormal = localNormal;
#endif
#ifdef GRAPH_OBJECT
  v_objectPosition = objectPosition;
  v_objectNormal = objectNormal;
#endif
#ifdef GRAPH_COLOR
  v_vertexColor = u_vertexColors > 0.5 ? a_color : vec4(1.0);
#endif
#ifdef GRAPH_UV2
  v_uv2 = u_vertexUv2 > 0.5 ? a_uv2 : a_uv;
#endif
#ifdef GRAPH_IDS
  v_graphIds = vec2(float(gl_VertexID), float(gl_InstanceID));
#endif

#ifdef INSTANCED
  float ic = cos(a_instanceA.w), isn = sin(a_instanceA.w);
  vec3 p = localPosition.xyz;
  localPosition = vec4((p.x * ic - p.z * isn) * a_instanceB.x + a_instanceA.x, p.y * a_instanceB.y + a_instanceA.y, (p.x * isn + p.z * ic) * a_instanceB.x + a_instanceA.z, 1.0);
  vec3 sn = vec3(localNormal.x / a_instanceB.x, localNormal.y / a_instanceB.y, localNormal.z / a_instanceB.x);
  localNormal = normalize(vec3(sn.x * ic - sn.z * isn, sn.y, sn.x * isn + sn.z * ic));
  vec3 st = localTangent;
  localTangent = vec3(st.x * ic - st.z * isn, st.y, st.x * isn + st.z * ic);
  vec3 sb = localBitangent;
  localBitangent = vec3(sb.x * ic - sb.z * isn, sb.y, sb.x * isn + sb.z * ic);
  float instancePhase = a_instanceB.w;
#ifdef GRASS_BLADES
  vec2 slope = vec2(floor(a_instanceB.w / 4096.0), mod(a_instanceB.w, 4096.0)) / 1024.0 - 2.0;
  localPosition.y = a_instanceA.y + (localPosition.y - a_instanceA.y) * grown + dot(localPosition.xz - a_instanceA.xz, slope);
  localNormal = normalize(localNormal - vec3(slope.x, 0.0, slope.y) * localNormal.y);
  instancePhase = chance * 6.2831853;
  v_ground = u_bladeGround.rgb * (1.0 + (noise3D(foot * 0.012) - 0.5) * u_bladeGround.w);
#endif
  v_tint = a_instanceB.z;
#endif
#ifdef INSTANCED_FULL
  localPosition = vec4(instanceTurn(localPosition.xyz * a_instanceC.xyz) + a_instanceA.xyz, 1.0);
  // Never 0: what has shrunk away would have no normal.
  localNormal = normalize(instanceTurn(localNormal / max(abs(a_instanceC.xyz), vec3(1e-5))));
  localTangent = instanceTurn(localTangent);
  localBitangent = instanceTurn(localBitangent);
  v_instanceColor = a_instanceD;
#endif
#ifdef PROP
  v_prop = vec3(a_extra.x, a_extra.w, sqrt(max(a_extra.y, 0.0)));
#endif

  // Standard vertex transformations
  vec4 worldPosition = u_worldMatrix * localPosition;
#ifdef WIND
  {
#ifdef PROP
    // Baked: grass blades carry v squared, trees their branch level.
    float bend = a_extra.y;
#else
    float bend = a_uv.y * a_uv.y;
#endif
#ifdef INSTANCED
    float phase = instancePhase;
#else
    float phase = 0.0;
#endif
#ifdef PROP
    phase += a_extra.z;
#endif
#ifdef GRASS_BLADES
    // Short blades hardly bend.
    bend *= min(a_instanceB.y * 2.0, 1.2) * grown;
#endif
    // A gust running along the wind, and a quicker flutter.
    float along = dot(worldPosition.xz, u_wind.xy) * 0.08;
    float sway = sin(u_time * u_wind.w - along + phase) * 0.7 + sin(u_time * u_wind.w * 2.3 + phase * 3.1) * 0.3;
    worldPosition.xz += u_wind.xy * (sway * 0.6 + 0.4) * u_wind.z * bend;
  }
#endif

  vec3 worldNormal = u_worldInverseTransposeMatrix * localNormal;
  vec3 worldTangent = u_worldInverseTransposeMatrix * localTangent;
  vec3 worldBitangent = u_worldInverseTransposeMatrix * localBitangent;
#ifdef GRAPH_VERTEX
  graphVertex(worldPosition.xyz, worldNormal, worldTangent, worldBitangent, a_uv, objectPosition, objectNormal);
#endif

  vec4 viewPosition = u_viewMatrix * worldPosition;

  v_position = worldPosition.xyz;
  v_position_view = viewPosition.xyz;
  v_normal = worldNormal;
  v_tangent = worldTangent;
  v_bitangent = worldBitangent;
  v_uv = a_uv;

  // The fog's distance is measured per pixel (fog.frag): measured here and
  // interpolated, it is wrong across large triangles. Only the offset passes.
  v_fogOffset = u_fogDistance;

  // We multiply the matrices in order (Projection * View * Model) directly in the shader
#ifdef GRAPH_SHADOW
  gl_Position = u_lightMatrix * worldPosition;
#else
  gl_Position = u_projectionMatrix * viewPosition;
#endif
  gl_PointSize = 10.0;
#ifdef ROUND_LIGHT
  {
    vec3 r = vec3(a_position.x / u_round.y, (a_position.y - u_round.x) / u_round.z, a_position.z / u_round.y);
    v_round = u_worldInverseTransposeMatrix * vec3(r.x * ic - r.z * isn, r.y, r.x * isn + r.z * ic);
  }
#endif
#ifdef IMPOSTOR
  v_impostor = u_worldInverseTransposeMatrix * mat3(ic, 0.0, isn, 0.0, 1.0, 0.0, -isn, 0.0, ic);
#endif
#ifdef FADE
  {
    float away = distance((u_worldMatrix * vec4(a_instanceA.xyz, 1.0)).xyz, u_cameraPosition);
    float taken = clamp((away - u_fade.x) / (u_fade.y - u_fade.x), 0.0, 1.0);
    v_fade = u_fade.z > 0.5 ? -taken : 1.0 - taken;
    // Not drawn at all: every vertex in one place, out of the view.
    if (v_fade == 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
#endif
}