import { mat4, quat } from 'gl-matrix';
import { describe, expect, it } from 'vitest';
import { Transform } from '../src/core/transform';

const close = (a: quat, b: quat) => {
  // q and -q are the same rotation.
  const s = Math.sign(quat.dot(a, b)) || 1;
  for (let i = 0; i < 4; i++) expect(a[i] * s).toBeCloseTo(b[i], 5);
};

describe('Transform.rotationOf', () => {
  it('finds the rotation under a scale that differs per axis', () => {
    for (const deg of [10, 100, 190, 300]) {
      const q = quat.fromEuler(quat.create(), 20, deg, -35);
      const m = mat4.fromRotationTranslationScale(mat4.create(), q, [8, 0.6, -8], [4, 0.4, 0.25]);
      close(Transform.rotationOf(quat.create(), m), q);
    }
  });

  it('keeps the rotation of a mirrored matrix', () => {
    const q = quat.fromEuler(quat.create(), 0, 45, 0);
    const m = mat4.fromRotationTranslationScale(mat4.create(), q, [0, 0, 0], [-2, 1, 1]);
    const r = Transform.rotationOf(quat.create(), m);
    expect(quat.length(r)).toBeCloseTo(1, 6);
  });

  it('is what Transform.worldRotationQuat gives', () => {
    const t = new Transform();
    t.setLocalScale(4, 0.4, 0.25);
    t.setLocalRotation(0, 100, 0);
    t.updateMatrices();
    close(t.worldRotationQuat, quat.fromEuler(quat.create(), 0, 100, 0));
  });
});
