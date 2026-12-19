// The shadow of the clouds on what the sun lights: CloudShadowMap draws it
// every frame in the last of the sky's pictures.
#ifndef SKY_PICTURES
#define SKY_PICTURES
uniform highp sampler2DArray u_fogSky;
#endif
uniform vec4 u_cloudShadow;        // the map's middle at height 0 (x and z), one over its side (m), how dark it is: 0 for none
uniform vec3 u_cloudShadowSun;     // towards the sun, the only light it is for

// How much of a light gets through the clouds to a place.
float cloudShadowAt(vec3 position, vec3 toLight) {
    if (u_cloudShadow.w <= 0.0 || dot(toLight, u_cloudShadowSun) < 0.999) return 1.0;
    // Down the sun's way to height 0, where the map is.
    vec2 ground = position.xz - u_cloudShadowSun.xz / max(u_cloudShadowSun.y, 0.2) * position.y;
    vec2 uv = (ground - u_cloudShadow.xy) * u_cloudShadow.z + 0.5;
    return 1.0 - u_cloudShadow.w * textureLod(u_fogSky, vec3(uv, 2.0), 0.0).r;
}
