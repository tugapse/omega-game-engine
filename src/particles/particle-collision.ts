// Particles that bounce: on a level floor, or on the scene's colliders. Looking
// for colliders is dear, so each particle does it now and then, along the way it
// will go for a while, and keeps the plane it found until it looks again.
import { mat3, mat4, vec3 } from 'gl-matrix';
import { ParticleBuffer } from './particle-buffer';
import { ParticleGround, ParticleSettings, ParticleSpace } from './particle-settings';
import { ParticleValues } from './particle-value';

/** What a ray met. */
export interface ParticleRayHit {
  distance: number;
  normal: ArrayLike<number>;
}

/** Looks from a point, along a direction of length 1, for so many metres, in the world. */
export type ParticleRay = (from: vec3, way: vec3, most: number) => ParticleRayHit | null;

/** Where the particles are and what pulls them, in their space. */
export interface ParticleSurroundings {
  /** From the entity's space to the world's, and only its turn. */
  place: mat4;
  turn: mat3;
  pull: ArrayLike<number>;
  ray: ParticleRay | null;
}

/** Seconds ahead they look. */
const LOOK = 0.15;
/** Hits slower than this (m/s) do not bounce: the particle lies there. */
const REST = 0.35;
/** The least distance from the ground (m), so that no ray starts in it. */
const LEAST = 0.005;

const from = vec3.create(), way = vec3.create(), floor = new Float32Array(4), plane = new Float32Array(4);

export class ParticleCollision {
  /** Who looks first in the next step: when not all of them may, they take turns. */
  private _next = 0;

  /**
   * Keeps every particle out of the ground, after they moved.
   * @param bounced Called with each one that hit it.
   */
  step(b: ParticleBuffer, s: ParticleSettings, around: ParticleSurroundings, seconds: number, bounced: ((i: number) => void) | null): void {
    const { collision, sizeOverLife } = s, inWorld = s.space === ParticleSpace.World, onFloor = collision.ground === ParticleGround.Floor;
    if (onFloor) ParticleCollision.enter(floor, 0, 1, 0, around.place[13] + collision.height, around.place, inWorld);
    else this.look(b, s, around, seconds, inWorld);
    const grows = sizeOverLife.enabled ? sizeOverLife.size : null, reach = Math.max(collision.radius, 0);
    const keeps = 1 - Math.min(Math.max(collision.friction, 0), 1), back = Math.min(Math.max(collision.bounce, 0), 1), slides = Math.pow(keeps, seconds * 10);
    for (let i = 0, n = b.count; i < n; i++) {
      const nx = onFloor ? floor[0] : b.planeX[i], ny = onFloor ? floor[1] : b.planeY[i], nz = onFloor ? floor[2] : b.planeZ[i];
      if (!nx && !ny && !nz) continue;
      const above = nx * b.x[i] + ny * b.y[i] + nz * b.z[i] - (onFloor ? floor[3] : b.planeAt[i]);
      const size = Math.abs(b.size[i]) * (grows ? Math.abs(ParticleValues.at(grows, Math.min(b.age[i] / b.life[i], 1), b.chance[i])) : 1);
      const inside = Math.max(size * reach, LEAST) - above;
      if (inside <= 0) continue;
      b.x[i] += nx * inside;
      b.y[i] += ny * inside;
      b.z[i] += nz * inside;
      const into = nx * b.vx[i] + ny * b.vy[i] + nz * b.vz[i];
      if (into >= 0) continue;
      const hits = -into > REST, keep = hits ? keeps : slides, away = hits ? -into * back : 0;
      b.vx[i] = (b.vx[i] - nx * into) * keep + nx * away;
      b.vy[i] = (b.vy[i] - ny * into) * keep + ny * away;
      b.vz[i] = (b.vz[i] - nz * into) * keep + nz * away;
      ParticleCollision.slowSpin(b, i, keep);
      if (!hits) continue;
      // It goes another way now.
      b.clear[i] = 0;
      b.age[i] += Math.max(collision.wear, 0) * b.life[i];
      bounced?.(i);
    }
  }

  /** Those whose turn it is find what is in their way. */
  private look(b: ParticleBuffer, s: ParticleSettings, around: ParticleSurroundings, seconds: number, inWorld: boolean): void {
    const { ray, pull, place, turn } = around, n = b.count, drop = (LOOK * LOOK) / 2;
    let left = ray ? Math.max(Math.floor(s.collision.rays), 0) : 0;
    const first = n ? this._next % n : 0;
    for (let k = 0; k < n; k++) {
      const i = (first + k) % n;
      if ((b.clear[i] -= seconds) > 0) continue;
      if (left <= 0) {
        if (left === 0) this._next = i;
        left = -1;
        continue;
      }
      left--;
      vec3.set(from, b.x[i], b.y[i], b.z[i]);
      vec3.set(way, (b.vx[i] + b.windX[i]) * LOOK + pull[0] * drop, (b.vy[i] + b.windY[i]) * LOOK + pull[1] * drop, (b.vz[i] + b.windZ[i]) * LOOK + pull[2] * drop);
      if (!inWorld) {
        vec3.transformMat4(from, from, place);
        vec3.transformMat3(way, way, turn);
      }
      // Not all at once in the steps to come.
      b.clear[i] = LOOK * (0.75 + 0.25 * b.chance[i]);
      const far = vec3.length(way);
      if (far < 1e-5) continue;
      vec3.scale(way, way, 1 / far);
      const hit = ray!(from, way, far + Math.abs(b.size[i]) * Math.max(s.collision.radius, 0) + LEAST);
      if (!hit) {
        b.planeX[i] = b.planeY[i] = b.planeZ[i] = 0;
        continue;
      }
      const [nx, ny, nz] = [hit.normal[0], hit.normal[1], hit.normal[2]], towards = nx * way[0] + ny * way[1] + nz * way[2];
      // It started inside something: what it knew of it is better.
      if (hit.distance <= 0 || Math.abs(towards) < 1e-6) continue;
      const side = towards > 0 ? -1 : 1, at = nx * from[0] + ny * from[1] + nz * from[2] + towards * hit.distance;
      ParticleCollision.enter(plane, nx * side, ny * side, nz * side, at * side, place, inWorld);
      b.planeX[i] = plane[0];
      b.planeY[i] = plane[1];
      b.planeZ[i] = plane[2];
      b.planeAt[i] = plane[3];
    }
  }

  /** A plane of the world, in the space of the particles. */
  private static enter(out: Float32Array, nx: number, ny: number, nz: number, at: number, m: mat4, inWorld: boolean): void {
    if (inWorld) return void out.set([nx, ny, nz, at]);
    const x = m[0] * nx + m[1] * ny + m[2] * nz, y = m[4] * nx + m[5] * ny + m[6] * nz, z = m[8] * nx + m[9] * ny + m[10] * nz, long = Math.hypot(x, y, z) || 1;
    out[0] = x / long;
    out[1] = y / long;
    out[2] = z / long;
    out[3] = (at - (m[12] * nx + m[13] * ny + m[14] * nz)) / long;
  }

  /** They turn slower from where they are: their angle is the one they were born with and their spin since. */
  private static slowSpin(b: ParticleBuffer, i: number, keep: number): void {
    const lost = b.age[i] * (1 - keep);
    b.turnX[i] += b.spinX[i] * lost;
    b.turnY[i] += b.spinY[i] * lost;
    b.turnZ[i] += b.spinZ[i] * lost;
    b.spinX[i] *= keep;
    b.spinY[i] *= keep;
    b.spinZ[i] *= keep;
  }
}
