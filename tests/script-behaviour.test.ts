/**
 * ScriptBehaviour: a game script's class name, saving, lookups and its
 * game run; the scene's and the entity's lookups; Signal.
 */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import {
  DependencyManager,
  EntityBehaviour,
  ObjectInstanciator,
  Scene,
  SceneEntity,
  SceneManager,
  ScriptBehaviour,
  Signal,
} from '../src';
import type { JsonSerializedData } from '../src/interfaces/json-serialized-data';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();

class Rules extends ScriptBehaviour {
  static metadata = { name: 'Rules' };
  readonly onReset = new Signal<number>();
  laps = 3;
}

class Turret extends ScriptBehaviour {
  static metadata = { name: 'Turret' };
  range = 12;
  label = 'north';
  aims: number[] = [1, 2];
  waypoints = [{ x: 1, tag: 'a' }];
  targets: SceneEntity[] = [];
  _shots = 0;
  private _heat = 5;
  updates = 0;
  resets: number[] = [];

  protected override onStart(): void {
    this.own(this.need(Rules).onReset.on((n) => this.resets.push(n)));
  }

  override update(): void {
    this.updates++;
  }

  get heat(): number {
    return this._heat;
  }
}
ObjectInstanciator.addDependency('Turret', (..._args: unknown[]) => new Turret());
ObjectInstanciator.addDependency('Rules', (..._args: unknown[]) => new Rules());

function world() {
  const scene = new Scene();
  const base = new SceneEntity('Base');
  const turret = new Turret();
  base.addBehaviour(turret);
  const judge = new SceneEntity('Judge');
  const rules = new Rules();
  judge.addBehaviour(rules);
  scene.addEntity(base);
  scene.addEntity(judge);
  return { scene, base, turret, judge, rules };
}

describe('ScriptBehaviour', () => {
  it('takes its class name from its metadata', () => {
    expect(new Turret().className).toBe('Turret');
  });

  it('saves its public fields and leaves the ones starting with _ out', () => {
    const { turret } = world();
    turret.range = 20;
    turret._shots = 4;
    const json = turret.toJsonObject();
    expect(json['range']).toBe(20);
    expect(json['label']).toBe('north');
    expect(json['aims']).toEqual([1, 2]);
    expect(json['waypoints']).toEqual([{ x: 1, tag: 'a' }]);
    // A list of something else than plain data is not saved (it would not come back the same).
    turret.targets = [new SceneEntity('T')];
    expect(turret.toJsonObject()).not.toHaveProperty('targets');
    expect(json['className']).toBe('Turret');
    expect(json).not.toHaveProperty('_shots');
    expect(json).not.toHaveProperty('_heat');
    expect(json).not.toHaveProperty('_found');
    expect(json['active']).toBe(true);
  });

  it('loads them back with its scene', () => {
    const { scene, turret } = world();
    turret.range = 30;
    turret.label = 'south';
    turret.aims = [7, 8, 9];
    const loaded = SceneManager.instaciateSceneObjects(new Scene(), JSON.parse(JSON.stringify(scene.toJsonObject()))['objects'], {}, gl);
    const again = loaded.find((e) => e.name === 'Base')!.getBehaviour(Turret)!;
    expect(again).not.toBe(turret);
    expect(again.range).toBe(30);
    expect(again.label).toBe('south');
    expect(again.aims).toEqual([7, 8, 9]);
    expect(again.uuid).toBe(turret.uuid);
    expect(again.heat).toBe(5);
  });

  it('does not update on load, and listens to what it needs once the game starts', () => {
    const { scene, turret, rules } = world();
    expect(turret.updates).toBe(0);
    scene.isRunning = true;
    scene.update(0.016);
    expect(turret.updates).toBe(1);
    rules.onReset.emit(2);
    expect(turret.resets).toEqual([2]);
    // Stopping the game takes the listener away.
    scene.destroy();
    rules.onReset.emit(3);
    expect(turret.resets).toEqual([2]);
    expect(rules.onReset.listeners).toBe(0);
  });

  it('needs: finds once, and says clearly what is missing', () => {
    const { scene, turret, rules } = world();
    const need = (type: any) => (turret as any).need(type);
    expect(need(Rules)).toBe(rules);
    const spy = vi.spyOn(scene, 'findBehaviour');
    expect(need(Rules)).toBe(rules);
    expect(spy).not.toHaveBeenCalled();
    class Radar extends ScriptBehaviour {}
    expect(() => need(Radar)).toThrow('Turret on "Base" needs a Radar in the scene.');
  });
});

describe('scene and entity lookups', () => {
  it('finds behaviours by class across the scene, a base class finding every kind', () => {
    const { scene, turret, rules } = world();
    expect(scene.findBehaviour(Rules)).toBe(rules);
    expect(scene.findBehaviours(ScriptBehaviour)).toEqual([turret, rules]);
    expect(scene.findBehaviours(EntityBehaviour)).toHaveLength(2);
    class Radar extends ScriptBehaviour {}
    expect(scene.findBehaviour(Radar)).toBeUndefined();
  });

  it('walks what is under an entity, finds a child by name, and shows or hides them all', () => {
    const root = new SceneEntity('Root');
    const arm = new SceneEntity('Arm');
    const hand = new SceneEntity('Hand');
    const leg = new SceneEntity('Leg');
    arm.transform.setParent(root.transform);
    hand.transform.setParent(arm.transform);
    leg.transform.setParent(root.transform);
    expect(root.descendants().map((e) => e.name)).toEqual(['Arm', 'Hand', 'Leg']);
    expect(root.tree().map((e) => e.name)).toEqual(['Root', 'Arm', 'Hand', 'Leg']);
    expect(root.findChild('Hand')).toBe(hand);
    expect(arm.findChild('Leg')).toBeUndefined();
    root.setShown(false);
    expect([root, arm, hand, leg].every((e) => !e.show)).toBe(true);
    arm.setShown(true);
    expect([root.show, arm.show, hand.show, leg.show]).toEqual([false, true, true, false]);
  });
});

describe('Signal', () => {
  it('calls its listeners with the value, until they stop', () => {
    const signal = new Signal<string>();
    const heard: string[] = [];
    const off = signal.on((v) => heard.push(`a ${v}`));
    signal.once((v) => heard.push(`once ${v}`));
    signal.emit('x');
    off();
    signal.emit('y');
    expect(heard).toEqual(['a x', 'once x']);
    expect(signal.listeners).toBe(0);
  });

  it('lets a listener remove itself or another while it is called', () => {
    const signal = new Signal();
    const heard: string[] = [];
    const offB = signal.on(() => heard.push('b'));
    signal.on(() => {
      heard.push('c');
      offB();
    });
    signal.emit();
    signal.emit();
    expect(heard).toEqual(['b', 'c', 'c']);
  });
});
