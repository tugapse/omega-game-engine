// What a tile of grass draws: tufts of one kind at their levels of detail, tufts as
// they were before those, or a prop from the library.
import { BladesLook, InstancedMeshRendererBehaviour } from '../../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh, MeshData } from '../../core/mesh';
import { SceneEntity } from '../../entities/entity';
import type { LitMaterial } from '../../materials/lit-material';
import { LitShader } from '../../shaders/lit-shader';
import { PropDraws } from '../prop-draws';
import type { PropDraw } from '../terrain-prop-entries';
import type { GrassPart } from './grass-field';

/** What the parts of a grass share. */
export interface GrassHost {
  gl: WebGL2RenderingContext;
  parent: SceneEntity;
  wind: [number, number, number, number];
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

/** An entity under the terrain with a renderer of tufts. */
function tufts(host: GrassHost, mesh: MeshData, dress: GrassDress, data: Float32Array, count: number, blades: BladesLook | null): InstancedMeshRendererBehaviour {
  const e = new SceneEntity('Grass'), r = new InstancedMeshRendererBehaviour(host.gl);
  e.transient = true;
  e.transform.setParent(host.parent.transform);
  r.statsGroup = 'grass';
  r.mesh = new Mesh();
  mesh.sharesBuffers = true;
  r.mesh.meshData = mesh;
  const shader = new LitShader(host.gl, dress.material);
  // Every tile of a kind uses one program: compiled once, not per tile.
  shader.shareProgram = true;
  r.shader = shader;
  r.wind = host.wind;
  r.tipShade = dress.tipShade;
  r.tipColor = dress.tipColor;
  r.blades = blades;
  r.castShadows = false;
  r.enableCullFace = false;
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

  constructor(private readonly host: GrassHost, mesh: MeshData, dress: GrassDress, data: Float32Array, private readonly count: number) {
    this.renderer = tufts(host, mesh, dress, data, count, null);
  }

  get drawn(): number { return this.renderer.instancesDrawn; }

  place(_near: number, _far: number, share: number): void {
    this.renderer.drawCount = Math.round(this.count * share);
  }

  drop(): void { remove(this.host, this.renderer.parent!); }
}

/** Tufts of blades: each instance picks its level in the shader, and shrinks away at the edge of the grass. */
export class BladeTufts implements GrassPart {
  private readonly renderers: (InstancedMeshRendererBehaviour | null)[];
  private count_ = 0;

  /**
   * @param edge Where the blades start to shrink and where they are gone (m).
   * @param ground The colour of the ground they grow from (linear), asked for before each frame.
   */
  constructor(
    private readonly host: GrassHost, private readonly levels: readonly GrassLevel[], private readonly dress: GrassDress,
    private readonly data: Float32Array, private readonly count: number, private readonly edge: [number, number], private readonly ground: () => BladesLook['ground'],
  ) {
    this.renderers = levels.map(() => null);
  }

  get drawn(): number { return this.count_; }

  place(near: number, far: number, share: number): void {
    const count = this.count_ = Math.round(this.count * share), ground = this.ground();
    this.levels.forEach((level, i) => {
      const on = near < level.to * (1 + LEVEL_JITTER) && far > level.from * (1 - LEVEL_JITTER);
      if (!on && !this.renderers[i]) return;
      const r = this.renderers[i] ??= tufts(this.host, level.mesh, this.dress, this.data, this.count, { range: [level.from, level.to], edge: this.edge, ground, dry: this.dress.dry });
      r.blades!.ground = ground;
      r.drawCount = on ? count : 0;
    });
  }

  drop(): void { for (const r of this.renderers) if (r) remove(this.host, r.parent!); }
}

/** A prop of the library, at the level of detail for the tile's distance. */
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
