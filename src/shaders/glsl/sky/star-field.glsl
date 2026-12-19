// The stars of a sky with an atmosphere: few bright and many faint ones, each
// with its colour, and the Milky Way.
uniform float u_starIntensity;
uniform float u_starScale;
uniform float u_starSparsity;
uniform mat3 u_starRotation;
uniform float u_starFade;       // 0 by day, 1 at night
uniform float u_starTime;
uniform vec2 u_starLook;        // how much they twinkle, and how much of the Milky Way shows

// Four numbers for a cell of a side of the cube the sky is cut into, read from the sky's noise.
vec4 starNumbers(ivec2 cell, int side) {
    ivec2 block = cell >> 5;
    return texelFetch(u_skyNoise, ivec3(cell & 31, (side * 5 + block.x * 7 + block.y * 11) & 31), 0);
}

// One size of stars: `cells` along a side, of which `some` have one.
vec3 starLayer(vec3 direction, float cells, float some, float pixel, float low) {
    vec3 size = abs(direction);
    int side = size.x > size.y && size.x > size.z ? 0 : size.y > size.z ? 1 : 2;
    vec3 turned = side == 0 ? direction.yzx : side == 1 ? direction.zxy : direction;
    vec2 at = turned.xy / abs(turned.z) * 0.5 * cells;
    ivec2 cell = ivec2(floor(at));
    vec4 star = starNumbers(cell, side * 2 + (turned.z > 0.0 ? 1 : 0) + int(cells));
    if (star.x > some) return vec3(0.0);

    // Away from the cell's edges, or they would be cut.
    vec2 middle = (vec2(cell) + 0.2 + 0.6 * star.yz) / cells * 2.0;
    // Never smaller than a pixel: fainter instead, or they would come and go as the view turns.
    const float SIZE = 0.0011;
    float drawn = max(SIZE, pixel * 0.85);
    vec3 off = turned - normalize(vec3(middle, sign(turned.z)));
    float away = dot(off, off) / (drawn * drawn);
    if (away > 4.0) return vec3(0.0);
    float shine = star.x / some;
    float light = (0.12 + 2.2 * pow(shine, 7.0)) * min(SIZE * SIZE / (drawn * drawn) * 1.6, 1.0) * exp(-away * 2.0);
    light *= 1.0 + u_starLook.x * mix(0.25, 0.8, low) * sin(u_starTime * (3.0 + 6.0 * star.w) + star.y * 40.0);
    vec3 color = star.w < 0.5 ? mix(vec3(1.0, 0.72, 0.5), vec3(1.0, 0.97, 0.92), star.w * 2.0) : mix(vec3(1.0, 0.97, 0.92), vec3(0.66, 0.78, 1.0), star.w * 2.0 - 1.0);
    return color * max(light, 0.0);
}

vec3 milkyWay(vec3 direction) {
    const vec3 POLE = vec3(0.4575, 0.5083, 0.7295), HEART = vec3(0.7433, -0.6689, 0.0);
    float off = dot(direction, POLE), heart = 0.5 + 0.5 * dot(direction, HEART);
    float far = off * off * mix(60.0, 22.0, heart);
    if (far > 4.0) return vec3(0.0);
    float band = exp(-far);
    float patches = 0.55 * skyNoise(direction * 5.0) + 0.3 * skyNoise(direction * 13.0), dust = 0.55 * skyNoise(direction * 8.0 + 11.0) + 0.3 * skyNoise(direction * 21.0);
    float light = band * (0.3 + 1.4 * patches) * (0.45 + 0.9 * heart);
    light *= 1.0 - 0.75 * smoothstep(0.38, 0.6, dust) * exp(-off * off * 130.0);
    return mix(vec3(0.6, 0.72, 1.0), vec3(1.0, 0.86, 0.7), heart * band) * light * 0.07;
}

vec3 drawStars(vec3 sky, vec3 viewDir) {
    float pixel = length(fwidth(viewDir));
    // The air near the horizon hides them.
    float seen = smoothstep(0.0, 0.3, viewDir.y) * u_starFade;
    if (seen <= 0.0) return sky;
    vec3 direction = u_starRotation * viewDir;
    float low = 1.0 - viewDir.y, some = clamp(15.0 / u_starSparsity, 0.0, 1.0);
    vec3 light = starLayer(direction, floor(u_starScale * 0.13), some * 0.5, pixel, low) + starLayer(direction, floor(u_starScale * 0.4), some, pixel, low) * 0.4;
    light *= u_starIntensity / 3.0;
    if (u_starLook.y > 0.0) light += milkyWay(direction) * u_starLook.y;
    return sky + light * seen;
}
