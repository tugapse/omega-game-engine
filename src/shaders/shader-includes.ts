/**
 * @fileoverview Defines the collection of reusable GLSL shader functions and provides a utility
 * to substitute placeholder directives within shader source code with their actual embedded content.
 * This allows for modular composition of complex shaders.
 */
// The GLSL functions shaders share, by the line that asks for each.
import { EMBEDDED_SHADERS } from './embedded-shaders';
import { ShaderSources } from './shader-sources';

/**
 * A map containing string identifiers (placeholders) that correspond to specific GLSL function sources.
 * Keys are the directives used in shader code (e.g., '@INCLUDE_FOG_FUNC'), and values are the
 * corresponding GLSL source strings retrieved from ShaderSources.
 * @type {Object.<string, string>}
 */
export const SHADER_INCLUDES: { [key: string]: string } = {
  '@INCLUDE_FOG_FUNC': ShaderSources.frag.fog,
  '@INCLUDE_GRAPH_INPUT': ShaderSources.frag.graph_input,
  '@INCLUDE_GRAPH_LIGHTING': ShaderSources.frag.graph_lighting,
  '@INCLUDE_GRAPH_REFLECTION': ShaderSources.frag.graph_reflection,
  '@INCLUDE_GRAPH_SCENE': ShaderSources.frag.graph_scene,
  '@INCLUDE_LIGHT_FUNC': ShaderSources.frag.light,
  '@INCLUDE_LIGHTS_BLOCK': ShaderSources.frag.lights_block, // after the light's, which asks for it
  '@INCLUDE_MIRROR_FUNC': ShaderSources.frag.scene_mirror,
  '@INCLUDE_NOISE_FUNC': ShaderSources.frag.water_noise,
  '@INCLUDE_REFLECTION_FUNC': ShaderSources.frag.reflections,
  '@INCLUDE_SKY_ATMOSPHERE_FUNC': ShaderSources.frag.sky_atmosphere,
  '@INCLUDE_SKY_AIR_FUNC': ShaderSources.frag.sky_air, // after the fog's and the atmosphere's, which ask for it
  '@INCLUDE_SKY_CLOUD_LAYERS_FUNC': ShaderSources.frag.sky_cloud_layers,
  '@INCLUDE_SKY_CLOUD_VOLUME_FUNC': ShaderSources.frag.sky_cloud_volume,
  // After the two above, which ask for them.
  '@INCLUDE_SKY_CLOUD_PUFFS_FUNC': ShaderSources.frag.sky_cloud_puffs,
  '@INCLUDE_SKY_CLOUD_ICE_FUNC': ShaderSources.frag.sky_cloud_ice,
  '@INCLUDE_SKY_CLOUD_DOME_FUNC': ShaderSources.frag.sky_cloud_dome,
  '@INCLUDE_SKY_CLOUD_SHADOW_FUNC': ShaderSources.frag.sky_cloud_shadow, // after the light's
  '@INCLUDE_SKY_CLOUDS_FUNC': ShaderSources.frag.sky_clouds,
  '@INCLUDE_SKY_MOON_FUNC': ShaderSources.frag.sky_moon,
  '@INCLUDE_SKY_NOISE_FUNC': ShaderSources.frag.sky_noise,
  '@INCLUDE_SKY_PANORAMA_FUNC': ShaderSources.frag.sky_panorama,
  '@INCLUDE_SKY_STAR_FIELD_FUNC': ShaderSources.frag.sky_star_field,
  '@INCLUDE_SKY_SUN_DISC_FUNC': ShaderSources.frag.sky_sun_disc,
  '@INCLUDE_SKY_STARS_FUNC': ShaderSources.frag.sky_stars,
  '@INCLUDE_SKY_SUN_FUNC': ShaderSources.frag.sky_sun,
  '@INCLUDE_UTIL_FUNC': ShaderSources.frag.functions,
  '@INCLUDE_WAVES_FUNC': ShaderSources.frag.waves,
};

/**
 * Replaces placeholder directives within a shader source string with their actual embedded GLSL content.
 * It iterates over all defined includes and replaces any matching placeholder in the source.
 *
 * @param {string} source The raw shader source code string containing placeholders.
 * @returns {string} The processed shader source code with all includes substituted.
 */
export function withIncludes(source: string): string {
  for (const [line, uri] of Object.entries(SHADER_INCLUDES))
    if (source.includes(line)) source = source.replaceAll(line, () => EMBEDDED_SHADERS[uri]); // two versions of a part may share one
  return source;
}