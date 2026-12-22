/**
 * @fileoverview Defines static mappings for shader file paths used throughout the engine.
 * This class centralizes references to various fragment and vertex shader assets.
 */
/* eslint-disable */
// @ts-nocheck
export class ShaderSources {
  /**
   * @property {Object.<string, string>} frag - Map of fragment shader names to their relative asset paths.
   */
  public static readonly frag = {
    entity_picker: 'assets/shaders/editor/entity-picker.frag',
    handle: 'assets/shaders/editor/handle/handle.frag',
    entity: 'assets/shaders/editor/picker/entity.frag',
    color: 'assets/shaders/frag/color.frag',
    default_lit: 'assets/shaders/frag/default-lit.frag',
    default_unlit: 'assets/shaders/frag/default-unlit.frag',
    sprite: 'assets/shaders/sprites/sprite.frag',
    occluder: 'assets/shaders/sprites/occluder.frag',
    depth_only: 'assets/shaders/frag/depth-only.frag',
    screen_blit: 'assets/shaders/frag/screen-blit.frag',
    skybox: 'assets/shaders/frag/skybox.frag',
    sky_air: 'assets/shaders/sky/air.glsl',
    sky_atmosphere: 'assets/shaders/sky/atmosphere.glsl',
    cloud_map: 'assets/shaders/sky/cloud-map.frag',
    sky_cloud_layers: 'assets/shaders/sky/cloud-layers.glsl',
    sky_clouds: 'assets/shaders/sky/clouds.glsl',
    sky_moon: 'assets/shaders/sky/moon.glsl',
    sky_noise: 'assets/shaders/sky/noise.glsl',
    sun_rays: 'assets/shaders/sky/sun-rays.frag',
    sun_rays_add: 'assets/shaders/sky/sun-rays-add.frag',
    sky_cloud_dome: 'assets/shaders/sky/cloud-dome.glsl',
    sky_cloud_ice: 'assets/shaders/sky/cloud-ice.glsl',
    sky_cloud_volume: 'assets/shaders/sky/cloud-volume-sky.glsl',
    cloud_volume: 'assets/shaders/sky/cloud-volume.frag',
    cloud_noise: 'assets/shaders/sky/cloud-noise.frag',
    sky_cloud_puffs: 'assets/shaders/sky/cloud-puffs.glsl',
    sky_cloud_shadow: 'assets/shaders/sky/cloud-shadow.glsl',
    cloud_shadow_map: 'assets/shaders/sky/cloud-shadow-map.frag',
    sky_panorama: 'assets/shaders/sky/panorama.glsl',
    sky_star_field: 'assets/shaders/sky/star-field.glsl',
    sky_sun_disc: 'assets/shaders/sky/sun-disc.glsl',
    sky_stars: 'assets/shaders/sky/stars.glsl',
    sky_sun: 'assets/shaders/sky/sun.glsl',
    terrain: 'assets/shaders/frag/terrain.frag',
    fog: 'assets/shaders/functions/fog.frag',
    graph_input: 'assets/shaders/graph/graph-input.glsl',
    graph_scene: 'assets/shaders/graph/graph-scene.glsl',
    graph_lighting: 'assets/shaders/graph/graph-lighting.glsl',
    graph_reflection: 'assets/shaders/graph/graph-reflection.glsl',
    graph_lit: 'assets/shaders/graph/graph-lit.frag',
    graph_unlit: 'assets/shaders/graph/graph-unlit.frag',
    functions: 'assets/shaders/functions/functions.frag',
    light: 'assets/shaders/functions/light.frag',
    lights_block: 'assets/shaders/functions/lights-block.glsl',
    reflections: 'assets/shaders/functions/reflections.frag',
    impostor_bake: 'assets/shaders/impostor/bake.frag',
    impostor_resolve: 'assets/shaders/impostor/resolve.frag',
    copy_with_depth: 'assets/shaders/post-processing/copy-with-depth.frag',
    retro: 'assets/shaders/post-processing/retro.frag',
    bitangent: 'assets/shaders/tools/bitangent.frag',
    normal: 'assets/shaders/tools/normal.frag',
    tangent: 'assets/shaders/tools/tangent.frag',
    uv: 'assets/shaders/tools/uv.frag',
    quad: 'assets/shaders/quads/quad.frag',
    water: 'assets/shaders/water/water.frag',
    waves: 'assets/shaders/water/waves.glsl',
    water_noise: 'assets/shaders/water/noise.glsl',
    underwater: 'assets/shaders/water/underwater.frag',
    scene_mirror: 'assets/shaders/water/scene-mirror.glsl',
    cube_filter: 'assets/shaders/reflections/cube-filter.frag',
  };
  /**
   * @property {Object.<string, string>} vertex - Map of vertex shader names to their relative asset paths.
   */
  public static readonly vertex = {
    handle: 'assets/shaders/editor/handle/handle.vert',
    entity: 'assets/shaders/editor/picker/entity.vert',
    default: 'assets/shaders/vertex/default.vert',
    impostor_bake: 'assets/shaders/impostor/bake.vert',
    fullscreen: 'assets/shaders/vertex/fullscreen.vert',
    screen_quad: 'assets/shaders/vertex/screen-quad.vert',
    shadow_caster: 'assets/shaders/vertex/shadow-caster.vert',
    occluder: 'assets/shaders/sprites/occluder.vert',
    skybox: 'assets/shaders/vertex/skybox.vert',
    quad: 'assets/shaders/quads/quad.vert',
    water: 'assets/shaders/water/water.vert',
  };
}