/**
 * The game's run of a behaviour: onStart and onReady on its first frame in a
 * running scene, update after them, onStop when it leaves the game, and the
 * running scene's step limit.
 */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import { Camera, EntityBehaviour, Scene, SceneEntity } from '../src';

/** Writes what happens to it in a shared log. */
class Recorder extends EntityBehaviour {
  constructor(readonly label: string, readonly log: string[]) {
    super();
  }
  override get updatesOutsideGame(): boolean {
    return false;
  }
  protected override onStart(): void {
    this.log.push(`${this.label} start`);
  }
  protected override onReady(): void {
    this.log.push(`${this.label} ready`);
  }
  override update(elapsed: number): void {
    this.log.push(`${this.label} update ${elapsed}`);
  }
  protected override onStop(): void {
    this.log.push(`${this.label} stop`);
  }
  keep(cleanup: () => void): void {
    this.own(cleanup);
  }
}

function sceneWith(...behaviours: EntityBehaviour[]): { scene: Scene; entities: SceneEntity[] } {
  const scene = new Scene();
  const entities = behaviours.map((behaviour, i) => {
    const entity = new SceneEntity(`E${i}`);
    entity.addBehaviour(behaviour);
    scene.addEntity(entity);
    return entity;
  });
  return { scene, entities };
}

describe('behaviour lifecycle', () => {
  it('does nothing while the scene is not running', () => {
    const log: string[] = [];
    const { scene } = sceneWith(new Recorder('a', log));
    scene.update(0.016);
    expect(log).toEqual([]);
  });

  it('starts every behaviour, then readies every one, then updates them, on the first running frame', () => {
    const log: string[] = [];
    const { scene } = sceneWith(new Recorder('a', log), new Recorder('b', log));
    scene.isRunning = true;
    scene.update(0.016);
    expect(log).toEqual(['a start', 'b start', 'a ready', 'b ready', 'a update 0.016', 'b update 0.016']);
    log.length = 0;
    scene.update(0.016);
    expect(log).toEqual(['a update 0.016', 'b update 0.016']);
  });

  it('starts a behaviour added while the game runs on its next frame', () => {
    const log: string[] = [];
    const { scene, entities } = sceneWith(new Recorder('a', log));
    scene.isRunning = true;
    scene.update(0.01);
    log.length = 0;
    entities[0].addBehaviour(new Recorder('late', log));
    scene.update(0.01);
    expect(log).toEqual(['late start', 'late ready', 'a update 0.01', 'late update 0.01']);
  });

  it('starts an inactive behaviour only once it is made active', () => {
    const log: string[] = [];
    const sleeper = new Recorder('s', log);
    sleeper.active = false;
    const { scene } = sceneWith(sleeper);
    scene.isRunning = true;
    scene.update(0.01);
    expect(log).toEqual([]);
    sleeper.active = true;
    scene.update(0.01);
    expect(log).toEqual(['s start', 's ready', 's update 0.01']);
  });

  it('stops, then undoes what it owns, when its entity leaves the scene', () => {
    const log: string[] = [];
    const a = new Recorder('a', log);
    const { scene, entities } = sceneWith(a);
    scene.isRunning = true;
    scene.update(0.01);
    a.keep(() => log.push('a cleanup'));
    log.length = 0;
    scene.removeEntity(entities[0]);
    expect(log).toEqual(['a stop', 'a cleanup']);
    expect(a.playPhase).toBe('idle');
  });

  it('stops a removed behaviour, and every behaviour when the scene is destroyed', () => {
    const log: string[] = [];
    const a = new Recorder('a', log), b = new Recorder('b', log);
    const { scene, entities } = sceneWith(a, b);
    scene.isRunning = true;
    scene.update(0.01);
    log.length = 0;
    entities[0].removeBehaviour(a);
    expect(log).toEqual(['a stop']);
    scene.destroy();
    expect(log).toEqual(['a stop', 'b stop']);
  });

  it('does not stop a behaviour that never started, nor on pause', () => {
    const log: string[] = [];
    const a = new Recorder('a', log);
    const { scene } = sceneWith(a);
    scene.destroy();
    expect(log).toEqual([]);

    const b = new Recorder('b', log);
    const other = sceneWith(b).scene;
    other.isRunning = true;
    other.update(0.01);
    other.isRunning = false;
    other.update(0.01);
    other.isRunning = true;
    log.length = 0;
    other.update(0.01);
    expect(log).toEqual(['b update 0.01']);
  });

  it('gives a built-in behaviour its first frame on load, even with the scene not running', () => {
    const log: string[] = [];
    class Builtin extends EntityBehaviour {
      override update(elapsed: number): void {
        log.push(`update ${elapsed}`);
      }
    }
    sceneWith(new Builtin());
    expect(log).toEqual(['update 0']);
  });

  it('starts the main camera\'s behaviours before the camera first updates', () => {
    const log: string[] = [];
    const scene = new Scene();
    const camera = new Camera();
    camera.addBehaviour(new Recorder('cam', log));
    scene.addEntity(camera);
    const before = Camera.mainCamera;
    Camera.setMainCamera(camera);
    try {
      scene.isRunning = true;
      scene.update(0.05);
    } finally {
      Camera.setMainCamera(before);
    }
    expect(log.slice(0, 3)).toEqual(['cam start', 'cam ready', 'cam update 0.05']);
  });

  it('does not update a script on the main camera while the scene is edited', () => {
    const log: string[] = [];
    const scene = new Scene();
    const camera = new Camera();
    camera.addBehaviour(new Recorder('cam', log));
    scene.addEntity(camera);
    const before = Camera.mainCamera;
    Camera.setMainCamera(camera);
    try {
      scene.update(0.05);
    } finally {
      Camera.setMainCamera(before);
    }
    expect(log).toEqual([]);
  });

  it('plays a long frame as a short one', () => {
    const log: string[] = [];
    const { scene } = sceneWith(new Recorder('a', log));
    scene.isRunning = true;
    scene.update(2);
    expect(log.at(-1)).toBe(`a update ${Scene.MAX_STEP}`);
    expect(scene.ellapsedTime).toBeCloseTo(Scene.MAX_STEP);
  });

  it('does not save its run with the behaviour', () => {
    const a = new Recorder('a', []);
    const { scene } = sceneWith(a);
    scene.isRunning = true;
    scene.update(0.01);
    const json = JSON.stringify(a.toJsonObject());
    expect(json).not.toContain('playPhase');
    expect(json).not.toContain('cleanups');
  });

  it('updates the main camera of the scene once a frame, as any entity', () => {
    const log: string[] = [], scene = new Scene(), camera = new Camera();
    camera.addBehaviour(new Recorder('camera', log));
    scene.addEntity(camera);
    const before = Camera.mainCamera;
    Camera.setMainCamera(camera);
    scene.isRunning = true;
    scene.update(0.016);
    Camera.setMainCamera(before);
    expect(log).toEqual(['camera start', 'camera ready', 'camera update 0.016']);
  });
});
