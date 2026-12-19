import { vec3 } from 'gl-matrix';
import { EntityBehaviour } from './entity-behaviour';
import { SkyboxRenderer } from './renderer/skybox-renderer';
import { DirectionalLight } from '../entities/lights/directional-light';
import { NumberRange } from '../core/range';
import { Color } from '../core/color';
import { SceneEntity } from '../entities/entity';
import { EntityType } from '../enums/entity-type.enum';
import { Vector3 } from '../core/vector';
import { SkyboxShader } from '../shaders/skybox-shader';
import { Light } from '../entities/lights/light';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { SunPath } from '../sky/sun-path';
import { Smooth } from '../core/smooth';

/**
 * Controls the sun's position, color, and the day/night cycle in the scene.
 * This behaviour simulates the sun's movement across the sky based on a time-of-day system,
 * allowing for dynamic lighting changes. It also manages an optional moon simulation for night scenes.
 * This component should be attached to an entity that represents the sun, typically a DirectionalLight.
 * @extends EntityBehaviour
 */
export class SunBehaviour extends EntityBehaviour {
  /**
   * Creates a new instance of SunBehaviour.
   * @returns {SunBehaviour} A new instance of SunBehaviour.
   */
  static override instanciate(): SunBehaviour {
    return new SunBehaviour();
  }

  protected override _className = 'SunBehaviour';
  private _skyboxRenderer: SkyboxRenderer | undefined;
  protected moonLight: DirectionalLight | undefined;

  /** Settings related to the passage of time in the day/night cycle. */
  public dayCycleSettings = {
    /** The speed multiplier for the time of day progression. */
    speed: new NumberRange(0, 0, 100, 1),
    /** The current time of day, from 0 (midnight) to 24 (next midnight). */
    timeOfDay: new NumberRange(11, 0, 24.01, 0.5),
  };
  /** Key time points in the 24-hour day cycle. */
  public hours = {
    sunrise: 6.0, // 6:00 AM
    noon: 12.0, // 12:00 PM
    sunset: 18.5, // 6:30 PM
    night: 20.0, // 8:00 PM
  };

  /** Color palette for the day/night cycle. */
  public lighColor = {
    sunriseColor: new Color(255 / 255, 190 / 255, 120 / 255, 1.0),
    noonColor: new Color(255 / 255, 250 / 255, 245 / 255, 1.0),
    sunsetColor: new Color(255 / 255, 150 / 255, 80 / 255, 1.0),
    nightColor: new Color(30 / 255, 40 / 255, 60 / 255, 1.0),
  };

  /** Color palette for the skybox during the day/night cycle. */
  public dayPhaseColors = {
    sunriseSkyColor: new Color(0.43, 0.47, 0.57, 1.0),
    sunriseHorizonColor: new Color(0.34, 0.35, 0.35, 1.0),
    noonSkyColor: new Color(0.53, 0.81, 0.92, 1.0),
    noonHorizonColor: new Color(0.86, 0.92, 0.98, 1.0),
    sunsetSkyColor: new Color(0.19, 0.21, 0.34, 1.0),
    sunsetHorizonColor: new Color(0.32, 0.29, 0.28, 1.0),
    nightSkyColor: new Color(0.04, 0.06, 0.12, 1.0),
    nightHorizonColor: new Color(0.08, 0.12, 0.2, 1.0),
  };
  /** Settings for the sun's appearance and path. */
  public sun = {
    /** Toggles the visibility and effect of the sun in the skybox. */
    show: true,
    /** In a sky with an atmosphere, the sun's light takes the colour and strength the air leaves it, and not the ones of `lighColor`. */
    colorFromSky: true,
    /** Controls the height of the sun's arc at noon. 0 is on the horizon, 1 is directly overhead. */
    sunHeight: new NumberRange(0.725, 0, 0.9, 0.015),
    /** The size of the sun's disc in the skybox. */
    sunSize: new NumberRange(0.999, 0.8, 1.04, 0.00000001),
    /** The falloff/softness of the sun's glow in the skybox. */
    sunFalloff: new NumberRange(0.01, 0.00001, 0.2, 0.000001),
    /** In a sky with an atmosphere, in place of the two above: how wide the disc is (degrees). The real one is 0.53. */
    size: new NumberRange(2, 0.2, 20, 0.1),
  };

  /** Settings for the moon's appearance and cycle. */
  public moon = {
    /** Toggles the visibility and effect of the moon in the skybox. */
    show: true,
    /** The speed at which the moon's phase changes. */
    phaseSpeed: 0.0005,
    /** The base color of the moon. */
    color: new Color(0.85, 0.9, 0.95, 1.0), // Pale, cool white
    /** The current phase of the moon, from 0 (full moon) through 0.5 (new moon) to 1 (full moon again). */
    phase: new NumberRange(0, 0, 1.01, 0.01),
    /** In a sky with an atmosphere the moon is where its phase puts it: across from the sun when full, beside it when new. Off, it is always across. */
    followsPhase: true,
    /** In a sky with an atmosphere: how wide the disc is (degrees). The real one is 0.52. */
    size: new NumberRange(3, 0.2, 20, 0.1),
    /** Uses a directional light a moon light, if not present it creates one at runtime */
    useDirectionalLight: false,
    /** Brightness of the moon's dark side (from reflected light). */
    earthshine: new NumberRange(0.02, 0, 0.4, 0.001),
    /** Softness of the shadow transition on the moon's surface. */
    terminatorSoftness: new NumberRange(0.5, 0.01, 1, 0.01),
    /** Enables the rotation of the moon's surface texture. */
    enableRotation: true,
    /** The speed at which the moon's surface texture rotates. */
    rotationSpeed: new NumberRange(0.05, 0, 0.5, 0.001),
  };

  /** Settings for shadow appearance during the day/night cycle. */
  public shadows = {
    /** The strength of shadows at night (e.g., from the moon). */
    nightStrength: new NumberRange(0.2, 0, 1, 0.01),
    /** The strength of shadows during the day (e.g., from the sun). */
    dayStrength: new NumberRange(0.75, 0, 1, 0.01),
    /** The duration of the shadow fade-in/out transition in hours (e.g., 0.5 for 30 minutes). */
    fadeDuration: new NumberRange(1.2, 0, 2, 0.1),
  };

  /** Settings for cloud appearance and movement. */
  public clouds = {
    /** Toggles the visibility of clouds in the skybox. */
    show: true,
    /** The speed at which clouds drift across the sky. */
    speed: new NumberRange(0.01, 0.001, 0.5, 0.000001),
    /** The tiling/scale of the cloud noise. Higher values make clouds smaller and more repetitive. */
    tiling: new NumberRange(0.05, 0.0001, 2, 0.000001),

    /** The sparsity of clouds. Higher values make clouds more sparse and scattered. */
    sparsity: new NumberRange(0.01, 0, 1, 0.000001),
    /** The overall weather condition, from clear (0) to stormy (1). */
    weather: new NumberRange(0.4, 0, 1, 0.000001),
    /** Which clouds there are: other ones for each number. */
    seed: new NumberRange(10, 0, 100, 1),
    /** Where the wind takes them (degrees, from +X to +Z). */
    windDirection: new NumberRange(225, 0, 360, 1),
    /** More layers of finer detail. */
    repetition: new NumberRange(1, 0, 10, 1),
    /** In a sky with an atmosphere: how much light the clouds stop. */
    thickness: new NumberRange(1, 0, 3, 0.05),
    /** In a sky with an atmosphere: thin ice clouds, high over the others. */
    cirrus: new NumberRange(0.4, 0, 1, 0.01),
    /** In a sky with an atmosphere: how dark their shadow on the scene is. 0 for none. */
    shadows: new NumberRange(0.8, 0, 1, 0.01),
  };

  /** Settings for starfield appearance. */
  public stars = {
    show: true,
    /** The overall brightness of the stars. */
    intensity: new NumberRange(3.0, 0, 20, 0.1),
    /** Size/frequency of star cells. Higher values result in smaller, more numerous stars. */
    scale: new NumberRange(200.0, 10, 500, 1),
    /** The density of stars. Higher values mean fewer stars are visible. */
    sparsity: new NumberRange(34.0, 10, 100, 1),
    /** The rotational speed of the starfield. */
    speed: new NumberRange(0.0004, 0, 0.02, 0.0001),
    /** In a sky with an atmosphere: how much they twinkle. */
    twinkle: new NumberRange(0.6, 0, 1, 0.01),
    /** In a sky with an atmosphere: how much of the Milky Way shows. */
    milkyWay: new NumberRange(1, 0, 4, 0.05),
  };

  /**
   * Initializes the SunBehaviour. Finds necessary scene components like SkyboxRenderer.
   * @returns {boolean} True if initialization was successful, false otherwise.
   */
  override initialize(): boolean {
    if (!this.parent?.scene) return false;
    this._serializationIgnoreKeys.push('moonLight');
    this._skyboxRenderer = this.parent.getBehaviour(SkyboxRenderer);

    if (!this._skyboxRenderer) {
      this._skyboxRenderer = this.parent.scene?.objects
        .find((o: SceneEntity) => o.getBehaviour(SkyboxRenderer))
        ?.getBehaviour(SkyboxRenderer);
    }

    this.update(0);
    return super.initialize();
  }

  /**
   * Updates the behaviour every frame. Handles time progression, light positioning, and color updates.
   * @param elapsed The time elapsed since the last frame in seconds.
   */
  public override update(elapsed: number): void {
    if (!this.parent?.scene) return;

    super.update(elapsed);
    this.updateTime(elapsed);

    const light = this.parent.scene.lights.find(
      (o) => o.entityType === EntityType.LIGHT_DIRECTIONAL,
    ) as DirectionalLight;

    if (!light) {
      return;
    }
    this.updateOrCreateMoonLinght();
    this.updateSunPosition(light, this.moonLight);
    this.updateLightColor(light, this.moonLight);
  }

  /**
   * Creates a new DirectionalLight instance for the moon if it doesn't exist.
   * @param moonLight The existing or newly created DirectionalLight instance.
   * @returns {DirectionalLight} The cached or newly created moon light.
   */
  private creaMoonLight(moonLight: DirectionalLight) {
    moonLight = new DirectionalLight('MoonLight');
    moonLight.tag = 'MoonLight';
    moonLight.transform.setParent(this.transform);
    this.parent.scene.addEntity(moonLight);
    this.moonLight = moonLight; // Cache for next frame
    return moonLight;
  }

  /**
   * Ensures the moon light exists in the scene and manages its active state based on configuration.
   */
  updateOrCreateMoonLinght() {
    this.moonLight =
      this.moonLight ||
      (this.parent.scene.lights.find(
        (o) => o.tag === 'MoonLight',
      ) as DirectionalLight);

    // Manage moon light's existence and state based on editor settings.
    if (this.moon.useDirectionalLight) {
      if (!this.parent.scene.isRunning) return;
      if (!this.moonLight) {
        this.moonLight = this.creaMoonLight(this.moonLight); // Cache for next frame
      }
      // Ensure the light is active and has the correct color when enabled.
      this.moonLight.active = true;
      this.moonLight.color = this.lighColor.nightColor;
    } else if (this.moonLight) {
      // If the option is disabled, ensure the light is inactive.
      this.moonLight.active = false;
    }
  }

  /**
   * Updates the time of day and moon phase based on the elapsed time.
   * The time of day loops between 0 and 24, and the moon phase loops between 0 and 1.
   * @param elapsed The time in seconds since the last frame.
   */
  private updateTime(elapsed: number): void {
    if (this.parent?.scene?.isRunning) {
      this.dayCycleSettings.timeOfDay.value +=
        elapsed * this.dayCycleSettings.speed.value * 0.01;

      if (this.dayCycleSettings.timeOfDay.value >= 24.0) {
        this.dayCycleSettings.timeOfDay.value -= 24.0;
      }
      if (this.dayCycleSettings.timeOfDay.value < 0.0) {
        this.dayCycleSettings.timeOfDay.value += 24.0;
      }
    }

    if (this.moon.show) {
      this.moon.phase.value += elapsed * this.moon.phaseSpeed * 0.01;
      if (this.moon.phase.value > 1.0) {
        this.moon.phase.value -= 1.0;
      }
      if (this.moon.phase.value < 0.0) {
        this.moon.phase.value += 1.0;
      }
    }
  }

  /**
   * Calculates and sets the sun's position in the sky.
   * The sun follows a tilted arc path, simulating its daily journey.
   * The height and tilt of the arc can be configured.
   * @param light The main directional light entity.
   * @param moonLight The moon directional light entity.
   */
  private updateSunPosition(
    light: DirectionalLight | undefined,
    moonLight: DirectionalLight | undefined,
  ): void {
    if (!light) return;
    const [x, y, z] = SunPath.sun(this.dayCycleSettings.timeOfDay.value, this.sun.sunHeight.value);
    light.transform.setWorldPosition(x, y, z);
    light.transform.lookAt(new Vector3(0, 0, 0));

    if (moonLight) {
      const [mx, my, mz] = this.moonPlace();
      moonLight.transform.setWorldPosition(mx, my, mz);
      moonLight.transform.lookAt(new Vector3(0, 0, 0));
    }
  }

  /** Towards the moon. */
  private moonPlace(): vec3 {
    const shader = this._skyboxRenderer?.shader, real = this.moon.followsPhase && shader instanceof SkyboxShader && shader.material?.atmosphere;
    return SunPath.moon(this.dayCycleSettings.timeOfDay.value, this.sun.sunHeight.value, real ? this.moon.phase.value : 0);
  }

  /**
   * Determines the correct color transition and progress (delta) based on the current time of day.
   * @returns {{fromLightColor: Color, toLightColor: Color, fromSkyColor: Color, toSkyColor: Color, fromHorizonColor: Color, toHorizonColor: Color, delta: number}} An object containing the starting color, ending color, and the interpolation factor (delta).
   */
  private getInterpolationData(): {
    fromLightColor: Color;
    toLightColor: Color;
    fromSkyColor: Color;
    toSkyColor: Color;
    fromHorizonColor: Color;
    toHorizonColor: Color;
    delta: number;
  } {
    const time = this.dayCycleSettings.timeOfDay.value;
    const { sunrise, noon, sunset, night } = this.hours;
    const { sunriseColor, noonColor, sunsetColor, nightColor } = this.lighColor;
    const {
      sunriseSkyColor,
      sunriseHorizonColor,
      noonSkyColor,
      noonHorizonColor,
      sunsetSkyColor,
      sunsetHorizonColor,
      nightSkyColor,
      nightHorizonColor,
    } = this.dayPhaseColors;

    if (time >= sunrise && time < noon) {
      // Sunrise to Noon
      return {
        fromLightColor: sunriseColor,
        toLightColor: noonColor,
        fromSkyColor: sunriseSkyColor,
        toSkyColor: noonSkyColor,
        fromHorizonColor: sunriseHorizonColor,
        toHorizonColor: noonHorizonColor,
        delta: (time - sunrise) / (noon - sunrise),
      };
    } else if (time >= noon && time < sunset) {
      // Noon to Sunset
      return {
        fromLightColor: noonColor,
        toLightColor: sunsetColor,
        fromSkyColor: noonSkyColor,
        toSkyColor: sunsetSkyColor,
        fromHorizonColor: noonHorizonColor,
        toHorizonColor: sunsetHorizonColor,
        delta: (time - noon) / (sunset - noon),
      };
    } else if (time >= sunset && time < night) {
      // Sunset to Night
      return {
        fromLightColor: sunsetColor,
        toLightColor: nightColor,
        fromSkyColor: sunsetSkyColor,
        toSkyColor: nightSkyColor,
        fromHorizonColor: sunsetHorizonColor,
        toHorizonColor: nightHorizonColor,
        delta: (time - sunset) / (night - sunset),
      };
    } else {
      // Night to Sunrise (crosses midnight)
      const nightDuration = 24 - night + sunrise;
      const elapsedNight = time >= night ? time - night : 24 - night + time;
      return {
        fromLightColor: nightColor,
        toLightColor: sunriseColor,
        fromSkyColor: nightSkyColor,
        toSkyColor: sunriseSkyColor,
        fromHorizonColor: nightHorizonColor,
        toHorizonColor: sunriseHorizonColor,
        delta: elapsedNight / nightDuration,
      };
    }
  }

  /**
   * Updates the main directional light's color and scene properties based on the time of day.
   * @param light The main directional light.
   * @param moonLight The moon directional light.
   */
  private updateLightColor(
    light: DirectionalLight | undefined,
    moonLight: DirectionalLight | undefined,
  ): void {
    if (!light) return;

    const time = this.dayCycleSettings.timeOfDay.value;
    const { sunrise, sunset, night } = this.hours;

    const {
      fromLightColor,
      toLightColor,
      fromSkyColor,
      toSkyColor,
      fromHorizonColor,
      toHorizonColor,
      delta,
    } = this.getInterpolationData();
    const clampedDelta = Math.max(0, Math.min(1, delta));

    // Set the light's RGB color by interpolating.
    light.color = Color.lerp(fromLightColor, toLightColor, clampedDelta);

    const fadeDuration = 0.5; // 30 minutes for fade in/out
    const nightAlpha = 0.1; // what is left of it at night
    let sunAlpha = 1.0;

    // Fade out before sunset
    if (time >= sunset - fadeDuration && time <= sunset) {
      const fadeProgress = (time - (sunset - fadeDuration)) / fadeDuration;
      sunAlpha = 1.0 - (1.0 - nightAlpha) * Smooth.step(0, 1, fadeProgress);
    }
    // Fade in before sunrise
    else if (time >= sunrise - fadeDuration && time <= sunrise) {
      const fadeProgress = (time - (sunrise - fadeDuration)) / fadeDuration;
      sunAlpha = nightAlpha + (1.0 - nightAlpha) * Smooth.step(0, 1, fadeProgress);
    }
    // Sun is down
    else if (time > sunset || time < sunrise - fadeDuration) {
      sunAlpha = nightAlpha;
    }

    if (moonLight) {
      // Two-light setup: Sun and Moon are separate lights.
      // Control their strengths (alpha) independently based on time of day.

      moonLight.color = this.lighColor.nightColor.clone();
      const transitionDelta = Smooth.step(0, 1, clampedDelta);

      if (time >= sunrise && time < sunset) {
        // Daytime: Sun is controlled by sunAlpha, moon is off.
        light.color.a = sunAlpha;
        moonLight.color.a = 0.05;
      } else if (time >= sunset && time < night) {
        // Sunset to Night: Fade out sun, fade in moon.
        light.color.a = sunAlpha;
        moonLight.color.a = Math.max(0.05, transitionDelta * this.lighColor.nightColor.a);
      } else {
        // Night to Sunrise: Fade in sun, fade out moon.
        light.color.a = sunAlpha;
        moonLight.color.a = Math.max(0.05, (1.0 - transitionDelta) * this.lighColor.nightColor.a);
      }
    } else {
      // If there's no moon light, just apply the sun alpha
      light.color.a = sunAlpha;
    }

    // The sun's own shadow fades with the time of day.
    light.shadowStrength = this._calculateShadowStrength(
      time,
      this.shadows.dayStrength.value,
    );
    this.updateSceneColors(light.color);

    if (time > this.hours.night - 0.5 && time < this.hours.night) {
      // ex if time is 15.54 it should show all the light streagth
      // if time is 15.98 it should almost fade with 0.0.0.1
    }
    // For skybox visuals, we switch between sun and moon at the actual sunset/sunrise times.
    const isSunDown = time < this.hours.sunrise || time > this.hours.sunset;
    // light.invertLightDirection = isSunDown;

    this.updateSkybox(
      light,
      fromSkyColor,
      toSkyColor,
      fromHorizonColor,
      toHorizonColor,
      clampedDelta,
      isSunDown,
    );
  }

  /**
   * Calculates the appropriate shadow strength based on the time of day.
   * @param time The current time of day (0-24).
   * @param maxDayStrength The maximum shadow strength during the day.
   * @returns {number} The calculated shadow strength (0-1).
   */
  private _calculateShadowStrength(
    time: number,
    maxDayStrength: number,
  ): number {
    let shadowStrength = 0.0;
    const dayStrength = maxDayStrength;
    const nightStrength = this.shadows.nightStrength.value;
    const fadeDuration = this.shadows.fadeDuration.value;

    const sunsetFadeStart = this.hours.sunset - fadeDuration;
    const nightFadeEnd = this.hours.sunset + fadeDuration;
    const sunriseFadeStart = this.hours.sunrise - fadeDuration;
    const sunriseFadeEnd = this.hours.sunrise + fadeDuration;

    if (time >= sunriseFadeEnd && time < sunsetFadeStart) {
      // Full day
      shadowStrength = dayStrength;
    } else if (time >= sunsetFadeStart && time < this.hours.sunset) {
      // Fading out day shadow
      const progress =
        (time - sunsetFadeStart) / (this.hours.sunset - sunsetFadeStart);
      shadowStrength = (1 - Smooth.step(0, 1, progress)) * dayStrength;
    } else if (time >= this.hours.sunset && time < nightFadeEnd) {
      // Fading in night shadow
      const progress =
        (time - this.hours.sunset) / (nightFadeEnd - this.hours.sunset);
      shadowStrength = Smooth.step(0, 1, progress) * nightStrength;
    } else if (time >= sunriseFadeStart && time < this.hours.sunrise) {
      // Fading out night shadow
      const progress =
        (time - sunriseFadeStart) / (this.hours.sunrise - sunriseFadeStart);
      shadowStrength = (1 - Smooth.step(0, 1, progress)) * nightStrength;
    } else if (time >= this.hours.sunrise && time < sunriseFadeEnd) {
      // Fading in day shadow
      const progress =
        (time - this.hours.sunrise) / (sunriseFadeEnd - this.hours.sunrise);
      shadowStrength = Smooth.step(0, 1, progress) * dayStrength;
    } else {
      // Full night
      shadowStrength = nightStrength;
    }
    return Math.max(0, shadowStrength);
  }
  /**
   * Updates the scene's ambient colors (background and fog) to match the light color.
   * @param color The color to apply to the scene.
   */
  private updateSceneColors(color: Color): void {
    const scene = this.parent.scene;
    if (scene) {
      scene.clearColor = color;
      scene.sceneFog.color = color;
    }
  }

  /**
   * Finds the SkyboxRenderer in the scene and triggers an update of its shader variables.
   * @param light The main directional light of the scene.
   */
  private updateSkybox(
    light: DirectionalLight | undefined,
    fromSkyColor: Color,
    toSkyColor: Color,
    fromHorizonColor: Color,
    toHorizonColor: Color,
    delta: number,
    isSunDown: boolean,
  ): void {
    const scene = this.parent.scene;
    if (!scene || !light) {
      return;
    }

    if (!this._skyboxRenderer) {
      this._skyboxRenderer = scene.objects
        .find((o: SceneEntity) => o.getBehaviour(SkyboxRenderer))
        ?.getBehaviour(SkyboxRenderer);
    }

    if (this._skyboxRenderer?.shader instanceof SkyboxShader) {
      this._updateSkyboxShaderVariables(
        this._skyboxRenderer,
        light,
        fromSkyColor,
        toSkyColor,
        fromHorizonColor,
        toHorizonColor,
        delta,
        isSunDown,
      );
    }
  }

  /**
   * Passes calculated sun and moon data to the Skybox shader as uniforms.
   * @param skyboxRenderer The renderer containing the skybox shader.
   * @param light The main directional light.
   */
  private _updateSkyboxShaderVariables(
    skyboxRenderer: SkyboxRenderer,
    light: Light,
    fromSkyColor: Color,
    toSkyColor: Color,
    fromHorizonColor: Color,
    toHorizonColor: Color,
    delta: number,
    isSunDown: boolean,
  ): void {
    const shader = skyboxRenderer.shader as SkyboxShader;
    const { atmosphere } = shader.material;
    shader.followsSunBehaviour = true;
    if (!atmosphere) {
      shader.material.color = Color.lerp(fromSkyColor, toSkyColor, delta);
      shader.material.horizonColor = Color.lerp(
        fromHorizonColor,
        toHorizonColor,
        delta,
      );
      this.parent.scene.sceneFog.color = shader.material.horizonColor;
    }

    shader.sun.useSun = this.sun.show;
    shader.moon.useMoon = this.moon.show;
    shader.sun.sunSize = this.sun.sunSize.value;
    shader.sun.sunFalloff = this.sun.sunFalloff.value;
    shader.sun.size = this.sun.size.value;

    const normalizedDir = vec3.normalize(
      vec3.create(),
      this.transform.worldPosition,
    );
    shader.sun.sunDirection.set(
      normalizedDir[0],
      normalizedDir[1],
      normalizedDir[2],
    );
    shader.sun.sunColor = light.color;
    if (atmosphere) {
      const { color, horizon } = shader.placeSun(normalizedDir);
      this.parent.scene.sceneFog.color = horizon;
      if (this.sun.colorFromSky) light.color = color;
    }

    if (this.moon.show) {
      const [x, y, z] = this.moonPlace();
      shader.moon.moonDirection.set(x, y, z);
      shader.moon.litBySun = this.moon.followsPhase;
      shader.moon.size = this.moon.size.value;
      shader.moon.moonPhase = this.moon.phase.value;
      shader.moon.moonColor = atmosphere ? this.moon.color : Color.lerp(this.moon.color, light.color, 0.4);
      shader.moon.moonEarthshine = this.moon.earthshine.value;
      shader.moon.moonTerminatorSoftness = this.moon.terminatorSoftness.value;
      shader.moon.moonEnableRotation = this.moon.enableRotation ? 1 : 0;
      shader.moon.moonRotationSpeed = this.moon.rotationSpeed.value;
    }

    shader.clouds.useClouds = this.clouds.show;
    if (this.clouds.show) {
      shader.clouds.cloudSpeed = this.clouds.speed.value;
      shader.clouds.cloudSeed = this.clouds.seed.value;
      shader.clouds.windDirection = this.clouds.windDirection.value;
      shader.clouds.cloudTiling = this.clouds.tiling.value;
      shader.clouds.cloudSparsity = this.clouds.sparsity.value;
      shader.clouds.cloudRepetition = this.clouds.repetition.value;
      shader.clouds.wheatherCondition = this.clouds.weather.value;
      shader.clouds.thickness = this.clouds.thickness.value;
      shader.clouds.cirrus = this.clouds.cirrus.value;
      shader.clouds.shadows = this.clouds.shadows.value;
    }
    shader.stars.useStars = this.stars.show;
    if (this.stars.show) {
      shader.stars.starIntensity = this.stars.intensity.value;
      shader.stars.starScale = this.stars.scale.value;
      shader.stars.starSparsity = this.stars.sparsity.value;
      shader.stars.starSpeed = this.stars.speed.value;
      shader.stars.twinkle = this.stars.twinkle.value;
      shader.stars.milkyWay = this.stars.milkyWay.value;
    }
  }

  /**
   * Serializes the object into a JSON structure.
   * @returns {JsonSerializedData} The serialized data.
   */
  public override toJsonObject(): JsonSerializedData {
    return this.serializeAutomatically();
  }

  /**
   * Deserializes the object from a JSON structure.
   * @param jsonObject The JSON data to load from.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
  }
}