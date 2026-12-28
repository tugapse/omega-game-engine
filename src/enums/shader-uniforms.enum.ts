/**
 * An enumeration of common uniform variable names used in shaders.
 *
 * These strings are used to link JavaScript variables to their corresponding uniforms in GLSL shaders,
 * ensuring consistency and preventing typos.
 */
export enum ShaderUniformsEnum {
  /**
   * General Uniforms
   */
  U_TIME = "u_time",
  /**
   * The screen resolution, which can be used for various purposes such as calculating the aspect ratio or determining the size of a texture.
   *
   * @type {string}
   */
  U_SCREEN_RESOLUTION = "u_screenResolution",
  /**
   * The model-view-projection (MVP) matrix, which is used to transform vertices from object space to screen space.
   *
   * @type {string}
   */
  U_MVP_MATRIX = "u_mvpMatrix",
  /**
   * The view matrix, which is used to transform vertices from world space to view space.
   *
   * @type {string}
   */
  U_VIEW_MATRIX = "u_viewMatrix",
  /**
   * The model matrix, which is used to transform vertices from object space to world space.
   *
   * @type {string}
   */
  U_MODEL_MATRIX = "u_modelMatrix",
  /**
   * The normal matrix, which is used to transform normals from tangent space to world space.
   *
   * @type {string}
   */
  U_NORMAL_MATRIX = "u_normalMatrix",
  /**
   * The world matrix, which is used to transform vertices from object space to world space.
   *
   * @type {string}
   */
  U_WORLD_MATRIX = "u_worldMatrix",
  /**
   * The inverse transpose of the world matrix, which is used for various purposes such as transforming normals or calculating the dot product.
   *
   * @type {string}
   */
  U_WORLD_INVERSE_TRANSPOSE_MATRIX = "u_worldInverseTransposeMatrix",

  /**
   * The material color, which can be used to tint the object's appearance.
   *
   * @type {string}
   */
  U_MAT_COLOR = "u_matColor",
  /**
   * The UV scale factor, which can be used to distort or stretch the texture coordinates.
   *
   * @type {string}
   */
  U_UV_SCALE = "u_uvScale",
  /**
   * The UV offset, which can be used to shift the texture coordinates.
   *
   * @type {string}
   */
  U_UV_OFFSET = "u_uvOffset",
  /**
   * The specular strength, which can be used to control the amount of shine on a surface.
   *
   * @type {string}
   */
  U_SPECULAR_STRENGTH = "u_specularStrength",
  /**
   * The roughness value, which can be used to control the amount of detail in a texture.
   *
   * @type {string}
   */
  U_ROUGHNESS = "u_roughness",

  /**
   * The main texture sampler, which can be used to sample colors from a texture.
   *
   * @type {string}
   */
  U_MAIN_TEX = "u_mainTex",
  /**
   * The normal map sampler, which can be used to sample normals from a texture.
   *
   * @type {string}
   */
  U_NORMAL_TEX = "u_normalMap",
  /**
   * The strength value for the normal map, which can be used to control the amount of detail in a texture.
   *
   * @type {string}
   */
  U_NORMAL_MAP_STRENGTH = "u_normalMapStrength",

  /**
   * The camera position, which can be used for various purposes such as calculating the direction of light or determining the perspective of a view.
   *
   * @type {string}
   */
  U_CAMERA_POSITION = "u_cameraPosition",

  /**
   * The attribute name for the position vector, which can be used to pass vertex data to a shader.
   *
   * @type {string}
   */
  A_POSITION = "a_position",
  /**
   * The attribute name for the normal vector, which can be used to pass vertex data to a shader.
   *
   * @type {string}
   */
  A_NORMAL = "a_normal",
  /**
   * The attribute name for the UV coordinates, which can be used to pass texture data to a shader.
   *
   * @type {string}
   */
  A_UV = "a_uv",
  /**
   * The attribute name for the tangent vector, which can be used to pass vertex data to a shader.
   *
   * @type {string}
   */
  A_TANGENT = "a_tangent",
  /** Vertex colours (meshes that have them). */
  A_COLOR = "a_color",
  /** The second uv (meshes that have one). */
  A_UV2 = "a_uv2",
  A_JOINTS = "a_joints",
  A_WEIGHTS = "a_weights",
  /** Props: tint, wind level, wind phase and AO per vertex. */
  A_EXTRA = "a_extra",
  U_JOINT_TEXTURE = "u_jointTexture",
  /**
   * The attribute name for the bitangent vector, which can be used to pass vertex data to a shader.
   *
   * @type {string}
   */
  A_BITANGENT = "a_bitangent",

  /**
   * The ambient light color, which can be used to simulate indirect lighting in a scene.
   *
   * @type {string}
   */
  U_AMBIENT_LIGHT = "u_ambientLight",
  /**
   * The number of directional lights in the scene.
   *
   * @type {number}
   */
  U_NUM_DIRECTIONAL_LIGHTS = "u_numDirectionalLights",
  /**
   * The direction of the first directional light, which can be used to calculate the lighting for a surface.
   *
   * @type {string}
   */
  U_DIRECTIONAL_LIGHT_DIRECTIONS = "u_directionalLightDirections[0]",
  /**
   * The color of the first directional light, which can be used to simulate direct lighting in a scene.
   *
   * @type {string}
   */
  U_DIRECTIONAL_LIGHT_COLORS = "u_directionalLightColors[0]",
  /**
   * The number of point lights in the scene.
   *
   * @type {number}
   */
  U_NUM_POINT_LIGHTS = "u_numPointLights",
  /**
   * The position of the first point light, which can be used to calculate the lighting for a surface.
   *
   * @type {string}
   */
  U_POINT_LIGHT_POSITIONS = "u_pointLightPositions[0]",
  /**
   * The color of the first point light, which can be used to simulate direct lighting in a scene.
   *
   * @type {string}
   */
  U_POINT_LIGHT_COLORS = "u_pointLightColors[0]",
  /**
   * The constant attenuation factor for the first point light, which can be used to control the amount of light emitted by a source.
   *
   * @type {string}
   */
  U_POINT_LIGHT_CONSTANT_ATTS = "u_pointLightConstantAtts[0]",
  /**
   * The linear attenuation factor for the first point light, which can be used to control the rate at which a light's intensity decreases with distance.
   *
   * @type {string}
   */
  U_POINT_LIGHT_LINEAR_ATTS = "u_pointLightLinearAtts[0]",
  /**
   * The quadratic attenuation factor for the first point light, which can be used to control the amount of light emitted by a source in relation to its position.
   *
   * @type {string}
   */
  U_POINT_LIGHT_QUADRATIC_ATTS = "u_pointLightQuadraticAtts[0]",
  /**
   * The number of spot lights in the scene.
   *
   * @type {number}
   */
  U_NUM_SPOT_LIGHTS = "u_numSpotLights",
  /**
   * The position of the first spot light, which can be used to calculate the lighting for a surface.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_POSITIONS = "u_spotLightPositions[0]",
  /**
   * The direction of the first spot light, which can be used to determine whether a point is within the spotlight's cone of illumination.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_DIRECTIONS = "u_spotLightDirections[0]",
  /**
   * The color of the first spot light, which can be used to simulate direct lighting in a scene.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_COLORS = "u_spotLightColors[0]",
  /**
   * The cosine of the inner angle of the first spot light's cone, which can be used to determine whether a point is within the spotlight's cone of illumination.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_INNER_CONE_COS = "u_spotLightInnerConeCos[0]",
  /**
   * The cosine of the outer angle of the first spot light's cone, which can be used to determine whether a point is within the spotlight's cone of illumination.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_OUTER_CONE_COS = "u_spotLightOuterConeCos[0]",
  /**
   * The constant attenuation factor for the first spot light, which can be used to control the amount of light emitted by a source.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_CONSTANT_ATTS = "u_spotLightConstantAtts[0]",
  /**
   * The linear attenuation factor for the first spot light, which can be used to control the rate at which a light's intensity decreases with distance.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_LINEAR_ATTS = "u_spotLightLinearAtts[0]",
  /**
   * The quadratic attenuation factor for the first spot light, which can be used to control the amount of light emitted by a source in relation to its position.
   *
   * @type {string}
   */
  U_SPOT_LIGHT_QUADRATIC_ATTS = "u_spotLightQuadraticAtts[0]",

  /**
   * --- Shadow Mapping ---
   */
  /**
   * The MVP matrix used for shadow mapping, which can be used to project a surface's geometry onto the light's plane.
   *
   * @type {string}
   */
  U_LIGHT_MVP_MATRIX = "u_lightMVPMatrix",
  /**
   * A flag to enable or disable shadows.
   *
   * @type {string}
   */
  U_USE_SHADOWS = "u_useShadows",
  /**
   * The shadow map texture, which stores information about the shadows cast by objects in a scene.
   *
   * @type {string}
   */
  U_SHADOW_MAP = "u_shadowMap",
  /**
   * The size of the shadow map texture.
   *
   * @type {string}
   */
  U_SHADOW_MAP_SIZE = "u_shadowMapSize",
  /**
   * The strength of the shadows.
   *
   * @type {string}
   */
  U_SHADOW_STRENGTH = "u_shadowStrength",

  /**
   * --- Fog ---
   */
  /**
   * A flag to enable or disable fog.
   *
   * @type {string}
   */
  U_FOG_ENABLED = "u_fogEnabled",
  /**
   * The color of the fog.
   *
   * @type {string}
   */
  U_FOG_COLOR = "u_FogColor",
  /**
   * The density of the fog.
   *
   * @type {string}
   */
  U_FOG_DENSITY = "u_FogDensity",
  /**
   * The distance of the fog.
   *
   * @type {string}
   */
  U_FOG_DISTANCE = "u_fogDistance",

  /**
   * The type of fog (0: Linear, 1: Exp, 2: Exp2).
   */
  U_FOG_TYPE = "u_fogType",

  /**
   * The exponential falloff of fog based on height.
   */
  U_FOG_HEIGHT_FALLOFF = "u_FogHeightFalloff",

  /**
   * The baseline height where fog is at maximum density.
   */
  U_FOG_BASE_HEIGHT = "u_FogBaseHeight",

  /**
   * --- Skybox / Sun ---
   */
  /**
   * The direction vector pointing towards the sun.
   * @type {string}
   */
  U_SUN_DIRECTION = "u_sunDirection",
  /**
   * The color of the sun disk in the skybox.
   * @type {string}
   */
  U_SUN_COLOR = "u_sunColor",
  /**
   * The size of the solid core of the sun.
   * @type {string}
   */
  U_SUN_SIZE = "u_sunSize",
  /**
   * The falloff gradient size around the sun's edge.
   * @type {string}
   */
  U_SUN_FALLOFF = "u_sunFalloff",
  /**
   * Flag to determine if sun should be computed.
   * @type {string}
   */
  U_USE_SUN = "u_useSun",
  /**
   * The color of the sky at the zenith.
   * @type {string}
   */
  U_SKY_COLOR = "u_skyColor",
  /**
   * The color of the sky at the horizon.
   * @type {string}
   */
  U_HORIZON_COLOR = "u_horizonColor",
  /**
   * The color of the ground.
   * @type {string}
   */
  U_GROUND_COLOR = "u_groundColor",
  /**
   * The exponent controlling the gradient transition.
   * @type {string}
   */
  U_EXPONENT = "u_exponent",
  /**
   * The direction vector pointing towards the moon.
   * @type {string}
   */
  U_MOON_DIRECTION = "u_moonDirection",
  /**
   * The color of the moon disk in the skybox.
   * @type {string}
   */
  U_MOON_COLOR = "u_moonColor",
  /**
   * The size of the solid core of the moon.
   * @type {string}
   */
  U_MOON_SIZE = "u_moonSize",
  /**
   * The falloff gradient size around the moon's edge.
   * @type {string}
   */
  U_MOON_FALLOFF = "u_moonFalloff",
  /**
   * The current phase of the moon to rotate the crescent shadow.
   * @type {string}
   */
  U_MOON_PHASE = "u_moonPhase",
  /**
   * Flag to determine if moon should be computed.
   * @type {string}
   */
  U_USE_MOON = "u_useMoon",
  U_CLOUD_SPEED = "u_cloudSpeed",
  U_CLOUD_SEED = "u_cloudSeed",
  U_USE_CLOUDS = "u_useClouds",
  U_WHEATHER_CONDITION = "u_weatherCondition",
  U_CLOUD_TILING = "u_cloudTiling",
  U_CLOUD_SPARSITY = "u_cloudSparsity",
  U_CLOUD_REPETITION = "u_cloudRepetition",
  U_STAR_INTENSITY = "u_starIntensity",
  U_STAR_SCALE = "u_starScale",
  U_STAR_SPARSITY = "u_starSparsity",
  U_STAR_SPEED = "u_starSpeed",
  /** Noise the clouds, the stars' patches and the moon's ground are made of (SkyNoise). */
  U_SKY_NOISE = "u_skyNoise",
  /** The pictures of the sky's light (Atmosphere). */
  U_ATMOSPHERE = "u_atmosphere",
  /** The air's colour times its brightness. */
  U_AIR_TINT = "u_airTint",
  /** The light the sky has at night. */
  U_NIGHT_COLOR = "u_nightColor",
  /** What the sun's disc is multiplied by, and how much haze is drawn around it. */
  U_SUN_TINT = "u_sunTint",
  /** The clouds' colours in the light and in their shade. */
  U_CLOUD_LIGHT = "u_cloudLight",
  U_CLOUD_SHADE = "u_cloudShade",
  /** The clouds of an atmosphere (glsl/sky/cloud-layers.glsl). */
  U_CLOUD_MAP = "u_cloudMap",
  U_CLOUD_SUN = "u_cloudSun",
  U_CLOUD_SHAPE = "u_cloudShape",
  U_CLOUD_MOVE = "u_cloudMove",
  U_CLOUD_STEPS = "u_cloudSteps",
  /** How softly the 2D clouds' edges fade into the sky, from 0 (crisp) to 1 (feathered). */
  U_CLOUD_EDGE_SOFTNESS = "u_cloudEdgeSoftness",
  /** Clouds with a volume (glsl/sky/cloud-volume-sky.glsl). */
  U_CLOUD_DOME = "u_cloudDome",
  U_CLOUD_DOME_MOVED = "u_cloudDomeMoved",
  U_CLOUD_DOME_SHOWN = "u_cloudDomeShown",
  U_CIRRUS = "u_cirrus",
  /** A picture of the whole sky, and how it is shown. */
  U_PANORAMA = "u_panorama",
  U_PANORAMA_LOOK = "u_panoramaLook",
  /** The sun of an atmosphere: half its width in the sky (radians). */
  U_SUN_RADIUS = "u_sunRadius",
  /** The stars of an atmosphere: the time, and how much they twinkle and the Milky Way shows. */
  U_STAR_TIME = "u_starTime",
  U_STAR_LOOK = "u_starLook",
  /** Strength of the light around the sun, which lasts a while after it sets. */
  U_SUN_GLOW = "u_sunGlow",
  /** Where the moon's light comes from, by its phase. */
  U_MOON_LIGHT = "u_moonLight",
  /** Sine and cosine of the moon's turn. */
  U_MOON_SPIN = "u_moonSpin",
  /** Where the wind and the seed put the clouds. */
  U_CLOUD_OFFSET = "u_cloudOffset",
  /** Layers of noise in the clouds. */
  U_CLOUD_OCTAVES = "u_cloudOctaves",
  /** The stars' turn. */
  U_STAR_ROTATION = "u_starRotation",
  /** How much the stars show: 0 by day, 1 at night. */
  U_STAR_FADE = "u_starFade",
  U_MOON_EARTHSHINE = "u_moonEarthshine",
  U_MOON_TERMINATOR_SOFTNESS = "u_moonTerminatorSoftness",
  U_MOON_ENABLE_ROTATION = "u_moonEnableRotation",
  U_MOON_ROTATION_SPEED = "u_moonRotationSpeed",
  U_USE_STARS = "u_useStars",
}