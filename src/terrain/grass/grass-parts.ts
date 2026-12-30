// What a tile of grass draws: tufts of one kind at their levels of detail, tufts as
// they were before those, or a prop from the library.
import { InstancedMeshRendererBehaviour } from '../../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh, MeshData } from '../../core/mesh';
import { Culling } from '../../core/render/culling';
import { Instancing } from '../../core/render/instancing';
import { SceneEntity } from '../../entities/entity';
import type { LitMaterial } from '../../materials/lit-material';
import { PropDress } from '../../props/prop-dress';
import { PropSet, PropSets } from '../../props/prop-set';
import { LitShader } from '../../shaders/lit-shader';
import { PropDraws } from '../prop-draws';
import type { PropDraw } from '../terrain-prop-entries';
import type { BladeBatch, BladeBatches, BladePatch, GroundColor } from './blade-batches';
import type { GrassPart } from './grass-field';

/** What the parts of a grass share. */
export interface GrassHost {
  gl: WebGL2RenderingContext;
  parent: SceneEntity;
  wind: [number, number, number, number];
  /** Where its tufts of blades are drawn. */
  batches: BladeBatches;
}

/** The colours of a kind of grass, and its material. */
export interface GrassDress {
  material: LitMaterial;
  tipShade: number;
  tipColor: [number, number, number, number];
  /** How many blades are dry (0 to 1). */
  dry: number;
}

/** A mesh of blades and the distances (m) it is drawn between. */
export interface GrassLevel { mesh: MeshData; from: number; to: number }

/** Instances change level a little before or after the distance (by this share): no line on the ground. */
export const LEVEL_JITTER = 0.12;

/** What tufts are drawn with, given to each renderer of them. */
export interface TuftLook {
  /** What it is made from: looks of the same are the same. */
  source: object;
  /** How many blades are dry (0 to 1). */
  dry: number;
  wear(host: GrassHost, renderer: InstancedMeshRendererBehaviour): void;
}

export class TuftLooks {
  /** The terrain's own blades: a colour, that of their tips and a darker foot. */
  static dyed(dress: GrassDress): TuftLook {
    return {
      source: dress,
      dry: dress.dry,
      wear: (host, r) => {
        const shader = new LitShader(host.gl, dress.material);
        // Every tile of a kind uses one program: compiled once, not per tile.
        shader.shareProgram = true;
        r.shader = shader;
        r.wind = host.wind;
        r.tipShade = dress.tipShade;
        r.tipColor = dress.tipColor;
        r.enableCullFace = false;
      },
    };
  }

  /** A baked prop, with its own texture. */
  static baked(set: PropSet): TuftLook {
    return { source: set, dry: 0, wear: (host, r) => PropDress.dress(host.gl, r, set, host.wind) };
  }

  /** The meshes of a baked prop's variant; its distances are those of a reach of 60 m, as `BLADE_LEVELS`. */
  static levels(set: PropSet, variant: number, radius: number): GrassLevel[] {
    const { levels, lod } = set.header, k = radius / 60, out: GrassLevel[] = [];
    for (let l = 0; l < levels; l++) {
      const mesh = PropSets.mesh(set, variant, l);
      if (mesh) out.push({ mesh, from: l ? lod[l - 1] * k : 0, to: l + 1 < levels ? lod[l] * k : Infinity });
    }
    return out;
  }
}

/** An entity under the terrain with a renderer of tufts. */
function tufts(host: GrassHost, mesh: MeshData, look: TuftLook, data: Float32Array, count: number): InstancedMeshRendererBehaviour {
  const e = new SceneEntity('Grass'), r = new InstancedMeshRendererBehaviour(host.gl);
  e.transient = true;
  e.transform.setParent(host.parent.transform);
  r.statsGroup = 'grass';
  r.mesh = new Mesh();
  mesh.sharesBuffers = true;
  r.mesh.meshData = mesh;
  look.wear(host, r);
  r.castShadows = false;
  r.setInstances(data, count);
  e.addBehaviour(r);
  host.parent.scene!.addEntity(e);
  return r;
}

function remove(host: GrassHost, entity: SceneEntity): void {
  host.parent.scene?.removeEntity(entity);
  entity.transform.setParent(null);
}

/** Tufts of one mesh at every distance: kinds from before blades had a width of their own. */
export class PlainTufts implements GrassPart {
  private readonly renderer: InstancedMeshRendererBehaviour;

  constructor(private readonly host: GrassHost, mesh: MeshData, look: TuftLook, data: Float32Array, private readonly count: number) {
    this.renderer = tufts(host, mesh, look, data, count);
  }

  get drawn(): number { return this.renderer.instancesDrawn; }

  place(_near: number, _far: number, share: number): void {
    this.renderer.drawCount = Math.round(this.count * share);
  }

  drop(): void { remove(this.host, this.renderer.parent!); }
}

/** How many tufts of a tile are drawn goes by this many steps, so that its batches are not filled again at every step of the camera. */
const SHARE_STEPS = 32;

/** The tufts of blades of a tile, in the batches of the levels of detail it needs: each instance picks its level in the shader, and shrinks away at the edge of the grass. */
export class BladeTufts implements GrassPart {
  private readonly batches: (BladeBatch | null)[];
  private readonly patches: BladePatch[];
  private count_ = 0;

  /**
   * @param edge Where the blades start to shrink and where they are gone (m).
   * @param ground The colour of the ground they grow from (linear), asked for before each frame.
   */
  constructor(
    private readonly host: GrassHost, private readonly levels: readonly GrassLevel[], private readonly look: TuftLook,
    data: Float32Array, private readonly count: number, private readonly edge: [number, number], private readonly ground: () => GroundColor,
  ) {
    this.batches = levels.map(() => null);
    const color = ground();
    this.patches = levels.map(({ mesh }) => {
      const bounds = Culling.sphere(), one = Culling.localSphere(mesh);
      if (one) Instancing.bounds(bounds, data, count, one);
      return { data, bounds, count: 0, ground: color };
    });
  }

  get drawn(): number { return this.count_; }

  place(near: number, far: number, share: number): void {
    const count = this.count_ = Math.round((this.count * Math.ceil(share * SHARE_STEPS)) / SHARE_STEPS), ground = this.ground();
    this.levels.forEach((level, i) => {
      const on = near < level.to * (1 + LEVEL_JITTER) && far > level.from * (1 - LEVEL_JITTER), patch = this.patches[i];
      if (on) this.batches[i] ??= this.host.batches.add(this.host, level, this.look, this.edge, patch);
      patch.ground = ground;
      patch.count = on ? count : 0;
    });
  }

  drop(): void {
    this.batches.forEach((batch, i) => { if (batch) this.host.batches.remove(batch, this.patches[i]); });
    this.batches.fill(null);
  }
}

/** A prop of the library baked before grass had its size in metres, at the level of detail for the tile's distance. */
export class PropTufts implements GrassPart {
  constructor(private readonly host: GrassHost, private readonly draw: PropDraw, private readonly count: number) {
    draw.renderer.statsGroup = 'grass';
    host.parent.scene!.addEntity(draw.entity);
  }

  get drawn(): number { return this.draw.renderer.instancesDrawn; }

  place(near: number, _far: number, share: number): void {
    this.draw.renderer.drawCount = Math.round(this.count * share);
    PropDraws.setLod(this.host.gl, this.draw, near);
  }

  drop(): void { remove(this.host, this.draw.entity); }
}
