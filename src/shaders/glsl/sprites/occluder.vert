#version 300 es
precision highp float;

// A 2D shadow caster in the occlusion mask (Shadows2DPass): its own matrix,
// then the mask's area as the view.
uniform mat4 u_area;
uniform mat4 u_worldMatrix;

in vec3 a_position;
in vec2 a_uv;

out vec2 v_uv;

void main() {
    v_uv = a_uv;
    gl_Position = u_area * u_worldMatrix * vec4(a_position, 1.0);
}
