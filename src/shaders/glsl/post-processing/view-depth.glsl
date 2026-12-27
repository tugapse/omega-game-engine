// Where a pixel of the depth is, seen from the camera (z is negative in front of it).
uniform highp sampler2D u_depth;
uniform vec3 u_grid;       // the size of the whole picture, and how many of its pixels there are from one of the depth's to the next
uniform mat4 u_fromClip;   // the projection, undone

vec3 viewAt(ivec2 pixel) {
    pixel = clamp(pixel, ivec2(0), textureSize(u_depth, 0) - 1);
    vec2 uv = (vec2(pixel) * u_grid.z + 0.5) / u_grid.xy;
    vec3 clip = vec3(uv, texelFetch(u_depth, pixel, 0).r) * 2.0 - 1.0;
    // A camera's projection has nothing but these.
    vec3 at = vec3(clip.x * u_fromClip[0][0], clip.y * u_fromClip[1][1], clip.z * u_fromClip[2][2] + u_fromClip[3][2]);
    return at / (clip.z * u_fromClip[2][3] + u_fromClip[3][3]);
}
