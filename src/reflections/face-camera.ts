import { mat4, vec3 } from 'gl-matrix';
import { Camera } from '../entities/camera';
import { CubeViews } from './cube-views';

/**
 * The camera that photographs one face of a cubemap.
 * Extends Camera to provide specific view and projection matrices tailored for cubemap face rendering.
 */
export class FaceCamera extends Camera {
  private view = mat4.create();
  private projection = mat4.create();

  /**
   * Puts the camera at a specified position, oriented to look at a specific face of the cubemap.
   * @param face The index of the face to look at (e.g., 0 for +X, 1 for -X, etc.).
   * @param eye The world coordinates of the camera's position.
   * @param range The maximum distance (far plane) for the camera view.
   */
  aim(face: number, eye: vec3, range: number): void {
    this.transform.setLocalPosition(eye[0], eye[1], eye[2]);
    this.transform.updateMatrices();
    this.fieldOfView = 90;
    this.nearPlane = 0.05;
    this.farPlane = range;
    this.view = CubeViews.view(face, eye);
    this.projection = CubeViews.projection(this.nearPlane, range);
  }

  /**
   * @returns The view matrix specific to this face camera, or the parent's view matrix if not set.
   */
  override get viewMatrix(): mat4 {
    return this.view ?? super.viewMatrix;
  }

  /**
   * @returns The projection matrix specific to this face camera, or the parent's projection matrix if not set.
   */
  override get projectionMatrix(): mat4 {
    return this.projection ?? super.projectionMatrix;
  }
}