import { mat4, vec3 } from 'gl-matrix';
import { Camera } from '../entities/camera';
import { CubeViews } from './cube-views';

/** The camera that photographs one face of a cubemap. */
export class FaceCamera extends Camera {
  private view = mat4.create();
  private projection = mat4.create();

  /** Puts it at `eye`, looking at a face, seeing as far as `range` (m). */
  aim(face: number, eye: vec3, range: number): void {
    this.transform.setLocalPosition(eye[0], eye[1], eye[2]);
    this.transform.updateMatrices();
    this.fieldOfView = 90;
    this.nearPlane = 0.05;
    this.farPlane = range;
    this.view = CubeViews.view(face, eye);
    this.projection = CubeViews.projection(this.nearPlane, range);
  }

  override get viewMatrix(): mat4 {
    return this.view ?? super.viewMatrix;
  }

  override get projectionMatrix(): mat4 {
    return this.projection ?? super.projectionMatrix;
  }
}
