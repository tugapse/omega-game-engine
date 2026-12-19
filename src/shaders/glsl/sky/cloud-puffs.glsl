// How thick the clouds of an atmosphere are, for the sky and for their shadow. Distances are in kilometres.
uniform sampler2D u_cloudMap;      // CloudMap
uniform vec4 u_cloudShape;         // map repeats per km, how much of the sky they cover, thickness, how eaten their edges are
uniform vec4 u_cloudMove;          // where the wind has taken them, and how far their shapes have changed

// How thick the clouds are over a place, from 0 to 1. `blur` is the map's level.
float puffsAt(vec2 place, float blur) {
    const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
    vec2 p = place * u_cloudShape.x;
    // Two sizes that move apart: the clouds change as they go, and the map does not show that it repeats.
    float shape = textureLod(u_cloudMap, p, blur).r * 0.7 + textureLod(u_cloudMap, TURN * p * 1.71 + u_cloudMove.zw, blur + 0.8).r * 0.3;
    float many = textureLod(u_cloudMap, TURN * p * 0.23, 0.0).a - 0.5;
    float from = 1.0 - clamp(u_cloudShape.y + many * 0.5 * (1.0 - u_cloudShape.y), 0.0, 1.0);
    // The more they cover the longer they take to get to their thickest, or they would be flat.
    return clamp((shape - from) / (0.4 + 0.45 * u_cloudShape.y), 0.0, 1.0);
}

float eaten(float thick, vec2 place, float blur) {
    vec2 p = place * u_cloudShape.x;
    float fine = textureLod(u_cloudMap, p * 3.7 + u_cloudMove.zw * 2.0, blur + 1.9).g * 0.6 + textureLod(u_cloudMap, p * 11.3 - u_cloudMove.zw * 3.0, blur + 3.5).g * 0.4;
    float gone = (1.0 - fine) * u_cloudShape.w * (1.0 - thick * 0.7);
    return clamp((thick - gone) / (1.0 - gone), 0.0, 1.0);
}
