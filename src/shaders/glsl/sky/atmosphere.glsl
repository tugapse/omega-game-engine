// The sky's colours, when they come from the sun's place.
uniform highp sampler2DArray u_atmosphere;
uniform vec3 u_airTint;
uniform vec3 u_nightColor;

@INCLUDE_SKY_AIR_FUNC
vec3 atmosphereAt(vec3 viewDir) {
    return airLight(u_atmosphere, viewDir, u_sunDirection, u_airTint, u_nightColor);
}
