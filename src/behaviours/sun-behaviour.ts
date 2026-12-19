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

  constructor() {
    super();
    // They are of the scene, which saves them.
    this._serializationIgnoreKeys.push('_skyboxRenderer', 'moonLight');
  }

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
  /** Where the sun goes, and the light it gives. How it looks is the sky's (`SkyboxShader.sun`). */
  public sun = {
    /** With an atmosphere: the sun's light has the colour and strength the air leaves it, in place of `lighColor`. */
    colorFromSky: true,
    /** The sine of its height at noon. */
    sunHeight: new NumberRange(0.725, 0, 0.9, 0.015),
  };

  /** Where the moon goes, and the light it gives. How it looks, its phase too, is the sky's (`SkyboxShader.moon`). */
  public moon = {
    /** How fast its phase changes while the game runs. */
    phaseSpeed: 0.0005,
    /** With an atmosphere: across from the sun when it is full and beside it when new. Off: always across from it. */
    followsPhase: true,
    /** A second directional light at night, from where the moon is. */
    useDirectionalLight: false,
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

  /**
   * Initializes the SunBehaviour. Finds necessary scene components like SkyboxRenderer.
   * @returns {boolean} True if initialization was successful, false otherwise.
   */
  override initialize(): boolean {
    if (!this.parent?.scene) return false;
    this.update(0);
    return super.initialize();
  }

  /** The scene's sky, that this moves the sun and the moon of. */
  private get skyShader(): SkyboxShader | undefined {
    this._skyboxRenderer ??= this.parent.getBehaviour(SkyboxRenderer) ?? this.parent.scene?.objects
      .find((o: SceneEntity) => o.getBehaviour(SkyboxRenderer))
      ?.getBehaviour(SkyboxRenderer);
    const shader = this._skyboxRenderer?.shader;
    return shader instanceof SkyboxShader ? shader : undefined;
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
      const moon = this.skyShader?.moon;
      if (moon) moon.moonPhase = (((moon.moonPhase + elapsed * this.moon.phaseSpeed * 0.01) % 1) + 1) % 1;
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
    const sky = this.skyShader, phase = this.moon.followsPhase && sky?.material?.atmosphere ? sky.moon.moonPhase : 0;
    return SunPath.moon(this.dayCycleSettings.timeOfDay.value, this.sun.sunHeight.value, phase);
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

    const shader = this.skyShader;
    if (shader) {
      this._updateSkyboxShaderVariables(
        shader,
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
   * @param shader The sky's shader.
   * @param light The main directional light.
   */
  private _updateSkyboxShaderVariables(
    shader: SkyboxShader,
    light: Light,
    fromSkyColor: Color,
    toSkyColor: Color,
    fromHorizonColor: Color,
    toHorizonColor: Color,
    delta: number,
    isSunDown: boolean,
  ): void {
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

    const [x, y, z] = this.moonPlace();
    shader.moon.moonDirection.set(x, y, z);
    shader.moon.litBySun = this.moon.followsPhase;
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