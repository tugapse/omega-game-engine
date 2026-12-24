/** The physics a scene sets for itself, over the game's. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Scene, ScenePhysicsSettings } from '../src';

const game = { gravity: [0, -5, 0], fixedTimeStep: 1 / 50, maxSubSteps: 4 };

describe('ScenePhysicsSettings', () => {
  it("takes the game's until it sets its own", () => {
    const physics = new ScenePhysicsSettings();
    expect(physics.over(game)).toEqual(game);
    physics.ownGravity = true;
    physics.gravity.y = 0;
    expect(physics.over(game)).toEqual({ ...game, gravity: [0, 0, 0] });
    physics.ownGravity = false;
    physics.ownSteps = true;
    physics.stepsPerSecond = 100;
    expect(physics.over(game)).toEqual({ gravity: [0, -5, 0], fixedTimeStep: 0.01, maxSubSteps: 5 });
  });

  it('is saved with the scene, only when it sets something', () => {
    const scene = new Scene();
    expect('physics' in scene.toJsonObject()).toBe(false);
    scene.physics.ownGravity = true;
    scene.physics.gravity = { x: 1, y: 2, z: 3 };
    const json = JSON.parse(JSON.stringify(scene.toJsonObject()));
    const again = new Scene();
    again.fromJson(json);
    expect(again.physics).toEqual(scene.physics);
    again.fromJson({ ...json, physics: undefined });
    expect(again.physics).toEqual(new ScenePhysicsSettings());
  });

  it('puts wrong values right', () => {
    const physics = new ScenePhysicsSettings();
    physics.fromJson({ ownSteps: true, stepsPerSecond: 0, maxStepsPerFrame: 99, gravity: { y: 'down' } });
    expect([physics.ownGravity, physics.stepsPerSecond, physics.maxStepsPerFrame, physics.gravity.y]).toEqual([false, 20, 20, -9.81]);
  });
});
