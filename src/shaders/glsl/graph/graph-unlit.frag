#version 300 es
precision highp float;

// An unlit surface made by a shader graph (GraphUnlitShader): only the
// colour, the emission and the alpha count; no light, no fog. Its scene nodes
// still read the frame's lights.

uniform vec4 u_matColor;
uniform vec3 u_cameraPosition;
uniform float u_id;

in vec2 v_uv;
in vec3 v_normal;
in vec3 v_position;
in vec3 v_tangent;
in vec3 v_bitangent;

out vec4 fragColor;

#ifdef INSTANCED_FULL
in vec4 v_instanceColor;
#endif
#ifdef INSTANCED
in float v_tint;
#endif

@INCLUDE_LIGHTS_BLOCK
@INCLUDE_GRAPH_SCENE
@INCLUDE_MIRROR_FUNC
@INCLUDE_GRAPH_REFLECTION
@INCLUDE_GRAPH_INPUT

void main() {
    GraphInput i = graphInput(u_cameraPosition);
    GraphOutput o;
    o.baseColor = u_matColor.rgb;
    o.alpha = u_matColor.a;
    o.normal = i.normal;
    o.emissive = vec3(0.0);
    o.roughness = 1.0;
    o.specular = 0.0;
    o.metallic = 0.0;
    o.reflection = 0.0;
    o.ao = 1.0;
    o.alphaClip = 0.0;
    o.litColor = vec3(0.0);
    graphSurface(i, o);
    if (o.alpha < o.alphaClip) discard;

    vec3 color = pow(max(o.baseColor, 0.0) + 0.0001, vec3(2.2)) + pow(max(o.emissive, 0.0) + 0.0001, vec3(2.2)) - 0.0002;
#ifdef INSTANCED
    color *= 0.7 + 0.6 * v_tint;
#endif
    fragColor = vec4(max(color, 0.0), clamp(o.alpha, 0.0, 1.0));
#ifdef INSTANCED_FULL
    fragColor *= vec4(pow(v_instanceColor.rgb + 0.0001, vec3(2.2)), clamp(v_instanceColor.a, 0.0, 1.0));
#endif
}
