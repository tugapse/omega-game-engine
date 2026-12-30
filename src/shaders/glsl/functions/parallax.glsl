// Parallax on a terrain layer (terrain.frag, PARALLAX): the view goes on below the ground
// until it meets the height of the layer's texture, so stones stand out and hide each other.
// The ground's top is where the texture's height is 1; the rest is under it.
#define PARALLAX_REACH 18.0   // metres from the camera where it has faded out
#define PARALLAX_STEPS 20.0   // the most reads, for a view along the ground

/** How deep the relief of a layer is here (m): less further away, on its edges and on steep ground. */
float parallaxDepth(float depth, float away, float lead, float upright) {
    return depth * (1.0 - smoothstep(PARALLAX_REACH * 0.5, PARALLAX_REACH, away)) * smoothstep(0.0, 0.3, lead) * upright;
}

/**
 * How far along x and z the ground that is seen is from where the surface was hit.
 * view: from the camera; geo: the surface's normal; scale: repeats a metre; dx, dy: `at` across the screen.
 */
vec2 parallaxShift(highp sampler2DArray tex, float layer, vec2 at, vec3 view, vec3 geo, float depth, float scale, vec2 dx, vec2 dy) {
    // Metres along the ground for each metre down. A view almost along the ground is held back: its texture would swim.
    float down = max(-dot(view, geo), 0.0);
    vec2 slide = view.xz * geo.y / max(down, 0.22) * depth;
    float texels = float(textureSize(tex, 0).x) * scale;
    float lod = max(0.5 * log2(max(abs(dx.x * dy.y - dx.y * dy.x), 1e-12)) + log2(texels), 0.0);
    float steps = floor(mix(PARALLAX_STEPS, 8.0, clamp(down * 1.3, 0.0, 1.0)));
    float each = 1.0 / steps, under = 0.0, gapBefore = 0.0;
    for (float i = 0.0; i <= steps; i++) {
        under = i * each;
        float gap = 1.0 - textureLod(tex, vec3((at + slide * under) * scale, layer), lod).a - under;
        if (gap <= 0.0) {
            // Between the last two reads, where the line crosses the heights.
            under -= each * (i > 0.0 ? gap / min(gap - gapBefore, -1e-4) : 0.0);
            break;
        }
        gapBefore = gap;
    }
    return slide * clamp(under, 0.0, 1.0);
}
