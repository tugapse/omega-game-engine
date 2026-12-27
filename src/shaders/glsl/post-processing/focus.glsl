// How blurred a point is through the lens: 0 sharp, up to 1 beyond what is in
// focus, down to -1 before it. It grows as it does in a real camera.
@INCLUDE_VIEW_DEPTH_FUNC
uniform vec2 u_sharp;   // where it starts to be sharp, and where it stops (m)

float blurAt(ivec2 pixel) {
    float away = max(-viewAt(pixel).z, 1e-3);
    return clamp((max(away - u_sharp.y, 0.0) - max(u_sharp.x - away, 0.0)) / away, -1.0, 1.0);
}
