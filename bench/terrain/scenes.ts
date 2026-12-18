// The benchmark's fixed scenes: the same ground, plants and camera path every time.
import {
  Camera, Color, DefaultResourceLoader, DirectionalLight, Light, PROP_VERTEX_LAYOUT, PropEntries, Resources, Scene, SceneEntity, TerrainBehaviour,
  TerrainGrassBehaviour, TerrainRelief, TerrainVegetationBehaviour,
} from '../../src';
import { boxMesh, propBinBytes } from '../../tests/prop-bin-fixture';

/** One scene to measure. */
export interface BenchScene {
  name: string;
  /** Chunks a side (128 m each). */
  chunks: number;
  /** The camera's height over the ground (m). */
  height: number;
  trees: 'builtin' | 'props' | 'none';
  grass: boolean;
  /** Looks out of the terrain: what is behind should cost nothing. */
  away?: boolean;
}

export const SCENES: BenchScene[] = [
  { name: 'walk', chunks: 6, height: 3, trees: 'builtin', grass: true },
  { name: 'ground', chunks: 6, height: 3, trees: 'none', grass: false },
  { name: 'high', chunks: 10, height: 60, trees: 'builtin', grass: true },
  { name: 'props', chunks: 8, height: 40, trees: 'props', grass: false },
  { name: 'away', chunks: 8, height: 40, trees: 'props', grass: false, away: true },
];

const FLOATS = PROP_VERTEX_LAYOUT.floats;

/** A tree with levels of detail, as a baked prop: many small boxes around a trunk. */
function tree(): Uint8Array {
  const clump = (boxes: number, size: number) => {
    const all = Array.from({ length: boxes }, (_, i) => {
      const a = i * 2.4, r = i ? 1.2 * Math.sqrt(i / boxes) : 0, y = i ? 2 + (i / boxes) * 3 : 0;
      const m = boxMesh(i ? size : 0.4, i ? size : 3);
      for (let k = 0; k < m.vertices.length; k += FLOATS) {
        m.vertices[k] += Math.cos(a) * r;
        m.vertices[k + 1] += y;
        m.vertices[k + 2] += Math.sin(a) * r;
      }
      return m;
    });
    let base = 0;
    const vertices = all.flatMap((m) => [...m.vertices]);
    const indices = all.flatMap((m) => { const at = base; base += m.vertices.length / FLOATS; return [...m.indices].map((i) => i + at); });
    return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
  };
  return propBinBytes({
    header: { category: 'tree', footprint: { height: 5.5, radius: 1.7, trunk: 0.3, sink: 0.1 }, lod: [80, 160, 320] },
    meshes: [[160, 0.5], [60, 0.8], [30, 1.1], [16, 1.4]].map(([boxes, size], lod) => ({ variant: 0, lod, mesh: clump(boxes, size) })),
  });
}

/** Builds a scene; the caller draws it until it has settled. */
export function build(gl: WebGL2RenderingContext, o: BenchScene): { scene: Scene; place: (t: number) => void } {
  const bytes = tree();
  const files = new DefaultResourceLoader(async (uri) => uri);
  Resources.setLoader({ loadText: (u) => files.loadText(u), loadImage: (u) => files.loadImage(u), loadBinary: async () => bytes.slice().buffer });
  const scene = new Scene();
  scene.setGlRenderingContext(gl);
  const ambient = new Light('Ambient'), sun = new DirectionalLight('Sun'), host = new SceneEntity('Terrain');
  ambient.color = new Color(0.4, 0.46, 0.56, 1);
  sun.color = new Color(1, 0.94, 0.84, 1.25);
  sun.transform.rotate(42, -35, 0);
  sun.castShadows = true;
  const terrain = new TerrainBehaviour(gl);
  for (let z = 0; z < o.chunks; z++) for (let x = 0; x < o.chunks; x++) terrain.grid.add(x, z);
  TerrainRelief.generate(terrain.grid, {});
  host.addBehaviour(terrain);
  if (o.trees !== 'none') {
    const trees = new TerrainVegetationBehaviour(gl);
    trees.density = 0.5;
    trees.perFrame = 1000;
    if (o.trees === 'props') trees.entries = [PropEntries.create('asset://tree', { layers: [0], size: [1, 1] })];
    host.addBehaviour(trees);
  }
  if (o.grass) {
    const grass = new TerrainGrassBehaviour(gl);
    grass.perFrame = 1000;
    host.addBehaviour(grass);
  }
  for (const e of [ambient, sun, host]) scene.addEntity(e);
  const side = o.chunks * 128, camera = Camera.mainCamera;
  const place = (t: number) => {
    const x = side / 2 + t * 8, z = o.away ? 4 : side * 0.35, ground = terrain.grid.heightAt(x, z) ?? 0;
    camera.transform.setLocalPosition(x, ground + o.height, z);
    camera.transform.lookAt([side / 2, ground + (o.height > 10 ? -10 : 2), o.away ? -side : side]);
    camera.refreshMatrices();
  };
  return { scene, place };
}
