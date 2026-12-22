import { vec3 } from "gl-matrix";
import { Vector3, Color } from "../core";
import { ShaderUniformsEnum } from "../enums";
import { Camera } from "../entities/camera";
import { CubemapMaterial, SkyboxMaterial } from "../materials";
import { Atmosphere } from "../sky/atmosphere";
import { ATMOSPHERE_UNIT, AtmosphereTexture } from "../sky/atmosphere-texture";
import { CLOUD_MAP_UNIT, CloudMap } from "../sky/cloud-map";
import { CloudShadow, CloudShadowMap } from "../sky/cloud-shadow-map";
import type { SunRays } from "../sky/sun-rays-effect";
import { CloudColoring } from "../sky/cloud-colors";
import { CLOUD_DOME_UNIT, CloudDome } from "../sky/cloud-dome";
import { FOG_SKY_UNITS, FogSky } from "../sky/fog-sky";
import { Panorama, PANORAMA_UNIT } from "../sky/panorama";
import { SunPath } from "../sky/sun-path";
import { SkyMotion } from "../sky/sky-motion";
import { SKY_NOISE_UNIT, SkyNoise } from "../sky/sky-noise";
import { CubemapTexture } from "../textures";
import { CloudQuality, EngineQuality } from "../core/render/engine-quality";
import { Shader } from "./shader";
import { ShaderSources } from "./shader-sources";


/**
  A shader designed specifically for rendering skyboxes using a cubemap texture.
  @augments {Shader}
*/
export class SkyboxShader extends Shader {

  /**
    The internal class name identifier for this shader.
   */
  protected override _className = "SkyboxShader"

  /**
    Creates a new instance of SkyboxShader.

   * @override
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @param {CubemapMaterial} material - The cubemap material associated with this shader.
   * @returns {SkyboxShader} - A new SkyboxShader instance.
   */
  public static override instanciate(gl: WebGL2RenderingContext, material: CubemapMaterial): SkyboxShader {
    return new SkyboxShader(gl, material);
  }

  /**
    The cubemap material associated with this shader.
   * @type {SkyboxMaterial}
   */
  public declare material: SkyboxMaterial;

  /**
   * Draws the light around the sun but not its disc, nor its rays: for
   * cubemaps of the sky, where the lights' own highlights are the sun. Not saved.
   * @type {boolean}
   */
  public withoutSunDisc = false;

  /** Seconds since the sky started: moves the clouds, the stars and the moon. Its renderer sets it before each draw. */
  public get time(): number {
    return this._time;
  }
  public set time(seconds: number) {
    this._time = seconds;
  }
  private _time = 0;

  private readonly _atmosphere = new Atmosphere();
  private _atmosphereTexture: AtmosphereTexture | null = null;
  private _panorama: Panorama | null = null;
  private _cloudShadow: CloudShadowMap | null = null;
  private _cloudDome: CloudDome | null = null;
  /** A SunBehaviour says where the sun and the moon are. Without one the sun is where the scene's directional light comes from (SkyboxRenderer). */
  public get followsSunBehaviour(): boolean {
    return this._followsSunBehaviour;
  }
  public set followsSunBehaviour(follows: boolean) {
    this._followsSunBehaviour = follows;
  }
  private _followsSunBehaviour = false;

  /**
   * Places the sun, and tells what an atmosphere makes of it: the light that
   * gets to the ground and the colour of the horizon, for lights and fog.
   * Only for skies whose material has `atmosphere` on.
   * @param direction Towards the sun, with a length of 1.
   * @returns {{ color: Color; horizon: Color }} An object containing the sun's color and the horizon color.
   */
  public placeSun(direction: vec3): { color: Color; horizon: Color } {
    this.sun.sunDirection.set(direction[0], direction[1], direction[2]);
    this.updateAtmosphere(direction[1]);
    const { color, strength } = this._atmosphere.sunlight(direction[1]), h = this.horizon;
    this.sun.sunColor = new Color(color[0], color[1], color[2], strength);
    return { color: this.sun.sunColor.clone(), horizon: new Color(h[0], h[1], h[2], 1) };
  }

  /**
   * Updates the atmosphere parameters based on the sun's vertical angle.
   * @param sunUp - The vertical angle of the sun.
   */
  private updateAtmosphere(sunUp: number): void {
    const { groundColor: g, turbidity, airDensity, altitude } = this.material;
    this._atmosphere.update(sunUp, { turbidity: turbidity.value, density: airDensity.value, altitude: altitude.value, ground: [g.r, g.g, g.b] });
  }

  /** The colour at the horizon (linear). */
  private get horizon(): [number, number, number] {
    const { material: m } = this;
    if (!m.atmosphere) return [m.horizonColor.r, m.horizonColor.g, m.horizonColor.b];
    const [r, g, b] = this._atmosphere.horizon, { airColor: a, nightColor: n } = m, light = m.skyBrightness.value;
    return [r * a.r * light + n.r * 1.6, g * a.g * light + n.g * 1.6, b * a.b * light + n.b * 1.6];
  }

  /**
    Configuration object for the sun rendering effects.
   */
  public sun = {
    useSun:false,
    sunDirection: new Vector3(0, 0.3, -10),
    sunColor: new Color(1, 1, 1, 1),
    sunSize: 0.999,
    sunFalloff: 0.01,
    /** With an atmosphere: how wide it is in the sky (degrees). The real one is 0.53. */
    size: 2,
    /** With an atmosphere: the rays it sends between clouds, trees and hills. 0: none; 1: strong. */
    rays: 0,
  }

  /**
    Configuration object for the moon rendering effects.
   */
  public moon = {
    useMoon:false,
    moonDirection: new Vector3(0, -1, 0),
    moonColor: new Color(0.85, 0.9, 0.95, 1.0), // Pale, cool white
    moonSize: 0.998,     // Slightly smaller than the sun
    moonFalloff: 0.002,  // Crisper edge than the sun
    /** 0 full, 0.5 new, 1 full again. */
    moonPhase: 0.0,
    moonEarthshine: 0.02,
    moonTerminatorSoftness: 0.5,
    moonEnableRotation: 1,
    moonRotationSpeed: 0.05,
    /** With an atmosphere: its phase is what the sun lights of it, and not `moonPhase`. */
    litBySun: false,
    /** With an atmosphere: how wide it is in the sky (degrees). The real one is 0.52. */
    size: 3,
  }

  /**
    Configuration object for cloud rendering effects.
   */
  public clouds = {
    useClouds:false,
    cloudSpeed: 0.01,
    /** Where the wind takes them (degrees, from +X to +Z). */
    windDirection: 225,
    /** More layers of finer detail. */
    cloudRepetition: 1,
    /** With an atmosphere: how much light the clouds stop. */
    thickness: 1,
    /** With an atmosphere: they have a volume, and not only a place, where the quality allows it (`EngineQuality.clouds`). */
    volumetric: false,
    /** With a volume: how high the highest are (km), at the default `cloudTiling`; smaller clouds are as much lower. */
    height: 1.6,
    /** With an atmosphere: thin ice high over them, from 0 to 1. */
    cirrus: 0.4,
    /** With an atmosphere: how dark their shadow on the scene is, from 0 (none) to 1. */
    shadows: 0.8,
    cloudTiling: 0.05,
    /** Other clouds for each number. */
    cloudSeed: 10.0,
    cloudSparsity: 0.01,
    wheatherCondition: 0.4,
  }

  /**
    Configuration object for star rendering effects.
   */
  public stars = {
    useStars:false,
    starIntensity: 3.0,
    starScale: 200.0,
    starSparsity: 34.0,
    starSpeed: 0.0004,
    /** With an atmosphere: how much they twinkle, and how much of the Milky Way shows. */
    twinkle: 0.6,
    milkyWay: 1,
  }



  /**
    Initializes the shader by setting the correct file paths for the vertex and fragment shaders before calling the parent initialize method.
   * @override
   * @returns {Promise<void>} A promise that resolves when initialization is complete.
   */
  public override initialize(): Promise<boolean> {
    this.fragUri = ShaderSources.frag.skybox;
    this.vertexUri = ShaderSources.vertex.skybox;
    this.shareProgram = true;
    this.defines = this.features;
    return super.initialize();
  }

  /** The parts this sky has, as its program's defines: the others cost nothing. */
  private get features(): string[] {
    const { sun, moon, clouds, stars, material } = this;
    const parts: [string, unknown][] = [['ATMOSPHERE', material?.atmosphere], ['PANORAMA', this.showsPanorama], ['SUN', sun.useSun], ['MOON', moon.useMoon], ['CLOUDS', clouds.useClouds], ['CLOUD_VOLUME', this.showsVolume], ['STARS', stars.useStars]];
    return parts.filter(([, used]) => used).map(([name]) => name);
  }

  /**
   * Checks if the sky has volumetric clouds enabled based on material and engine quality.
   * @returns {boolean} True if volumetric clouds are active.
   */
  private get hasVolume(): boolean {
    const { clouds } = this;
    return !!this.material?.atmosphere && clouds.useClouds && clouds.volumetric && EngineQuality.clouds > CloudQuality.Flat;
  }

  /**
   * Checks if the cloud dome is ready to show volumetric clouds.
   * @returns {boolean} True if volumetric clouds are active and the dome is ready.
   */
  private get showsVolume(): boolean {
    return this.hasVolume && !!this._cloudDome?.ready;
  }

  /**
   * Checks if the panorama is active and ready to be shown.
   * @returns {boolean} True if panorama rendering is active and ready.
   */
  private get showsPanorama(): boolean {
    return !this.material?.atmosphere && !!this._panorama?.ready;
  }

  /**
   * Gets the version number of the panorama currently being used.
   * @returns {number} The panorama version.
   */
  public get panoramaVersion(): number {
    return this._panorama?.version ?? 0;
  }

  /**
   * Loads the panorama texture and sets up the necessary uniforms for rendering.
   */
  private loadPanorama(): void {
    const { panorama, panoramaRotation, panoramaExposure } = this.material, shown = this._panorama!;
    shown.use(panorama);
    if (!shown.ready) return;
    shown.bind();
    this.setInt(ShaderUniformsEnum.U_PANORAMA, PANORAMA_UNIT);
    // In reflections and in the sky's light its sun would be a speck far too strong: the scene's own light is the sun.
    this.setVec4(ShaderUniformsEnum.U_PANORAMA_LOOK, [panoramaRotation.value / 360, panoramaExposure.value, shown.width, this.withoutSunDisc ? 20 : 64000]);
  }

  /**
    Executes the shader program.
   */
  public override use(): void {
    if (this._shaderProgram) this.gl.useProgram(this._shaderProgram);
  }

  /**
    Loads the cubemap material's properties into the shader's uniforms.
   * This includes the base color and the cubemap texture.
   * @override
   * @returns {Promise<void>} A promise that resolves when all data has been loaded into the shader.
   */
  public override async loadDataIntoShader(): Promise<void> {
    if (!this.material) return; // Material must be present
    if (this.material.panorama) this._panorama ??= new Panorama(this.gl);
    // A part was turned on or off: this frame is drawn as before.
    if (this._initialized && this.features.join() !== this.defines.join()) this.recompile();
    this.use()
    // Await texture loading
    if (this.material.mainTex) {
      if (!this.material.mainTex.isImageLoaded) {
        this.material.mainTex.setGL(this.gl);
        await this.material.mainTex.load();
      }else{
        this.setTexture(ShaderUniformsEnum.U_MAIN_TEX, this.material.mainTex as CubemapTexture, 0);
        this.material.mainTex.bind();
      }

    }

    super.loadDataIntoShader();

    this.setInt(ShaderUniformsEnum.U_SKY_NOISE, SKY_NOISE_UNIT);
    SkyNoise.bind(this.gl);
    this.setVec4(ShaderUniformsEnum.U_SKY_COLOR, this.material.skyColor.toVec4());
    this.setVec4(ShaderUniformsEnum.U_GROUND_COLOR, this.material.groundColor.toVec4());
    this.setFloat(ShaderUniformsEnum.U_EXPONENT, this.material.exponent);
    const sunDirection = vec3.normalize(vec3.create(), this.sun.sunDirection.vector);
    if (this.material.atmosphere) this.loadAtmosphere(sunDirection[1]);
    if (this._panorama) this.loadPanorama();
    this.setVec4(ShaderUniformsEnum.U_HORIZON_COLOR, [...this.horizon, 1]);
    this.loadSun(sunDirection);
    this.loadMoon(sunDirection);
    this.loadClouds(sunDirection);
    this.loadStars(sunDirection[1]);
    this.release();
  }

  /**
   * Binds the necessary atmosphere textures for fog calculations.
   * @param eye - The camera position.
   * @returns {FogSky | null} An object containing fog parameters, or null if no atmosphere is present.
   */
  public bindFogSky(): FogSky | null {
    if (!this.material?.atmosphere) return null;
    const sun = vec3.normalize(vec3.create(), this.sun.sunDirection.vector);
    this.updateAtmosphere(sun[1]);
    for (const unit of Object.values(FOG_SKY_UNITS)) this.atmosphereTexture.bind(this._atmosphere, unit);
    return { sun, ...this.air };
  }

  /**
   * Draws the shadow the clouds make around `eye`, in the pictures `bindFogSky`
   * has just bound. Null when there is none.
   * @param eye - The eye position for shadow calculation.
   * @returns {CloudShadow | null} The calculated cloud shadow object, or null.
   */
  public drawCloudShadow(eye: vec3): CloudShadow | null {
    const pictures = this._atmosphereTexture?.layers, { clouds } = this;
    if (!this.material?.atmosphere || !clouds.useClouds || !pictures) return null;
    const sun = vec3.normalize(vec3.create(), this.sun.sunDirection.vector);
    return (this._cloudShadow ??= new CloudShadowMap(this.gl)).update(pictures, eye, sun, clouds.shadows, this.cloudShape, this.cloudDrift);
  }

  /**
   * Draws a bit of the clouds that have a volume, once a frame, after `bindFogSky`.
   * @param eye - The camera position.
   * @param frame - A frame counter used for animation.
   */
  public drawCloudVolume(eye: vec3, frame: number): void {
    if (!this.hasVolume) {
      this._cloudDome?.dispose();
      this._cloudDome = null;
      return;
    }
    const sun = vec3.normalize(vec3.create(), this.sun.sunDirection.vector), size = SkyMotion.cloudSize(this.clouds.cloudTiling);
    (this._cloudDome ??= new CloudDome(this.gl)).step(
      { shape: this.cloudShape, move: this.cloudPlace(eye), height: Math.max(this.clouds.height, 0.2) * size, size, sun: this.cloudSource(sun).towards },
      EngineQuality.clouds === CloudQuality.Fine ? 2048 : 1024, frame);
  }

  /**
   * Gets the sun's rays effect data.
   * @returns {SunRays | null} The sun rays effect, or null if not enabled.
   */
  public get sunRays(): SunRays | null {
    const { sun } = this;
    if (!this.material?.atmosphere || !sun.useSun || sun.rays <= 0) return null;
    const towards = vec3.normalize(vec3.create(), sun.sunDirection.vector);
    return { towards, light: this._atmosphere.cloudLight(towards[1]) as [number, number, number], strength: sun.rays };
  }

  /**
   * Calculates the cloud placement offset based on the eye position and cloud drift.
   * @param eye - The eye position array.
   * @returns {[number, number, number, number]} The calculated cloud placement coordinates.
   */
  private cloudPlace(eye: ArrayLike<number>): [number, number, number, number] {
    const [x, z, ...change] = this.cloudDrift;
    return [x + eye[0] / 1000, z + eye[2] / 1000, ...change];
  }

  /**
   * Determines the light source for the clouds (sun or moon) and calculates coloring parameters.
   * @param sun - The normalized sun direction vector.
   * @returns {ReturnType<typeof CloudColoring.source>} The coloring source object.
   */
  private cloudSource(sun: vec3): ReturnType<typeof CloudColoring.source> {
    const { moon } = this, { r, g, b } = moon.moonColor, towardsMoon = moon.useMoon ? vec3.normalize(vec3.create(), moon.moonDirection.vector) : null;
    const full = towardsMoon && moon.litBySun ? SunPath.moonLit(towardsMoon, sun) : 0.5 + 0.5 * Math.cos(moon.moonPhase * Math.PI * 2);
    return CloudColoring.source(sun, this._atmosphere.cloudLight(sun[1]), towardsMoon, [r * full, g * full, b * full]);
  }

  /**
   * Calculates the shape parameters for the cloud noise function.
   * @returns {[number, number, number, number]} The cloud shape parameters.
   */
  private get cloudShape(): [number, number, number, number] {
    const { clouds: c } = this;
    return SkyMotion.cloudShape(c.cloudTiling, c.wheatherCondition, c.cloudSparsity, c.thickness, c.cloudRepetition);
  }

  /**
   * Calculates the cloud drift offset based on time and wind parameters.
   * @returns {[number, number, number, number]} The cloud drift parameters.
   */
  private get cloudDrift(): [number, number, number, number] {
    const { clouds: c } = this;
    return SkyMotion.cloudDrift(this._time, c.cloudSpeed, c.windDirection, c.cloudSeed);
  }

  /**
   * Gets or creates the atmosphere texture object.
   * @returns {AtmosphereTexture} The atmosphere texture instance.
   */
  private get atmosphereTexture(): AtmosphereTexture {
    return (this._atmosphereTexture ??= new AtmosphereTexture(this.gl));
  }

  /**
   * Retrieves the air tint and night color from the material.
   * @returns {Pick<FogSky, 'tint' | 'night'>} An object containing air tint and night color.
   */
  private get air(): Pick<FogSky, 'tint' | 'night'> {
    const { airColor: a, nightColor: n, skyBrightness } = this.material, light = skyBrightness.value;
    return { tint: [a.r * light, a.g * light, a.b * light], night: [n.r, n.g, n.b] };
  }

  /**
   * Loads atmosphere-related uniforms into the shader.
   * @param sunUp - The vertical angle of the sun.
   */
  private loadAtmosphere(sunUp: number): void {
    const { tint, night } = this.air;
    this.updateAtmosphere(sunUp);
    this.atmosphereTexture.bind(this._atmosphere);
    this.setInt(ShaderUniformsEnum.U_ATMOSPHERE, ATMOSPHERE_UNIT);
    this.setVec3(ShaderUniformsEnum.U_AIR_TINT, tint);
    this.setVec3(ShaderUniformsEnum.U_NIGHT_COLOR, night);
  }

  /**
   * Loads sun-related uniforms into the shader.
   * @param direction - The normalized sun direction vector.
   */
  private loadSun(direction: vec3): void {
    const { sun } = this, c = sun.sunColor;
    this.setVec4(ShaderUniformsEnum.U_SUN_TINT, this.material.atmosphere ? [c.r, c.g, c.b, c.a] : [1, 1, 1, 1]);
    this.setFloat(ShaderUniformsEnum.U_SUN_RADIUS, (sun.size * Math.PI) / 360);
    this.setVec3(ShaderUniformsEnum.U_SUN_DIRECTION, direction);
    this.setVec4(ShaderUniformsEnum.U_SUN_COLOR, sun.sunColor.toVec4());
    this.setFloat(ShaderUniformsEnum.U_SUN_SIZE, sun.sunSize);
    this.setFloat(ShaderUniformsEnum.U_SUN_FALLOFF, sun.sunFalloff);
    this.setFloat(ShaderUniformsEnum.U_SUN_GLOW, SkyMotion.sunGlow(direction[1]));
    this.setInt(ShaderUniformsEnum.U_USE_SUN, this.withoutSunDisc ? 2 : 1);
  }

  /**
   * Loads the moon uniforms, accounting for atmospheric lighting if present.
   * @param direction - The normalized moon direction vector.
   * @param sun - The normalized sun direction vector.
   */
  private loadLitMoon(direction: vec3, sun: vec3): void {
    const { moon } = this, { r, g, b } = moon.moonColor, { color, strength } = this._atmosphere.sunlight(direction[1]);
    const size = Math.cos((moon.size * Math.PI) / 360), light = strength * (0.35 + 0.85 * SkyMotion.starFade(sun[1]));
    this.setVec4(ShaderUniformsEnum.U_MOON_COLOR, [r * color[0] * light, g * color[1] * light, b * color[2] * light, 1]);
    this.setFloat(ShaderUniformsEnum.U_MOON_SIZE, size);
    this.setFloat(ShaderUniformsEnum.U_MOON_FALLOFF, (1 - size) * 0.06);
    this.setVec3(ShaderUniformsEnum.U_MOON_LIGHT, moon.litBySun ? SunPath.moonLight(direction, sun) : SkyMotion.moonLight(direction, moon.moonPhase));
  }

  /**
   * Loads moon-related uniforms into the shader.
   * @param sun - The normalized sun direction vector.
   */
  private loadMoon(sun: vec3): void {
    const { moon } = this, direction = vec3.normalize(vec3.create(), moon.moonDirection.vector);
    const turn = moon.moonEnableRotation ? this._time * moon.moonRotationSpeed : 0;
    this.setVec3(ShaderUniformsEnum.U_MOON_DIRECTION, direction);
    // In a sky of plain colours that has a day, the moon takes some of the light's colour.
    const color = this._followsSunBehaviour ? Color.lerp(moon.moonColor, this.sun.sunColor, 0.4) : moon.moonColor;
    this.setVec4(ShaderUniformsEnum.U_MOON_COLOR, color.toVec4());
    this.setFloat(ShaderUniformsEnum.U_MOON_SIZE, moon.moonSize);
    this.setFloat(ShaderUniformsEnum.U_MOON_FALLOFF, moon.moonFalloff);
    this.setFloat(ShaderUniformsEnum.U_MOON_PHASE, moon.moonPhase);
    this.setVec3(ShaderUniformsEnum.U_MOON_LIGHT, SkyMotion.moonLight(direction, moon.moonPhase));
    this.setVec2(ShaderUniformsEnum.U_MOON_SPIN, [Math.sin(turn), Math.cos(turn)]);
    this.setFloat(ShaderUniformsEnum.U_MOON_EARTHSHINE, moon.moonEarthshine);
    this.setFloat(ShaderUniformsEnum.U_MOON_TERMINATOR_SOFTNESS, moon.moonTerminatorSoftness);
    if (this.material.atmosphere) this.loadLitMoon(direction, sun);
  }

  /**
   * Loads cloud-related uniforms into the shader, differentiating between atmospheric and plain sky modes.
   * @param sunDirection - The normalized sun direction vector.
   */
  private loadClouds(sunDirection: vec3): void {
    const { clouds } = this, { r, g, b } = this.sun.sunColor, weather = clouds.wheatherCondition;
    if (this.material.atmosphere) return this.loadCloudLayers(sunDirection);
    const colors = CloudColoring.plain(this.horizon, [r, g, b], weather);
    this.setVec3(ShaderUniformsEnum.U_CLOUD_LIGHT, colors.light);
    this.setVec3(ShaderUniformsEnum.U_CLOUD_SHADE, colors.shade);
    this.setVec3(ShaderUniformsEnum.U_CLOUD_OFFSET, SkyMotion.cloudOffset(this._time, clouds.cloudSpeed, clouds.windDirection, clouds.cloudSeed));
    this.setInt(ShaderUniformsEnum.U_CLOUD_OCTAVES, SkyMotion.cloudOctaves(clouds.cloudRepetition));
    this.setFloat(ShaderUniformsEnum.U_CLOUD_TILING, clouds.cloudTiling);
    this.setFloat(ShaderUniformsEnum.U_WHEATHER_CONDITION, clouds.wheatherCondition);
    this.setFloat(ShaderUniformsEnum.U_CLOUD_SPARSITY, clouds.cloudSparsity);
  }

  /**
   * Loads cloud-related uniforms for atmospheric rendering, including cloud map and dome data.
   * @param sun - The normalized sun direction vector.
   */
  private loadCloudLayers(sun: vec3): void {
    const { clouds: c } = this, weather = c.wheatherCondition;
    const source = this.cloudSource(sun);
    const { light, shade } = CloudColoring.lit(this.horizon, source.light, weather);
    this.setVec3(ShaderUniformsEnum.U_CLOUD_SUN, source.towards as vec3);
    CloudMap.bind(this.gl);
    this.setInt(ShaderUniformsEnum.U_CLOUD_MAP, CLOUD_MAP_UNIT);
    this.setVec3(ShaderUniformsEnum.U_CLOUD_LIGHT, light);
    this.setVec3(ShaderUniformsEnum.U_CLOUD_SHADE, shade);
    this.setVec4(ShaderUniformsEnum.U_CLOUD_SHAPE, this.cloudShape);
    const place = this.cloudPlace(Camera.mainCamera?.transform.worldPosition ?? [0, 0, 0]);
    this.setVec4(ShaderUniformsEnum.U_CLOUD_MOVE, place);
    this.setFloat(ShaderUniformsEnum.U_CIRRUS, c.cirrus);
    if (this.defines.includes('CLOUD_VOLUME')) return this.loadCloudDome(place);
    // What is only seen in reflections needs less.
    this.setInt(ShaderUniformsEnum.U_CLOUD_STEPS, this.withoutSunDisc ? 1 : 4);
  }

  /**
   * Loads cloud dome uniforms if volumetric clouds are active.
   * @param place - The calculated cloud placement coordinates.
   */
  private loadCloudDome(place: [number, number, number, number]): void {
    const dome = this._cloudDome;
    if (!dome?.ready) return;
    const { moved, shown } = dome.view(place);
    dome.bind();
    this.setInt(ShaderUniformsEnum.U_CLOUD_DOME, CLOUD_DOME_UNIT);
    this.setVec4(ShaderUniformsEnum.U_CLOUD_DOME_MOVED, moved);
    this.setVec3(ShaderUniformsEnum.U_CLOUD_DOME_SHOWN, shown);
  }

  /**
   * Loads star-related uniforms into the shader.
   * @param sunHeight - The vertical height of the sun, used for fading stars.
   */
  private loadStars(sunHeight: number): void {
    const { stars } = this;
    this.setFloat(ShaderUniformsEnum.U_STAR_FADE, SkyMotion.starFade(sunHeight));
    this.setMat3(ShaderUniformsEnum.U_STAR_ROTATION, SkyMotion.starRotation(this._time, stars.starSpeed));
    this.setFloat(ShaderUniformsEnum.U_STAR_INTENSITY, stars.starIntensity);
    this.setFloat(ShaderUniformsEnum.U_STAR_SCALE, stars.starScale);
    this.setFloat(ShaderUniformsEnum.U_STAR_SPARSITY, stars.starSparsity);
    this.setFloat(ShaderUniformsEnum.U_STAR_TIME, this._time % 1000);
    this.setVec2(ShaderUniformsEnum.U_STAR_LOOK, [stars.twinkle, stars.milkyWay]);
  }


  /**
    Binds a cubemap texture to a uniform in the shader.
   * @override
   * @param {string} name - The name of the uniform.
   * @param {CubemapTexture} texture - The cubemap texture object.
   * @param {number} textureIndex - The texture unit index to bind to.
   * @returns {void}
   */
  public override setTexture(name: string, texture: CubemapTexture, textureIndex: number): void {
    const location = this.programState.uniform(name);
    if (location) {
      this.gl.activeTexture(this.gl.TEXTURE0 + textureIndex);
      texture.bind();
      this.gl.uniform1i(location, textureIndex);
    }
  }

  /**
   * Releases all associated resources (atmosphere textures, panorama, etc.).
   */
  public override destroy(): void {
    this._atmosphereTexture?.dispose();
    this._panorama?.dispose();
    this._cloudShadow?.dispose();
    this._cloudDome?.dispose();
    super.destroy();
  }

  /**
   * Releases resources associated with the shader, specifically unbinding the main texture.
   */
  override release(): void {
    this.material.mainTex?.unBind();
  }


}