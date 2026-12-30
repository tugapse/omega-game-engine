// Shader graphs as a game gets them from the editor: compiled GLSL plus the
// properties each material may set. Written by hand here: a lit ball with
// moving stripes and a fresnel rim, an unlit scrolling checker, and a plain
// lit ball beside them to compare.
import {
  Color, CompiledShaderGraph, CubePrimitive, DirectionalLight, GraphMaterial, GraphShader, GraphUnlitShader, Mesh,
  MeshRendererBehaviour, PostProcessVolume, SceneEntity, SpherePrimitive,
} from '../../../src';
import { Ctx, DemoScene, meshEntity } from '../kit';

// Exact GLSL emitted by Omega's Shader Graph for the Brackeys Dissolve tutorial:
// Noise(scale) -> Alpha; Remap(sin(time), -1..1 -> 0..1) -> AlphaClip;
// Step(Noise, threshold + edgeWidth) * LineColor * GlowIntensity -> Emissive.
const DISSOLVE_NOISE = `float sgHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
float sgNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(sgHash(i), sgHash(i + vec2(1.0, 0.0)), u.x), mix(sgHash(i + vec2(0.0, 1.0)), sgHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;

const DISSOLVE: CompiledShaderGraph = {
  version: 1,
  mode: 'lit',
  declarations: [
    'uniform vec4 p_color;',
    'uniform vec4 p_line_color;',
    'uniform float p_scale;',
    'uniform float p_edge_width;',
    'uniform float p_glow;',
    'uniform float p_speed;',
    DISSOLVE_NOISE,
  ].join('\n'),
  body: [
    '    float noise = sgNoise(i.uv * p_scale);',
    '    float threshold = mix(0.0, 1.0, (sin(i.time * p_speed) - (-1.0)) / 2.0);',
    '    float edge = step(noise, threshold + p_edge_width);',
    '    o.baseColor = p_color.rgb;',
    '    o.alpha = noise;',
    '    o.alphaClip = threshold;',
    '    o.emissive = p_line_color.rgb * edge * p_glow;',
    '    o.roughness = 0.45;',
  ].join('\n'),
  properties: [
    { name: 'Color', uniform: 'p_color', type: 'color', default: [0.18, 0.2, 0.24, 1] },
    { name: 'Line Color', uniform: 'p_line_color', type: 'color', default: [0.1, 0.75, 1.0, 1] },
    { name: 'Scale', uniform: 'p_scale', type: 'float', default: [12] },
    { name: 'Edge Width', uniform: 'p_edge_width', type: 'float', default: [0.04] },
    { name: 'Glow', uniform: 'p_glow', type: 'float', default: [3.5] },
    { name: 'Speed', uniform: 'p_speed', type: 'float', default: [1.0] },
  ],
};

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
  subtitle: 'compiled graphs, lit, unlit and dissolve glow',
  view: { yaw: 0, pitch: 0.18, distance: 9, target: [0, 1.2, 0] },
  build(ctx) {
    const { scene, ui, setSky } = ctx;
    setSky(0.1, 0.12, 0.18);
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalPosition(10, 20, 15);
    sun.transform.lookAt([0, 0, 0]);
    sun.color = new Color(0.9, 0.9, 0.95, 0.8);
    scene.addEntity(sun);
    meshEntity(ctx, 'Ground', new CubePrimitive(), { position: [0, -0.5, 0], scale: [20, 0.5, 20], color: [0.22, 0.24, 0.26], roughness: 1, specular: 0 });
    meshEntity(ctx, 'Plain lit', new SpherePrimitive(), { position: [-4.5, 1, 0], color: [0.1, 0.35, 0.8], roughness: 0.3 });
    const { material: stripes, shader: stripesShader } = graphEntity(ctx, 'Stripes', STRIPES, [-1.8, 1, 0]);
    const { material: dissolve } = graphEntity(ctx, 'Dissolve', DISSOLVE, [1.2, 1.2, 0]);
    const { material: checker } = graphEntity(ctx, 'Checker', CHECKER, [4.2, 1, 0]);

    // Global post-process volume with bloom so emissive > threshold glows.
    const post = new SceneEntity('PostProcess');
    const volume = new PostProcessVolume();
    volume.setEffect('bloom', { enabled: true, intensity: 0.9, threshold: 0.9, softness: 0.5, scatter: 0.7 });
    post.addBehaviour(volume);
    scene.addEntity(post);

    // What the editor does when a graph changes: a new graph, compiled again.
    let across = false;
    const turnStripes = () => {
      across = !across;
      stripes.graph = { ...STRIPES, body: across ? STRIPES.body.replace('i.uv.y', 'i.uv.x') : STRIPES.body };
      void stripesShader.rebuild();
    };

    ui.group('Dissolve (lit + bloom)');
    ui.slider('Edge width', 0.04, 0.005, 0.15, 0.005, (v) => (dissolve.values['Edge Width'] = [v]));
    ui.slider('Glow (emissive ×)', 3.5, 0, 8, 0.1, (v) => (dissolve.values['Glow'] = [v]));
    ui.slider('Noise scale', 12, 2, 30, 1, (v) => (dissolve.values['Scale'] = [v]));
    ui.slider('Speed', 1.0, 0, 3, 0.1, (v) => (dissolve.values['Speed'] = [v]));
    ui.check('Bloom enabled', true, (v) => (volume.bloom.enabled = v));
    ui.slider('Bloom intensity', volume.bloom.intensity, 0, 3, 0.05, (v) => (volume.bloom.intensity = v));
    ui.slider('Bloom threshold', volume.bloom.threshold, 0, 3, 0.05, (v) => (volume.bloom.threshold = v));

    ui.group('Stripes (lit)');
    ui.slider('Speed', 0.2, -1, 1, 0.05, (v) => (stripes.values['Speed'] = [v]));
    ui.slider('Bands', 8, 1, 30, 1, (v) => (stripes.values['Bands'] = [v]));
    ui.buttons([['Turn the stripes (rebuild)', turnStripes]]);
    ui.group('Checker (unlit)');
    ui.slider('Tiles', 6, 1, 20, 1, (v) => (checker.values['Tiles'] = [v]));
  },
};
