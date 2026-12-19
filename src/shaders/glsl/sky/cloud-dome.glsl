// The sky over the horizon laid flat on a square (CloudDome): its corners and sides are the horizon, its middle is up.
vec2 onDome(vec3 way) {
    vec2 p = way.xz / (abs(way.x) + max(way.y, 0.0) + abs(way.z));
    return vec2(p.x + p.y, p.x - p.y) * 0.5 + 0.5;
}

vec3 fromDome(vec2 uv) {
    vec2 q = uv * 2.0 - 1.0, p = vec2(q.x + q.y, q.x - q.y) * 0.5;
    return normalize(vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y));
}
