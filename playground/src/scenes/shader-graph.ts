// Shader graphs as a game gets them from the editor: compiled GLSL plus the
// properties each material may set. Written by hand here: a lit ball with
// moving stripes and a fresnel rim, an unlit scrolling checker, and a plain
// lit ball beside them to compare.
import {
  CompiledShaderGraph, CubePrimitive, DirectionalLight, GraphMaterial, GraphShader, GraphUnlitShader, Mesh,
  MeshRendererBehaviour, SceneEntity, SpherePrimitive,
} from '../../../src';
import { Ctx, DemoScene, meshEntity } from '../kit';

const STRIPES: CompiledShaderGraph = {
  version: 1,
  mode: 'lit',
  declarations: 'uniform vec4 p_color;\nuniform vec4 p_rim;\nuniform float p_speed;\nuniform float p_bands;',
  body: [
    '    float band = step(0.5, fract(i.uv.y * p_bands + i.time * p_speed));',
    '    o.baseColor = mix(p_color.rgb, vec3(1.0), band * 0.6);',
    '    float fresnel = pow(1.0 - max(dot(i.normal, i.viewDir), 0.0), 3.0);',
    '    o.emissive = p_rim.rgb * fresnel;',
    '    o.roughness = mix(0.25, 0.8, band);',
  ].join('\n'),
  properties: [
    { name: 'Color', uniform: 'p_color', type: 'color', default: [0.1, 0.35, 0.8, 1] },
    { name: 'Rim', uniform: 'p_rim', type: 'color', default: [1, 0.5, 0.1, 1] },
    { name: 'Speed', uniform: 'p_speed', type: 'float', default: [0.2] },
    { name: 'Bands', uniform: 'p_bands', type: 'float', default: [8] },
  ],
};

const CHECKER: CompiledShaderGraph = {
  version: 1,
  mode: 'unlit',
  declarations: 'uniform vec4 p_a;\nuniform vec4 p_b;\nuniform float p_tiles;',
  body: [
    '    vec2 c = floor(i.uv * p_tiles + vec2(i.time * 0.5, 0.0));',
    '    o.baseColor = mod(c.x + c.y, 2.0) < 1.0 ? p_a.rgb : p_b.rgb;',
  ].join('\n'),
  properties: [
    { name: 'A', uniform: 'p_a', type: 'color', default: [0.95, 0.85, 0.2, 1] },
    { name: 'B', uniform: 'p_b', type: 'color', default: [0.15, 0.15, 0.2, 1] },
    { name: 'Tiles', uniform: 'p_tiles', type: 'float', default: [6] },
  ],
};

function graphEntity(ctx: Ctx, name: string, graph: CompiledShaderGraph, position: [number, number, number]): { material: GraphMaterial; shader: GraphShader | GraphUnlitShader } {
  const e = new SceneEntity(name);
  e.transform.setLocalPosition(...position);
  const material = new GraphMaterial();
  material.graph = graph;
  const r = new MeshRendererBehaviour(ctx.gl);
  r.mesh = new Mesh();
  r.mesh.meshData = graph.mode === 'lit' ? new SpherePrimitive() : new CubePrimitive();
  const shader = graph.mode === 'lit' ? new GraphShader(ctx.gl, material) : new GraphUnlitShader(ctx.gl, material);
  r.shader = shader;
  e.addBehaviour(r);
  ctx.scene.addEntity(e);
  return { material, shader };
}

export const shaderGraphScene: DemoScene = {
  id: 'shader-graph',
  title: 'Shader graph',
  subtitle: 'compiled graphs, lit and unlit',
  view: { yaw: 0, pitch: 0.2, distance: 10, target: [0, 1, 0] },
  build(ctx) {
    const { scene, ui, setSky } = ctx;
    setSky(0.55, 0.65, 0.8);
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalPosition(10, 20, 15);
    sun.transform.lookAt([0, 0, 0]);
    scene.addEntity(sun);
    meshEntity(ctx, 'Ground', new CubePrimitive(), { position: [0, -0.5, 0], scale: [20, 0.5, 20], color: [0.4, 0.42, 0.38], roughness: 1, specular: 0 });
    meshEntity(ctx, 'Plain lit', new SpherePrimitive(), { position: [-3, 1, 0], color: [0.1, 0.35, 0.8], roughness: 0.3 });
    const { material: stripes, shader: stripesShader } = graphEntity(ctx, 'Stripes', STRIPES, [0, 1, 0]);
    const { material: checker } = graphEntity(ctx, 'Checker', CHECKER, [3, 1, 0]);
    // What the editor does when a graph changes: a new graph, compiled again.
    let across = false;
    const turnStripes = () => {
      across = !across;
      stripes.graph = { ...STRIPES, body: across ? STRIPES.body.replace('i.uv.y', 'i.uv.x') : STRIPES.body };
      void stripesShader.rebuild();
    };

    ui.group('Stripes (lit)');
    ui.slider('Speed', 0.2, -1, 1, 0.05, (v) => (stripes.values['Speed'] = [v]));
    ui.slider('Bands', 8, 1, 30, 1, (v) => (stripes.values['Bands'] = [v]));
    ui.buttons([['Turn the stripes (rebuild)', turnStripes]]);
    ui.group('Checker (unlit)');
    ui.slider('Tiles', 6, 1, 20, 1, (v) => (checker.values['Tiles'] = [v]));
  },
};
