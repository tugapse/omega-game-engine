// Terrain: 2 × 2 chunks from the relief generator, painted by its height and
// slope rules, with trees, grass, water, fog and balls rolling on the
// heightfield colliders. Click the ground to stamp a shape on it.
import {
  Color, CubePrimitive, DirectionalLight, Light, ReliefFieldOptions, SceneEntity, SpherePrimitive, StampShape,
  TerrainBehaviour, TerrainGrassBehaviour, TerrainVegetationBehaviour, generateFrom, gridArea, heightField,
} from '../../../src';
import { Ctx, DemoScene, addBody, hsv, meshEntity } from '../kit';

const CHUNKS = 2;
const SKY: [number, number, number] = [0.62, 0.76, 0.9];

let ctx: Ctx;
let terrain: TerrainBehaviour;
let trees: TerrainVegetationBehaviour;
let grass: TerrainGrassBehaviour;
let sun: DirectionalLight;
let water: SceneEntity;
const balls: SceneEntity[] = [];
const gen: Required<Pick<ReliefFieldOptions, 'seed' | 'scale' | 'amplitude' | 'ridges' | 'warp' | 'island'>> = {
  seed: 7, scale: 160, amplitude: 55, ridges: 0.35, warp: 0.3, island: 0.5,
};
const state = { trees: 1, grass: 2.5, water: -6, waterOn: true, fog: true, sunPitch: 38, stamp: 'hill' as StampShape, stampRadius: 14, stampHeight: 8 };
const sphere = new SpherePrimitive(1, 20, 14);

function generate(): void {
  const area = gridArea(terrain.grid);
  generateFrom(terrain.grid, heightField({ ...gen, octaves: 5, persistence: 0.5 }, area));
  terrain.history.clear();
}

function dropBalls(): void {
  const t = ctx.orbit.target;
  for (let k = 0; k < 8; k++) {
    if (balls.length >= 60) ctx.scene.removeEntity(balls.shift()!);
    const x = t[0] + (Math.random() - 0.5) * 30, z = t[2] + (Math.random() - 0.5) * 30;
    const h = terrain.heightAt(x, z, true) ?? t[1];
    const e = meshEntity(ctx, 'Ball', sphere, { position: [x, h + 15 + k * 3, z], scale: 1, color: hsv(Math.random() * 360, 0.7, 1), roughness: 0.3, specular: 0.6 });
    addBody(e, { type: 'sphere', radius: 1 }, { restitution: 0.3, friction: 0.6, density: 2, ccd: true });
    balls.push(e);
  }
}

function placeWater(): void {
  water.transform.setLocalPosition(0, state.waterOn ? state.water : -1000, 0);
  // Nothing grows under the water (the terrain sits at y = 0, so world and terrain heights agree).
  const level = state.waterOn ? state.water : null;
  if (trees.water !== level) { trees.water = level; grass.water = level; trees.rebuild(); grass.rebuild(); }
}

export const terrainScene: DemoScene = {
  id: 'terreno',
  title: 'Terreno',
  subtitle: 'Relevo, regras, árvores, relva, água',
  view: { yaw: 0.8, pitch: 0.45, distance: 220, target: [0, 0, 0] },

  async build(c) {
    ctx = c;
    balls.length = 0;
    ctx.setSky(...SKY);
    const fog = ctx.scene.sceneFog;
    fog.enabled = state.fog;
    fog.fogType = 1;
    fog.density = 0.0018;

    const ambient = new Light('Ambient');
    ambient.color = new Color(0.4, 0.46, 0.56, 1);
    ctx.scene.addEntity(ambient);
    sun = new DirectionalLight('Sun');
    sun.color = new Color(1, 0.94, 0.84, 1.25);
    sun.transform.setLocalRotation(state.sunPitch, -35, 0);
    sun.castShadows = true;
    ctx.scene.addEntity(sun);

    const half = (CHUNKS * 128) / 2;
    const entity = new SceneEntity('Terrain');
    entity.transform.setLocalPosition(-half, 0, -half);
    terrain = new TerrainBehaviour(ctx.gl);
    const m = terrain.material;
    m.layers[1].slope = [22, 90];
    m.layers[2].slope = [33, 90];
    m.layers[3].height = [26, 1000];
    m.changed(true);
    for (let z = 0; z < CHUNKS; z++) for (let x = 0; x < CHUNKS; x++) terrain.grid.add(x, z);
    generate();
    entity.addBehaviour(terrain);
    trees = new TerrainVegetationBehaviour(ctx.gl);
    trees.density = state.trees;
    entity.addBehaviour(trees);
    grass = new TerrainGrassBehaviour(ctx.gl);
    grass.density = state.grass;
    entity.addBehaviour(grass);
    ctx.scene.addEntity(entity);

    water = meshEntity(ctx, 'Water', new CubePrimitive(), { scale: [half * 1.6, 0.01, half * 1.6], color: [0.15, 0.4, 0.6], roughness: 0.05, specular: 1, receiveShadows: true });
    placeWater();

    await ctx.physics();
    terrain.refreshColliders(true);

    const ui = ctx.ui;
    ui.group('Relevo');
    ui.slider('Semente', gen.seed, 1, 100, 1, (v) => { gen.seed = v; generate(); }, false);
    ui.slider('Escala', gen.scale, 40, 400, 5, (v) => { gen.scale = v; generate(); }, false);
    ui.slider('Altura', gen.amplitude, 0, 150, 1, (v) => { gen.amplitude = v; generate(); }, false);
    ui.slider('Cristas', gen.ridges, 0, 1, 0.05, (v) => { gen.ridges = v; generate(); }, false);
    ui.slider('Torção', gen.warp, 0, 1, 0.05, (v) => { gen.warp = v; generate(); }, false);
    ui.slider('Ilha', gen.island, 0, 1, 0.05, (v) => { gen.island = v; generate(); }, false);
    ui.buttons([['Aleatório', () => { gen.seed = Math.floor(Math.random() * 1000); generate(); }], ['Desfazer', () => terrain.undo()]]);
    ui.group('Carimbo (clique no chão)');
    ui.select<StampShape>('Forma', state.stamp, [['hill', 'Colina'], ['crater', 'Cratera'], ['plateau', 'Planalto'], ['volcano', 'Vulcão']], (v) => (state.stamp = v));
    ui.slider('Raio', state.stampRadius, 3, 60, 1, (v) => (state.stampRadius = v));
    ui.slider('Altura', state.stampHeight, -30, 30, 1, (v) => (state.stampHeight = v));
    ui.group('Plantas');
    ui.slider('Árvores', state.trees, 0, 3, 0.1, (v) => { trees.density = v; trees.rebuild(); }, false);
    ui.slider('Relva', state.grass, 0, 6, 0.1, (v) => { grass.density = v; grass.rebuild(); }, false);
    ui.group('Ambiente');
    ui.check('Água', state.waterOn, (v) => { state.waterOn = v; placeWater(); });
    ui.slider('Nível da água', state.water, -30, 30, 0.5, (v) => { state.water = v; placeWater(); }, false);
    ui.check('Nevoeiro', state.fog, (v) => (fog.enabled = v));
    ui.slider('Sol (°)', state.sunPitch, 3, 90, 1, (v) => sun.transform.setLocalRotation(v, -35, 0));
    ui.group('Física');
    ui.buttons([['Largar bolas', dropBalls], ['Limpar bolas', () => { for (const b of balls) ctx.scene.removeEntity(b); balls.length = 0; }]]);
  },

  groundAt(x, z) {
    return terrain.heightAt(x, z, true);
  },

  click(x, y) {
    const { origin, dir } = ctx.rayAt(x, y);
    const p = terrain.raycast(origin, dir, 3000);
    if (p) terrain.stampAt(state.stamp, p, state.stampRadius, state.stampHeight);
  },

  dispose() {
    balls.length = 0;
  },
};

