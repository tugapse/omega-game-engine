#version 300 es

// highp: the star and cloud hashes need 32-bit floats; mediump is 16-bit on phone GPUs
// and turns the stars into streaks. The hashes themselves avoid sin() (functions.frag).
precision highp float;

// SUN, MOON, CLOUDS and STARS are defined for the parts the sky has, and ATMOSPHERE
// when its colours come from the sun's place and not from the gradient, or PANORAMA when they
// are a picture's. CLOUD_VOLUME: the clouds of an atmosphere are CloudDome's (SkyboxShader).

uniform samplerCube u_mainTex;
uniform vec4 u_matColor;

uniform vec4 u_skyColor;
uniform vec4 u_horizonColor;
uniform vec4 u_groundColor;
uniform float u_exponent;

// Directions are sent with a length of 1.
uniform vec3 u_sunDirection;
uniform vec4 u_sunColor;

in vec3 v_viewDirection;
out vec4 fragColor;

@INCLUDE_UTIL_FUNC

// 0 under the horizon and 1 over it, with a soft line between.
float aboveHorizon(vec3 viewDir) {
    return smoothstep(-0.003, 0.003, viewDir.y);
}

// How much of the sun and the moon the clouds hide.
float blocked = 0.0;

@INCLUDE_SKY_NOISE_FUNC
#ifdef ATMOSPHERE
@INCLUDE_SKY_ATMOSPHERE_FUNC
#endif
#ifdef PANORAMA
@INCLUDE_SKY_PANORAMA_FUNC
#endif
#ifdef STARS
  #ifdef ATMOSPHERE
@INCLUDE_SKY_STAR_FIELD_FUNC
  #else
@INCLUDE_SKY_STARS_FUNC
  #endif
#endif
#ifdef CLOUDS
  #ifdef CLOUD_VOLUME
@INCLUDE_SKY_CLOUD_VOLUME_FUNC
  #elif defined(ATMOSPHERE)
@INCLUDE_SKY_CLOUD_LAYERS_FUNC
  #else
@INCLUDE_SKY_CLOUDS_FUNC
  #endif
#endif
#ifdef SUN
  #ifdef ATMOSPHERE
@INCLUDE_SKY_SUN_DISC_FUNC
  #else
@INCLUDE_SKY_SUN_FUNC
  #endif
#endif
#ifdef MOON
@INCLUDE_SKY_MOON_FUNC
#endif

void main() {
    vec3 viewDir = normalize(v_viewDirection);

#ifdef ATMOSPHERE
    vec3 color = atmosphereAt(viewDir);
#elif defined(PANORAMA)
    vec3 color = panoramaAt(viewDir);
#else
    // The gradient, tinted by the picture and the material's colour (sRGB to linear).
    vec3 picture = pow(texture(u_mainTex, viewDir).rgb + 0.0001, vec3(2.2)) * pow(u_matColor.rgb + 0.0001, vec3(2.2));
    vec3 end = viewDir.y > 0.0 ? u_skyColor.rgb : u_groundColor.rgb;
    vec3 color = mix(u_horizonColor.rgb, end, pow(abs(viewDir.y), u_exponent)) * picture;
#endif

    vec4 clouds = vec4(0.0);
    float hidden = 0.0;
#ifdef CLOUDS
    clouds = cloudsAt(viewDir);
    hidden = clouds.a * cloudOpacity();
#endif

#ifdef STARS
    bool open = max(hidden, blocked) < 0.95;
  #ifdef MOON
    open = open && fromMoon(viewDir) > moonRadius();
  #endif
    if (open) color = drawStars(color, viewDir);
#endif

    color = mix(color, clouds.rgb, hidden);

#ifdef SUN
    color += drawSun(viewDir) * (1.0 - blocked);
#endif
#ifdef MOON
    color = drawMoon(color, viewDir, clouds);
#endif

    // Linear out: the pipeline's final copy tone maps and gamma-encodes.
    fragColor = vec4(max(color, 0.0), 1.0);
}
