#version 300 es
precision highp float;

// The shadow of the clouds around the camera (CloudShadowMap), from 0 to 1.
in vec2 v_uv;
out vec4 fragColor;

@INCLUDE_SKY_CLOUD_PUFFS_FUNC
uniform vec3 u_around;             // the clouds in the map's middle, and the map's side (km)

float shadowOf(vec2 place, float blur) {
    float thick = puffsAt(place, blur);
    if (thick > 0.0) thick = eaten(thick, place, blur);
    return 1.0 - exp(-thick * u_cloudShape.z * 4.0);
}

// What the clouds shade all together: the mean of places spread over the map they are read from.
float meanShadow() {
    float sum = 0.0;
    for (int i = 0; i < 16; i++) sum += shadowOf((fract(float(i) * vec2(0.7549, 0.5698)) - 0.5) / u_cloudShape.x * 2.0, 3.0);
    return sum / 16.0;
}

void main() {
    vec2 from = v_uv - 0.5, place = u_around.xy + from * u_around.z;
    float blur = max(log2(u_around.z / 256.0 * u_cloudShape.x * 512.0), 0.0);
    // Past the map's sides its last texels go on: they have the mean.
    float edge = smoothstep(0.36, 0.49, max(abs(from.x), abs(from.y)));
    float shadow = edge < 1.0 ? shadowOf(place, blur) : 0.0;
    fragColor = vec4(edge > 0.0 ? mix(shadow, meanShadow(), edge) : shadow, 0.0, 0.0, 1.0);
}
