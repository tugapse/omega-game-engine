// The clouds of an atmosphere that have a volume: CloudDome draws them a bit
// at a time, and the sky reads its last two pictures, moved to where the wind
// and the camera have them now.
@INCLUDE_SKY_CLOUD_PUFFS_FUNC
@INCLUDE_SKY_CLOUD_ICE_FUNC
@INCLUDE_SKY_CLOUD_DOME_FUNC
uniform highp sampler2DArray u_cloudDome;
uniform vec4 u_cloudDomeMoved;     // how far each picture's clouds are from where they were (km)
uniform vec3 u_cloudDomeShown;     // the two layers, and how much of the second

// r: the light of the sun they send; g: the sky's; a: how much they hide, and b before the air
// takes far ones away. r and g are for what they hide. Four looks: each of them already blends
// texels, which leaves no trace of where the steps through the clouds started.
vec4 domeAt(vec3 place, vec2 moved, float layer) {
    const float SCALE = 2.5;       // glsl/sky/cloud-volume.frag has it too
    vec2 at = onDome(place + vec3(moved.x, 0.0, moved.y)), side = 0.75 / vec2(textureSize(u_cloudDome, 0).xy);
    vec4 sum = vec4(0.0);
    for (int i = 0; i < 4; i++) sum += textureLod(u_cloudDome, vec3(at + side * vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0), layer), 0.0);
    return sum * 0.25 * vec4(SCALE, SCALE, 1.0, 1.0);
}

vec4 cloudsAt(vec3 viewDir) {
    const float HEIGHT = 2.0;
    vec3 ice = onLayer(viewDir, ICE_HEIGHT);
    vec2 dx = dFdx(ice.xy), dy = dFdy(ice.xy);
    float blur = 0.25 * log2(max(dot(dx, dx) * dot(dy, dy), 1e-24)) + log2(u_cloudShape.x * 512.0) - 2.0;
    if (viewDir.y <= 0.0) return vec4(0.0);

    float forward = max(dot(viewDir, u_cloudSun), 0.0);
    forward *= forward; forward *= forward;
    vec3 place = viewDir * onLayer(viewDir, HEIGHT).z;
    vec4 lit = mix(domeAt(place, u_cloudDomeMoved.xy, u_cloudDomeShown.x), domeAt(place, u_cloudDomeMoved.zw, u_cloudDomeShown.y), u_cloudDomeShown.z);
    vec3 color = (u_cloudLight * lit.r + u_cloudShade * lit.g) / max(lit.a, 1e-4);
    vec4 thin = iceAt(ice, max(blur, 0.0), forward);
    blocked = max(lit.b, thin.a * 0.95);
    return overIce(color, lit.a, thin);
}

float cloudOpacity() {
    return 1.0;
}
