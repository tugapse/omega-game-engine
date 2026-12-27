#version 300 es
precision highp float;

// A lit surface made by a shader graph (GraphShader): the graph fills the
// surface, the engine lights it as the lit shader does.

uniform int u_fogEnabled;
uniform vec4 u_matColor;
uniform float u_id;
uniform float u_sid;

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
#ifdef FADE
flat in float v_fade;
#endif

@INCLUDE_UTIL_FUNC
@INCLUDE_REFLECTION_FUNC
@INCLUDE_LIGHT_FUNC
@INCLUDE_FOG_FUNC
@INCLUDE_GRAPH_SCENE
@INCLUDE_MIRROR_FUNC
@INCLUDE_GRAPH_REFLECTION
@INCLUDE_GRAPH_LIGHTING
@INCLUDE_GRAPH_INPUT

void main() {
#ifdef FADE
    {
        float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        // The two looks keep opposite pixels: together they cover it all.
        if (v_fade >= 0.0 ? dither >= v_fade : 1.0 - dither > -v_fade) discard;
    }
#endif
    GraphInput i = graphInput(u_cameraPosition);
    GraphOutput o;
    o.baseColor = u_matColor.rgb;
    o.alpha = u_matColor.a;
    o.normal = i.normal;
    o.emissive = vec3(0.0);
    o.roughness = u_roughness;
    o.specular = u_specularStrength;
    o.metallic = u_metallic;
    o.reflection = u_reflection;
    o.ao = 1.0;
    o.alphaClip = 0.0;
    o.litColor = vec3(0.0);
    graphSurface(i, o);
    if (o.alpha < o.alphaClip) discard;

    Surface s;
    s.baseColor = pow(max(o.baseColor, 0.0) + 0.0001, vec3(2.2));
#ifdef INSTANCED
    s.baseColor *= 0.7 + 0.6 * v_tint;
#endif
    s.alpha = clamp(o.alpha, 0.0, 1.0);
#ifdef INSTANCED_FULL
    s.baseColor *= pow(v_instanceColor.rgb + 0.0001, vec3(2.2));
    s.alpha *= clamp(v_instanceColor.a, 0.0, 1.0);
#endif
    s.normal = length(o.normal) > 0.0001 ? normalize(o.normal) : i.normal;
    s.emissive = pow(max(o.emissive, 0.0) + 0.0001, vec3(2.2)) - 0.0001;
    s.roughness = clamp(o.roughness, 0.01, 1.0);
    s.specular = max(o.specular, 0.0);
    s.metallic = clamp(o.metallic, 0.0, 1.0);
    s.reflection = clamp(o.reflection, 0.0, 1.0);
    s.ao = clamp(o.ao, 0.0, 1.0);

    // Linear and unclamped: the pipeline's final copy tone maps and gamma-encodes.
#ifdef GRAPH_LIT_COLOR
    // The graph lights itself (its lighting nodes): only the emission is added.
    vec3 color = pow(max(o.litColor, 0.0) + 0.0001, vec3(2.2)) - 0.0001 + s.emissive;
#ifdef INSTANCED
    color *= 0.7 + 0.6 * v_tint;
#endif
#else
    vec3 color = max(shadeSurface(s), 0.0);
#endif
#ifndef GRAPH_NO_FOG
    if (u_fogEnabled == 1) {
        vec3 mainLightDir = u_lightCounts.x > 0 ? u_dirDirection[0].xyz : vec3(0.0);
        vec3 mainLightCol = u_lightCounts.x > 0 ? u_dirColor[0].rgb : vec3(0.0);
        color = applyFog(color, v_fogOffset, v_position, u_cameraPosition, u_lightCounts.x, mainLightDir, mainLightCol);
    }
#endif
    fragColor = vec4(max(color, 0.0), s.alpha);
}
