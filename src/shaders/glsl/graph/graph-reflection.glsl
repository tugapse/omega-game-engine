// What the scene reflection node reads: the scene drawn so far, mirrored (a
// ray followed over its copy, scene-mirror.glsl). After graph-scene.glsl and
// scene-mirror.glsl. An editor's preview writes its own version.

// What a ray from `from` towards `direction` meets on the screen, as a graph's
// colours are (sRGB); in a, how sure it is: 0 where it meets nothing, as when
// the graph's quality draws no mirrors.
vec4 graphSceneReflection(vec3 from, vec3 direction) {
    vec4 seen = sceneMirror(from, direction);
    if (seen.a <= 0.0001) return vec4(0.0);
    return vec4(pow(max(seen.rgb / seen.a, 0.0), vec3(1.0 / 2.2)), seen.a);
}
