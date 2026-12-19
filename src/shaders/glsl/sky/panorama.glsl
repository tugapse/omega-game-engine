// A picture of the whole sky, twice as wide as high. Its middle is towards -Z.
uniform sampler2D u_panorama;
uniform vec4 u_panoramaLook;    // turn (parts of one), exposure, its width in texels, the brightest it may be

vec3 panoramaAt(vec3 viewDir) {
    vec2 uv = vec2(atan(viewDir.x, -viewDir.z) / 6.2831853 + 0.5 - u_panoramaLook.x, acos(clamp(viewDir.y, -1.0, 1.0)) / 3.14159265);
    // By the angle of a pixel: by `uv` there would be a line where it starts again.
    float blur = log2(max(length(fwidth(viewDir)) * 0.7 * u_panoramaLook.z / 6.2831853, 1.0));
    return min(textureLod(u_panorama, uv, blur).rgb, vec3(u_panoramaLook.w)) * u_panoramaLook.y;
}
