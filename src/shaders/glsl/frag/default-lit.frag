#version 300 es
precision highp float;

uniform int u_fogEnabled; 

uniform sampler2D u_mainTex;
uniform vec4 u_matColor;
uniform vec2 u_uvScale;
uniform vec2 u_uvOffset;
uniform float u_emmission;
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
#ifdef PROP
// Baked tint (0.5 = as is), AO and, on grass, how far up the blade it is.
in vec3 v_prop;
#endif
#ifdef ALPHA_CUT
// Texels with less alpha are not drawn (leaf cards); the rest are opaque.
uniform float u_alphaCutoff;
#endif
#ifdef FADE
flat in float v_fade;
#endif
#ifdef GRASS
// How dark the foot is beside the tip (uv v from 0 at the foot to 1 at the tip).
uniform float u_tipShade;
// A colour the tips turn towards (rgb, how much in a).
uniform vec4 u_tipColor;
#endif
#ifdef GRASS_BLADES
flat in vec3 v_ground;
uniform float u_bladeDry;
#endif

@INCLUDE_UTIL_FUNC
@INCLUDE_REFLECTION_FUNC
@INCLUDE_LIGHT_FUNC
@INCLUDE_FOG_FUNC
void main() {
#if defined(FADE) || defined(IMPOSTOR)
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
#endif
#ifdef IMPOSTOR
    // A plane seen from its edge gives way to the others.
    if (smoothstep(0.2, 0.45, abs(dot(normalize(v_position - u_cameraPosition), normalize(v_normal)))) <= dither) discard;
#endif
#ifdef FADE
    {
        // The two looks keep opposite pixels: together they cover it all.
        if (v_fade >= 0.0 ? dither >= v_fade : 1.0 - dither > -v_fade) discard;
    }
#endif
    vec2 uv = (v_uv * u_uvScale) + u_uvOffset;
#ifdef IMPOSTOR
    vec4 sampledTexColor = texture(u_mainTex, uv, IMPOSTOR_SHARPEN);
#else
    vec4 sampledTexColor = texture(u_mainTex, uv);
#endif
#ifdef ALPHA_CUT
    if (sampledTexColor.a < u_alphaCutoff) discard;
    sampledTexColor.a = 1.0;
#endif
    
    // We add a tiny offset (0.0001) to avoid pow(0, ...) undefined behavior in some older drivers
    vec3 linearTexColor = pow(sampledTexColor.rgb + 0.0001, vec3(2.2));
    vec3 linearMatColor = pow(u_matColor.rgb + 0.0001, vec3(2.2)); 
    
    vec4 baseColor = vec4(linearTexColor * linearMatColor, (u_matColor.a * sampledTexColor.a));
#ifdef INSTANCED_FULL
    baseColor *= vec4(pow(v_instanceColor.rgb + 0.0001, vec3(2.2)), v_instanceColor.a);
#endif
#ifdef INSTANCED
    baseColor.rgb *= 0.7 + 0.6 * v_tint;
#endif
#ifdef PROP
    baseColor.rgb *= v_prop.x * 2.0 * v_prop.y;
#endif
#if defined(GRASS_BLADES) && defined(PROP)
    // Its texture has the blades' colours; it comes out of the ground in the ground's.
    baseColor.rgb = mix(v_ground * v_prop.y, baseColor.rgb, smoothstep(0.0, 0.65, v_prop.z));
#elif defined(GRASS_BLADES)
    {
      // v_uv.x is the blade's number and the place across it: no two alike, some of them dry, a vein in the middle.
      float up = v_uv.y, own = rand(vec2(floor(v_uv.x) + 0.5, v_tint * 97.0)), across = abs(fract(v_uv.x) * 2.0 - 1.0);
      vec3 tip = pow(u_tipColor.rgb + 0.0001, vec3(2.2)) * (0.7 + 0.6 * v_tint);
      vec3 blade = mix(baseColor.rgb, tip, up * up * u_tipColor.a);
      blade *= mix(vec3(0.72, 0.8, 0.8), vec3(1.28, 1.16, 1.0), own);
      blade = mix(blade, vec3(0.34, 0.27, 0.1), step(1.0 - u_bladeDry, own) * 0.65);
      blade *= 0.9 + 0.2 * across;
      // It comes out of the ground in the ground's colour, in the shade of the others.
      baseColor.rgb = mix(v_ground, blade, smoothstep(0.0, 0.65, up)) * mix(1.0 - u_tipShade, 1.0, smoothstep(0.0, 0.6, up));
    }
#elif defined(GRASS)
    baseColor.rgb *= mix(1.0 - u_tipShade, 1.0, v_uv.y);
    {
      vec3 tip = pow(u_tipColor.rgb + 0.0001, vec3(2.2));
#ifdef INSTANCED
      tip *= 0.7 + 0.6 * v_tint;
#endif
      baseColor.rgb = mix(baseColor.rgb, tip, v_uv.y * v_uv.y * u_tipColor.a);
    }
#endif

    // Lighting calculation (math is now accurately happening in linear space)
    vec3 totalLitColorRGB = calculateTotalLitColor(baseColor.rgb, uv);

    // Linear and unclamped: lights may go above 1 (HDR); the pipeline's final
    // copy tone maps and gamma-encodes.
    vec4 finalColor = vec4(max(totalLitColorRGB, 0.0), baseColor.a);
    vec3 foggedRGB = finalColor.rgb;

    // Fog application (fog math also blends much better in linear space)
    if (u_fogEnabled == 1) {
        vec3 mainLightDir = u_lightCounts.x > 0 ? u_dirDirection[0].xyz : vec3(0.0);
        vec3 mainLightCol = u_lightCounts.x > 0 ? u_dirColor[0].rgb : vec3(0.0);
        
        foggedRGB = applyFog(
            finalColor.rgb, 
            v_fogOffset, 
            v_position, 
            u_cameraPosition, 
            u_lightCounts.x, 
            mainLightDir, 
            mainLightCol
        );
    }
  
    fragColor = vec4(max(foggedRGB, 0.0), finalColor.a);
}