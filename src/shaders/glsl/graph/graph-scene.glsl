// What the scene nodes of a shader graph read: the object, the camera and the
// screen, the sun and the light from all around. Before graph-input.glsl, after
// the lights block. Colours are given as a graph uses them (sRGB, as picked).
// An editor's preview writes its own version of these functions.

uniform mat4 u_worldMatrix;

#ifndef CAMERA_BLOCK
#define CAMERA_BLOCK
layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};
#endif

// The object's origin in the world (instanced copies share their group's).
vec3 graphObjectPosition() {
    return u_worldMatrix[3].xyz;
}

// The object's scale along its own axes.
vec3 graphObjectScale() {
    return vec3(length(u_worldMatrix[0].xyz), length(u_worldMatrix[1].xyz), length(u_worldMatrix[2].xyz));
}

// Where a world position is on the screen: 0,0 bottom left, 1,1 top right.
vec2 graphScreenUv(vec3 position) {
    vec4 clip = u_projectionMatrix * u_viewMatrix * vec4(position, 1.0);
    return clip.xy / max(abs(clip.w), 0.00001) * 0.5 + 0.5;
}

// The screen's width over its height.
float graphScreenAspect() {
    return abs(u_projectionMatrix[1][1] / u_projectionMatrix[0][0]);
}

// Where the camera looks, in the world.
vec3 graphCameraForward() {
    return -normalize(vec3(u_viewMatrix[0][2], u_viewMatrix[1][2], u_viewMatrix[2][2]));
}

// From a surface towards the main (first directional) light; up when there is none.
vec3 graphMainLightDirection() {
    return u_lightCounts.x > 0 ? normalize(-u_dirDirection[0].xyz) : vec3(0.0, 1.0, 0.0);
}

// The main light's colour times its strength; black when there is none.
vec3 graphMainLightColor() {
    return u_lightCounts.x > 0 ? pow(max(u_dirColor[0].rgb, 0.0), vec3(1.0 / 2.2)) : vec3(0.0);
}

// The light from all around (the scene's ambient and the sky's) on a surface facing `n`.
vec3 graphAmbientLight(vec3 n) {
    return pow(max(ambientAt(normalize(n)), 0.0), vec3(1.0 / 2.2));
}
