uniform vec3 u_FogColor;
uniform float u_FogDensity;
uniform int u_fogType; 
uniform float u_FogHeightFalloff; 
uniform float u_FogBaseHeight;    
in float v_fogOffset;
// The sky the fog takes its colour from (FogSkies), when u_fogSun.w is 1.
#ifndef SKY_PICTURES
#define SKY_PICTURES
uniform highp sampler2DArray u_fogSky;
#endif
uniform vec4 u_fogSun;
uniform vec3 u_fogAirTint;
uniform vec3 u_fogNight;

@INCLUDE_SKY_AIR_FUNC


float calculateLinearFogFactor(float distance, float fogStart, float fogEnd) {
    float fogFactor = (distance - fogStart) / (fogEnd - fogStart);
    return clamp(fogFactor, 0.0, 1.0);
}

float calculateExponentialFogFactor(float distance, float fogDensity) {
    float fogFactor = 1.0 - exp(-distance * fogDensity);
    return clamp(fogFactor, 0.0, 1.0);
}

float calculateExponentialSquaredFogFactor(float distance, float fogDensity) {
    float fogFactor = 1.0 - exp(-pow(distance * fogDensity, 2.0));
    return clamp(fogFactor, 0.0, 1.0);
}

vec3 applyLinearFog(vec3 originalColor, vec3 fogColor, float distance, float fogStart, float fogEnd) {
    float fogFactor = calculateLinearFogFactor(distance, fogStart, fogEnd);
    return mix(originalColor, fogColor, fogFactor);
}

vec3 applyExponentialFog(vec3 originalColor, vec3 fogColor, float distance, float fogDensity) {
    float fogFactor = calculateExponentialFogFactor(distance, fogDensity);
    return mix(originalColor, fogColor, fogFactor);
}

vec3 applyExponentialSquaredFog(vec3 originalColor, vec3 fogColor, float distance, float fogDensity) {
    float fogFactor = calculateExponentialSquaredFogFactor(distance, fogDensity);
    return mix(originalColor, fogColor, fogFactor);
}

// The fog over a pixel at fragPos (world space) seen from camPos; fogOffset is
// added to its distance from the camera.
vec3 applyFog(vec3 originalColor, float fogOffset, vec3 fragPos, vec3 camPos, int numLights, vec3 lightDir, vec3 lightColor) {
    vec3 effectiveFogColor = u_FogColor;
    float distance = length(fragPos - camPos) + fogOffset;

    if (u_fogSun.w > 0.5) {
        // Under the horizon it is the colour just over it, where the ground ends. The sun's glow is in it already:
        // around the sun, by where one really looks, or it would run down the ground below it as on polished floor.
        vec3 way = fragPos - camPos;
        vec3 look = normalize(way);
        float level = look.y < 0.0 ? length(look.xz) : 1.0;
        way.y = max(way.y, 0.001 * length(way.xz) + 1e-4);
        effectiveFogColor = airLightFacing(u_fogSky, normalize(way), u_fogSun.xyz, dot(look, u_fogSun.xyz), level, u_fogAirTint, u_fogNight);
    } else if (numLights > 0) {
        vec3 viewDir = normalize(fragPos - camPos);
        vec3 lDir = normalize(-lightDir);
        
        float sunInscatter = max(0.0, dot(viewDir, lDir));
        sunInscatter = pow(sunInscatter, 8.0);
        
        effectiveFogColor += lightColor * sunInscatter;
    }

    float heightDelta = max(0.0, fragPos.y - u_FogBaseHeight);
    float heightDensityFactor = exp(-heightDelta * u_FogHeightFalloff);
    float effectiveDensity = u_FogDensity * heightDensityFactor;

    if (u_fogType == 2) {
        return applyExponentialSquaredFog(originalColor, effectiveFogColor, distance, effectiveDensity);
    } else if (u_fogType == 0) {
        return applyLinearFog(originalColor, effectiveFogColor, distance, 1.0 / (effectiveDensity + 0.001), 2.0 / (effectiveDensity + 0.001)); 
    } else {
        return applyExponentialFog(originalColor, effectiveFogColor, distance, effectiveDensity);
    }
}