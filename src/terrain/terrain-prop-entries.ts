// Terrain details from the editor's baked props: each of the terrain's
// scattering behaviours (trees, grass, stones, outcrops) can hold a library of
// entries, each a prop and where it grows (its own layers, heights, slope),
// how common it is and its size range. An empty library keeps the behaviour's
// built-in look (older scenes); `builtin:<name>` entries name those looks.
//
// The layer cover is worked out once per candidate; each entry only weighs it
// with its own layers.
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Resources } from '../core/resources/resources';
import { SceneEntity } from '../entities/entity';
import { PropSet } from '../props/prop-set';

/**
 * One prop in a behaviour's library.
 * @interface
 */
export interface TerrainPropEntry {
  /** The baked prop (`asset://<id>` of a .prop.bin), or `builtin:<name>` for one of the behaviour's own looks. */
  asset: string;
  /** How common beside the other entries (1 = as common). */
  weight: number;
  /** The texture layers it grows on; empty: the behaviour's own layers. */
  layers: number[];
  /** Terrain heights it grows between (faded at the ends), or none. */
  heights?: [number, number];
  /** The steepest ground it grows on, in degrees, or none. */
  slope?: number;
  /** Scale range: the prop's own size (metres, as baked) times this. */
  size: [number, number];
  /** Off: kept in the library, not drawn. */
  enabled: boolean;
}

/** The prefix of entries that name a behaviour's built-in look. */
export const BUILTIN_PROP = 'builtin:';

/** Most entries a library holds (more are ignored). */
export const MAX_PROP_ENTRIES = 8;

/** Variants a scattered item may pick: wrapped round each prop's own count, so loading a prop never moves the others. */
export const ENTRY_VARIANTS = 8;

/**
 * Reference sizes (m) of the categories drawn from props: an entry's `size`
 * multiplies these, as it multiplies a built-in look's own size. Props are
 * baked in prop units (a tree 1 high, a model 1 across), not metres.
 * @type {object}
 */
export const PROP_METRES = {
  /** A tree's height. */
  tree: 9,
  /** A stone's width. */
  stone: 0.25,
};

/**
 * The props of a library as they load. Ask with `get`: null while loading
 * (or when it failed, warned once); `version` changes whenever one arrives,
 * so the behaviour builds its chunks again.
 * @class
 */
export class PropLibrary {
  /** Changes when a prop finished loading (or failed). */
  version = 0;
  private readonly sets = new Map<string, PropSet | null>();
  private readonly loading = new Map<string, Promise<void>>();

  /**
   * Creates an instance of PropLibrary.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context required for resource loading.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * The loaded prop of an asset; starts loading it the first time.
   * @param {string} asset `asset://<id>` or a URL of a .prop.bin (not `builtin:`).
   * @returns {PropSet | null} The loaded prop set, or null if still loading or failed.
   */
  get(asset: string): PropSet | null {
    const known = this.sets.get(asset);
    if (known !== undefined) return known;
    if (!this.loading.has(asset)) {
      const done = Resources.for(this.gl).getProp(asset).then(
        (set) => { this.sets.set(asset, set); },
        (error) => {
          console.warn(`Terrain: the prop ${asset} could not be loaded; it is left out.`, error);
          this.sets.set(asset, null);
        },
      ).finally(() => {
        this.loading.delete(asset);
        this.version++;
      });
      this.loading.set(asset, done);
    }
    return null;
  }

  /**
   * Loads the given props ahead (e.g. before building chunks).
   * @param {string[]} assets Assets to ask for.
   * @returns {Promise<void>} Resolves when none of the requested assets are currently loading.
   */
  async ready(assets: string[]): Promise<void> {
    for (const a of assets) if (!a.startsWith(BUILTIN_PROP)) this.get(a);
    await Promise.all(assets.map((a) => this.loading.get(a)));
  }
}

/**
 * A renderer drawing one prop's variant, whose level of detail follows the distance.
 * @interface
 */
export interface PropDraw {
  entity: SceneEntity;
  renderer: InstancedMeshRendererBehaviour;
  set: PropSet;
  variant: number;
  lod: number;
  count: number;
}

/**
 * How a behaviour draws its props.
 * @interface
 */
export interface PropDrawOptions {
  name: string;
  /** Wind for props baked with wind (direction x, z, strength, speed), or null. */
  wind: [number, number, number, number] | null;
  /** The behaviour lets them cast shadows (the prop's own `shadows` must agree). */
  shadows: boolean;
  lod: number;
}