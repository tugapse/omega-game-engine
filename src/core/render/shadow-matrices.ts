import { mat4, vec3 } from 'gl-matrix';
import { PointLight } from '../../entities/lights/point-light';
import { SpotLight } from '../../entities/lights/spot-light';
import { POINT_FACE_FOV_DEGREES, CUBE_FACES } from './shadows';

/** The sun's shadow map follows the camera in steps of this fraction of its width. */
const SHADOW_STEPS = 32;

/** The views the lights draw their shadows from. */
export class ShadowMatrices {
  /**
   * Orthographic light matrix centred on the camera, `distance` units each way,
   * snapped to whole texels so shadow edges don't shimmer as the camera moves.
   * @param direction The direction vector of the light.
   * @param eye The camera position.
   * @param distance The half-size of the orthographic box.
   * @param tileSize The size of the atlas tile in pixels.
   * @returns The calculated orthographic projection matrix.
   */
  static directional(direction: vec3, eye: vec3, distance: number, tileSize: number): mat4 {
    const dir = vec3.normalize(vec3.create(), direction);
    const up = Math.abs(dir[1]) > 0.999 ? vec3.fromValues(0, 0, 1) : vec3.fromValues(0, 1, 0);
    // Around the world's origin first: the turn is then the same wherever the
    // camera is, to the last bit, which the cached views are compared by.
    const view = mat4.lookAt(mat4.create(), vec3.scale(vec3.create(), dir, -distance), [0, 0, 0], up);
    const proj = mat4.ortho(mat4.create(), -distance, distance, -distance, distance, 0.1, ShadowMatrices.directionalDepthRange(distance));
    const m = mat4.multiply(mat4.create(), proj, view);

    // Then moved to the camera, in steps of whole texels across the light (so
    // edges do not shimmer) and as big along it: between steps nothing changes.
    const step = (2 / tileSize) * Math.max(Math.round(tileSize / SHADOW_STEPS), 1);
    const base = [m[12], m[13], m[14]];
    for (let i = 0; i < 3; i++) {
      const toEye = m[i] * eye[0] + m[i + 4] * eye[1] + m[i + 8] * eye[2];
      m[12 + i] = base[i] - Math.round(toEye / step) * step;
    }
    return m;
  }

  /**
   * Far plane of the directional light's box: the light sits `distance` behind the camera.
   * @param distance The half-size of the orthographic box.
   * @returns The far clipping plane distance.
   */
  static directionalDepthRange(distance: number): number {
    return distance * 3;
  }

  /**
   * Field of view (radians) of the spot light's shadow view: its outer cone plus a margin.
   * @param light The spot light instance.
   * @returns The effective FOV in radians.
   */
  static spotFov(light: SpotLight): number {
    return Math.min(170, light.coneAngles.outer * 2 + 2) * (Math.PI / 180);
  }

  /**
   * Perspective matrix from the spot light, covering its outer cone out to its range.
   * @param light The spot light instance.
   * @returns The combined projection and view matrix.
   */
  static spot(light: SpotLight): mat4 {
    const position = light.transform.worldPosition;
    const dir = vec3.normalize(vec3.create(), light.toLightDirection);
    const up = Math.abs(dir[1]) > 0.999 ? vec3.fromValues(0, 0, 1) : vec3.fromValues(0, 1, 0);
    const target = vec3.add(vec3.create(), position, dir);
    const proj = mat4.perspective(mat4.create(), ShadowMatrices.spotFov(light), 1, 0.05, Math.max(0.1, light.range));
    return mat4.multiply(mat4.create(), proj, mat4.lookAt(mat4.create(), position, target, up));
  }

  /**
   * The face the shader samples for a direction from the light (same rule as light.frag).
   * @param v The normalized direction vector from the light source.
   * @returns The index corresponding to the cube face.
   */
  static cubeFaceFor(v: vec3): number {
    const [ax, ay, az] = [Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2])];
    if (ax >= ay && ax >= az) return v[0] > 0 ? 0 : 1;
    if (ay >= az) return v[1] > 0 ? 2 : 3;
    return v[2] > 0 ? 4 : 5;
  }

  /**
   * Six perspective matrices from the point light, one per cube face.
   * @param light The point light instance.
   * @returns An array of six view matrices.
   */
  static point(light: PointLight): mat4[] {
    const position = light.transform.worldPosition;
    const proj = mat4.perspective(mat4.create(), POINT_FACE_FOV_DEGREES * (Math.PI / 180), 1, 0.05, Math.max(0.1, light.range));
    return CUBE_FACES.map(({ dir, up }) => {
      const target = vec3.add(vec3.create(), position, dir);
      return mat4.multiply(mat4.create(), proj, mat4.lookAt(mat4.create(), position, target, up));
    });
  }
}
