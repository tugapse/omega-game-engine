import { vec3 } from 'gl-matrix';
import { Mouse } from '../core/input';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { EntityBehaviour } from './entity-behaviour';

const HALF_PI = Math.PI / 2;

/**
 * Orbit / turntable camera controller around a target point.
 * Supports left-drag orbit, right/middle-drag pan, scroll-wheel zoom,
 * smooth damping, optional auto-rotation, and bounding-box auto-framing.
 * @extends EntityBehaviour
 */
export class CameraOrbitBehaviour extends EntityBehaviour {
  static override instanciate(): CameraOrbitBehaviour {
    return new CameraOrbitBehaviour();
  }

  /** World-space point the camera orbits around. */
  public target: vec3 = vec3.fromValues(0, 0, 0);
  /** Current distance from the target. */
  public distance = 4;
  /** Minimum allowed orbit distance. */
  public minDistance = 0.2;
  /** Maximum allowed orbit distance. */
  public maxDistance = 200;
  /** Horizontal angle around the Y axis, in radians. */
  public yaw = 0;
  /** Vertical elevation angle, in radians. */
  public pitch = 0.25;
  /** Minimum pitch in radians (prevents flipping at the south pole). */
  public minPitch = -HALF_PI + 0.05;
  /** Maximum pitch in radians (prevents flipping at the north pole). */
  public maxPitch = HALF_PI - 0.05;
  /** Radians rotated per pixel of mouse drag. */
  public orbitSpeed = 0.008;
  /** Pan sensitivity, scaled automatically by current distance. */
  public panSpeed = 0.0018;
  /** Exponential zoom factor per wheel delta unit. */
  public zoomSpeed = 0.0015;
  /** Smoothing factor in `(0, 1]` applied each frame (`1` = immediate). */
  public damping = 0.2;
  /** Optional turntable auto-rotation speed in radians per second (`0` = off). */
  public autoRotateSpeed = 0;
  /** Mouse button index for orbiting (default `0` = left button). */
  public orbitButton = 0;
  /** Mouse button index for panning (default `2` = right button; middle button `1` also pans). */
  public panButton = 2;

  private _desiredTarget: vec3 = vec3.fromValues(0, 0, 0);
  private _desiredDistance = 4;
  private _desiredYaw = 0;
  private _desiredPitch = 0.25;

  constructor() {
    super();
    this._className = 'CameraOrbitBehaviour';
    this._serializationIgnoreKeys.push('_desiredTarget', '_desiredDistance', '_desiredYaw', '_desiredPitch');
  }

  override initialize(): boolean {
    vec3.copy(this._desiredTarget, this.target);
    this._desiredDistance = this.clampDistance(this.distance);
    this._desiredYaw = this.yaw;
    this._desiredPitch = this.clampPitch(this.pitch);
    this.distance = this._desiredDistance;
    this.pitch = this._desiredPitch;
    this.applyTransform();
    return super.initialize();
  }

  /**
   * Sets the orbit pivot point.
   * @param x Target X coordinate.
   * @param y Target Y coordinate.
   * @param z Target Z coordinate.
   * @param immediate When true, snaps immediately without damping.
   */
  public setTarget(x: number, y: number, z: number, immediate = false): void {
    vec3.set(this._desiredTarget, x, y, z);
    if (immediate) {
      vec3.set(this.target, x, y, z);
      this.applyTransform();
    }
  }

  /**
   * Sets the spherical orbit angles and distance.
   * @param yaw Horizontal angle in radians.
   * @param pitch Vertical angle in radians.
   * @param distance Distance from target.
   * @param immediate When true, snaps immediately without damping.
   */
  public setOrbit(yaw: number, pitch: number, distance: number, immediate = false): void {
    this._desiredYaw = yaw;
    this._desiredPitch = this.clampPitch(pitch);
    this._desiredDistance = this.clampDistance(distance);
    if (immediate) {
      this.yaw = this._desiredYaw;
      this.pitch = this._desiredPitch;
      this.distance = this._desiredDistance;
      this.applyTransform();
    }
  }

  /**
   * Centers the orbit target on an axis-aligned bounding box and computes a distance
   * so the entire bounds fit cleanly inside the camera's vertical field of view.
   * @param min Minimum corner of the bounding box.
   * @param max Maximum corner of the bounding box.
   * @param fovDegrees Camera vertical field of view in degrees (default 45).
   * @param padding Margin multiplier around the bounding sphere (default 1.35).
   */
  public frameBounds(min: vec3, max: vec3, fovDegrees = 45, padding = 1.35): void {
    const cx = (min[0] + max[0]) * 0.5;
    const cy = (min[1] + max[1]) * 0.5;
    const cz = (min[2] + max[2]) * 0.5;
    const dx = (max[0] - min[0]) * 0.5;
    const dy = (max[1] - min[1]) * 0.5;
    const dz = (max[2] - min[2]) * 0.5;
    const radius = Math.max(Math.hypot(dx, dy, dz), 0.05);
    const halfFov = (Math.max(fovDegrees, 10) * Math.PI) / 360;
    const fitDistance = (radius / Math.sin(halfFov)) * padding;

    this.minDistance = Math.min(this.minDistance, Math.max(radius * 0.25, 0.05));
    this.maxDistance = Math.max(this.maxDistance, fitDistance * 8);
    vec3.set(this._desiredTarget, cx, cy, cz);
    vec3.set(this.target, cx, cy, cz);
    this._desiredDistance = this.clampDistance(fitDistance);
    this.distance = this._desiredDistance;
    this.applyTransform();
  }

  override update(elapsed: number): void {
    const orbiting = !!Mouse.mouseButtonDown[this.orbitButton];
    const panning = !!Mouse.mouseButtonDown[this.panButton] || !!Mouse.mouseButtonDown[1];

    if (orbiting) {
      this._desiredYaw -= Mouse.mouseMovement.x * this.orbitSpeed;
      this._desiredPitch = this.clampPitch(this._desiredPitch + Mouse.mouseMovement.y * this.orbitSpeed);
    } else if (this.autoRotateSpeed !== 0) {
      this._desiredYaw += this.autoRotateSpeed * elapsed;
    }

    if (panning && (Mouse.mouseMovement.x !== 0 || Mouse.mouseMovement.y !== 0)) {
      const scale = this.distance * this.panSpeed;
      const right = this.transform.right;
      const up = this.transform.up;
      // In omega-engine's +Z-forward lookAt basis, transform.right points to screen-left,
      // so adding +mouseMovement.x moves the target left and drags the object right with the cursor.
      vec3.scaleAndAdd(this._desiredTarget, this._desiredTarget, right, Mouse.mouseMovement.x * scale);
      vec3.scaleAndAdd(this._desiredTarget, this._desiredTarget, up, Mouse.mouseMovement.y * scale);
    }

    if (Mouse.wheelY !== 0) {
      const factor = Math.exp(Mouse.wheelY * this.zoomSpeed);
      this._desiredDistance = this.clampDistance(this._desiredDistance * factor);
    }

    const alpha = Math.min(1, Math.max(0.01, this.damping));
    this.yaw += (this._desiredYaw - this.yaw) * alpha;
    this.pitch += (this._desiredPitch - this.pitch) * alpha;
    this.distance += (this._desiredDistance - this.distance) * alpha;
    vec3.lerp(this.target, this.target, this._desiredTarget, alpha);

    this.applyTransform();
  }

  /** Updates the parent entity's transform from the current spherical orbit state. */
  public applyTransform(): void {
    if (!this.parent) return;
    const cosPitch = Math.cos(this.pitch);
    const x = this.target[0] + this.distance * cosPitch * Math.sin(this.yaw);
    const y = this.target[1] + this.distance * Math.sin(this.pitch);
    const z = this.target[2] + this.distance * cosPitch * Math.cos(this.yaw);
    this.transform.setLocalPosition(x, y, z);
    this.transform.lookAt(this.target);
  }

  private clampPitch(value: number): number {
    return Math.max(this.minPitch, Math.min(this.maxPitch, value));
  }

  private clampDistance(value: number): number {
    return Math.max(this.minDistance, Math.min(this.maxDistance, value));
  }

  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      target: [this.target[0], this.target[1], this.target[2]],
      distance: this.distance,
      minDistance: this.minDistance,
      maxDistance: this.maxDistance,
      yaw: this.yaw,
      pitch: this.pitch,
      orbitSpeed: this.orbitSpeed,
      panSpeed: this.panSpeed,
      zoomSpeed: this.zoomSpeed,
      damping: this.damping,
      autoRotateSpeed: this.autoRotateSpeed,
      orbitButton: this.orbitButton,
      panButton: this.panButton,
    };
  }

  override async fromJson(json: JsonSerializedData): Promise<void> {
    await super.fromJson(json);
    if (Array.isArray(json['target']) && json['target'].length === 3) {
      vec3.set(this.target, json['target'][0], json['target'][1], json['target'][2]);
      vec3.copy(this._desiredTarget, this.target);
    }
    this.distance = json['distance'] ?? this.distance;
    this.minDistance = json['minDistance'] ?? this.minDistance;
    this.maxDistance = json['maxDistance'] ?? this.maxDistance;
    this.yaw = json['yaw'] ?? this.yaw;
    this.pitch = json['pitch'] ?? this.pitch;
    this.orbitSpeed = json['orbitSpeed'] ?? this.orbitSpeed;
    this.panSpeed = json['panSpeed'] ?? this.panSpeed;
    this.zoomSpeed = json['zoomSpeed'] ?? this.zoomSpeed;
    this.damping = json['damping'] ?? this.damping;
    this.autoRotateSpeed = json['autoRotateSpeed'] ?? this.autoRotateSpeed;
    this.orbitButton = json['orbitButton'] ?? this.orbitButton;
    this.panButton = json['panButton'] ?? this.panButton;
    this._desiredDistance = this.clampDistance(this.distance);
    this._desiredYaw = this.yaw;
    this._desiredPitch = this.clampPitch(this.pitch);
  }
}
