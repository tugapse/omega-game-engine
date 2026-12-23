/**
 * Entity references: a behaviour's field that holds an entity is saved as the entity's id and
 * found again when a scene loads or a prefab is placed. Also the `@entity` and `@prefab`
 * inspector attributes.
 */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import {
  DependencyManager,
  EntityBehaviour,
  EntityRefs,
  ObjectInstanciator,
  Prefabs,
  Scene,
  SceneEntity,
  SceneManager,
  entity,
  getInspectorSpec,
  prefab,
} from '../src';
import type { JsonSerializedData } from '../src/interfaces/json-serialized-data';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();

class Lamp extends EntityBehaviour {
  static metadata = { name: 'Lamp' };
}

/** A script as games write them: its fields are saved automatically. */
class Door extends EntityBehaviour {
  @entity
  hinge: SceneEntity | null = null;

  @entity(Lamp)
  light: SceneEntity | null = null;

  @prefab
  spark = '';

  constructor() {
    super();
    this._className = 'Door';
  }

  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically() };
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    this.deserializeAutomatically(json);
  }
}
ObjectInstanciator.addDependency('Door', (..._args: unknown[]) => new Door());

function world() {
  const scene = new Scene();
  const house = new SceneEntity('House');
  const hinge = new SceneEntity('Hinge');
  const lamp = new SceneEntity('Lamp');
  hinge.transform.setParent(house.transform);
  const door = new Door();
  door.hinge = hinge;
  door.light = lamp;
  house.addBehaviour(door);
  for (const e of [house, hinge, lamp]) scene.addEntity(e);
  return { scene, house, hinge, lamp, door };
}

const doorOf = (entities: SceneEntity[]) => entities.find((e) => e.name === 'House')!.getBehaviour(Door)!;

/** What loading a scene does with its entities (without the GPU's part). */
function load(json: JsonSerializedData): SceneEntity[] {
  return SceneManager.instaciateSceneObjects(new Scene(), json['objects'], {}, gl);
}

describe('entity references', () => {
  it('saves an entity field as its id, not as a copy', () => {
    const { door, hinge } = world();
    const json = door.toJsonObject();
    expect(json['hinge']).toEqual({ $entity: hinge.uuid });
    expect(json['spark']).toBe('');
  });

  it('finds the entities again when the scene loads', () => {
    const { scene, hinge, lamp } = world();
    const loaded = load(JSON.parse(JSON.stringify(scene.toJsonObject())));
    const door = doorOf(loaded);
    expect(door.hinge).toBeInstanceOf(SceneEntity);
    expect(door.hinge!.uuid).toBe(hinge.uuid);
    expect(door.hinge).toBe(loaded.find((e) => e.uuid === hinge.uuid));
    expect(door.light!.uuid).toBe(lamp.uuid);
  });

  it('keeps a reference it could not find, and leaves the field empty', () => {
    const { scene, lamp } = world();
    const json = JSON.parse(JSON.stringify(scene.toJsonObject()));
    json.objects = json.objects.filter((o: any) => o.uuid !== lamp.uuid);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const door = doorOf(load(json));
    expect(door.light).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    expect(door.toJsonObject()['light']).toEqual({ $entity: lamp.uuid });
    // Emptied on purpose, it is saved empty.
    EntityRefs.forget(door, 'light');
    expect(door.toJsonObject()['light']).toBeNull();
    warn.mockRestore();
  });

  it('points at the placed copy inside a prefab, and keeps references outside it', async () => {
    const { scene, house, hinge, lamp } = world();
    const data = Prefabs.fromEntity(house, { name: 'House' });
    const first = await Prefabs.instantiate(gl, scene, data);
    const second = await Prefabs.instantiate(gl, scene, data);
    const doors = [first, second].map((placed) => placed.root.getBehaviour(Door)!);
    for (const [i, placed] of [first, second].entries()) {
      const copy = placed.entities.find((e) => e.name === 'Hinge')!;
      expect(copy.uuid).not.toBe(hinge.uuid);
      expect(doors[i].hinge).toBe(copy);
      // The lamp is not part of the prefab: the scene's own.
      expect(doors[i].light).toBe(lamp);
    }
  });
});

describe('@entity and @prefab', () => {
  it('mark the fields as references for the inspector', () => {
    const fields = getInspectorSpec(Door)!.fields;
    expect(fields['hinge'].reference).toEqual({ kind: 'entity' });
    expect(fields['light'].reference).toEqual({ kind: 'entity', behaviour: 'Lamp' });
    expect(fields['spark'].reference).toEqual({ kind: 'prefab' });
  });
});
