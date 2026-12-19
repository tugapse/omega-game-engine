#version 300 es
precision highp float;

layout(std140) uniform CameraBlock {
    mat4 u_viewMatrix;
    mat4 u_projectionMatrix;
};

uniform mat4 u_worldMatrix;
uniform float u_fogDistance;
// Distance between the mesh's vertices (m).
uniform float u_cell;

in vec3 a_position;

@INCLUDE_WAVES_FUNC

out vec3 v_position;
out float v_fogOffset;
// What the lights' functions name; the water works out its own normal.
out vec2 v_uv;
out vec3 v_normal;
out vec3 v_tangent;
out vec3 v_bitangent;

void main() {
    vec4 world = u_worldMatrix * vec4(a_position, 1.0);
    world.y += wavesAt(world.xz, u_cell).x;
    v_position = world.xyz;
    v_fogOffset = u_fogDistance;
    v_uv = world.xz;
    v_normal = vec3(0.0, 1.0, 0.0);
    v_tangent = vec3(1.0, 0.0, 0.0);
    v_bitangent = vec3(0.0, 0.0, 1.0);
    gl_Position = u_projectionMatrix * u_viewMatrix * world;
}
